/**
 * Cloud Deployment System for PicoClaw + GWS CLI
 * Provisions servers, installs dependencies, and manages app lifecycle
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import crypto from 'crypto';

const execAsync = promisify(exec);

class DeploymentSystem {
  constructor(cloudProvider = 'digitalocean') {
    this.provider = cloudProvider;
    this.deployments = new Map();
    this.apiKey = process.env.CLOUD_API_KEY;
    this.baseUrl = this.getProviderUrl();
  }

  getProviderUrl() {
    const urls = {
      digitalocean: 'https://api.digitalocean.com/v2',
      linode: 'https://api.linode.com/v4',
      vultr: 'https://api.vultr.com/v2',
      aws: 'https://ec2.amazonaws.com',
    };
    return urls[this.provider] || urls.digitalocean;
  }

  generateAccessKey() {
    return crypto.randomBytes(32).toString('hex');
  }

  generateDeploymentId() {
    return `deploy-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  }

  /**
   * Create a new server instance
   */
  async createServer(config = {}) {
    const {
      name = `gws-server-${Date.now()}`,
      region = 'nyc3',
      size = 's-1vcpu-1gb',
      image = 'ubuntu-22-04-x64',
    } = config;

    console.log(`Creating server: ${name}...`);

    // Example for DigitalOcean API
    const serverConfig = {
      name,
      region,
      size,
      image,
      ssh_keys: [], // Add your SSH key IDs
      user_data: this.generateCloudInit(),
      tags: ['gws-deployment', 'picoclaw'],
    };

    try {
      const response = await fetch(`${this.baseUrl}/droplets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(serverConfig),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(`Server creation failed: ${JSON.stringify(data)}`);
      }

      return {
        id: data.droplet.id,
        name: data.droplet.name,
        status: data.droplet.status,
      };
    } catch (error) {
      throw new Error(`Failed to create server: ${error.message}`);
    }
  }

  /**
   * Generate cloud-init script for server initialization
   */
  generateCloudInit() {
    return `#!/bin/bash
set -e

# Update system
apt-get update
apt-get upgrade -y

# Install Node.js (required for GWS)
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# Install Docker (for PicoClaw)
curl -fsSL https://get.docker.com | sh
systemctl enable docker
systemctl start docker

# Install PicoClaw
npm install -g picoclaw

# Install GWS CLI
npm install -g @gws/cli

# Create deployment directory
mkdir -p /opt/gws-deployment
cd /opt/gws-deployment

# Initialize GWS project
gws init --name deployment-app --port 3000

# Configure firewall
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 3000/tcp
ufw --force enable

# Create deployment marker
echo "Deployment initialized at $(date)" > /opt/deployment-ready

# Setup systemd service for GWS
cat > /etc/systemd/system/gws-app.service <<EOF
[Unit]
Description=GWS Application
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/gws-deployment
ExecStart=/usr/bin/gws serve --port 3000
Restart=always
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable gws-app
systemctl start gws-app

echo "Setup complete!"
`;
  }

  /**
   * Wait for server to be ready
   */
  async waitForServer(serverId, maxAttempts = 30) {
    console.log('Waiting for server to be ready...');
    
    for (let i = 0; i < maxAttempts; i++) {
      try {
        const response = await fetch(`${this.baseUrl}/droplets/${serverId}`, {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
          },
        });

        const data = await response.json();
        const droplet = data.droplet;

        if (droplet.status === 'active' && droplet.networks?.v4?.length > 0) {
          return {
            ip: droplet.networks.v4[0].ip_address,
            status: 'ready',
          };
        }

        console.log(`Attempt ${i + 1}/${maxAttempts}: Server status = ${droplet.status}`);
        await new Promise((resolve) => setTimeout(resolve, 10000)); // Wait 10s
      } catch (error) {
        console.error(`Error checking server status: ${error.message}`);
      }
    }

    throw new Error('Server failed to become ready in time');
  }

  /**
   * Install and configure GWS CLI on remote server
   */
  async configureGWS(ip, sshKey) {
    const commands = [
      // Wait for cloud-init to complete
      'while [ ! -f /opt/deployment-ready ]; do sleep 5; done',
      
      // Configure GWS with authentication
      'cd /opt/gws-deployment',
      'gws config set auth.enabled true',
      'gws config set auth.provider api-key',
      
      // Generate API credentials
      `gws user create admin --role admin --generate-key > /tmp/gws-credentials.json`,
      'cat /tmp/gws-credentials.json',
    ];

    try {
      const sshCommand = `ssh -i ${sshKey} -o StrictHostKeyChecking=no root@${ip} "${commands.join(' && ')}"`;
      const { stdout } = await execAsync(sshCommand);
      
      // Parse credentials from output
      const credentialsMatch = stdout.match(/\{[\s\S]*\}/);
      if (credentialsMatch) {
        return JSON.parse(credentialsMatch[0]);
      }
      
      throw new Error('Could not parse GWS credentials');
    } catch (error) {
      throw new Error(`Failed to configure GWS: ${error.message}`);
    }
  }

  /**
   * Deploy full stack: server + PicoClaw + GWS
   */
  async deploy(options = {}) {
    const deploymentId = this.generateDeploymentId();
    const accessKey = this.generateAccessKey();

    console.log(`Starting deployment ${deploymentId}...`);

    try {
      // Step 1: Create server
      const server = await this.createServer(options.serverConfig);
      console.log(`✓ Server created: ${server.id}`);

      // Step 2: Wait for server to be ready
      const serverInfo = await this.waitForServer(server.id);
      console.log(`✓ Server ready at IP: ${serverInfo.ip}`);

      // Step 3: Wait for cloud-init to complete (installations)
      console.log('Waiting for software installation (this may take 2-3 minutes)...');
      await new Promise((resolve) => setTimeout(resolve, 180000)); // Wait 3 minutes

      // Step 4: Configure GWS (if SSH key provided)
      let gwsCredentials = null;
      if (options.sshKey) {
        gwsCredentials = await this.configureGWS(serverInfo.ip, options.sshKey);
        console.log('✓ GWS configured with authentication');
      }

      // Step 5: Store deployment info
      const deployment = {
        id: deploymentId,
        serverId: server.id,
        endpoint: `http://${serverInfo.ip}:3000`,
        ip: serverInfo.ip,
        accessKey,
        gwsCredentials,
        createdAt: new Date().toISOString(),
        status: 'active',
      };

      this.deployments.set(deploymentId, deployment);

      console.log('\n✅ Deployment complete!\n');

      return deployment;
    } catch (error) {
      console.error(`❌ Deployment failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Execute GWS command on deployed server
   */
  async executeGWSCommand(deploymentId, command) {
    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      throw new Error('Deployment not found');
    }

    const { endpoint, gwsCredentials } = deployment;

    try {
      const response = await fetch(`${endpoint}/api/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gwsCredentials?.apiKey || deployment.accessKey}`,
        },
        body: JSON.stringify({ command }),
      });

      return await response.json();
    } catch (error) {
      throw new Error(`Failed to execute command: ${error.message}`);
    }
  }

  /**
   * Delete deployment and destroy server
   */
  async deleteDeployment(deploymentId) {
    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      throw new Error('Deployment not found');
    }

    try {
      // Destroy server
      const response = await fetch(`${this.baseUrl}/droplets/${deployment.serverId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to destroy server');
      }

      this.deployments.delete(deploymentId);
      console.log(`✓ Deployment ${deploymentId} deleted`);

      return { success: true };
    } catch (error) {
      throw new Error(`Failed to delete deployment: ${error.message}`);
    }
  }

  /**
   * List all active deployments
   */
  listDeployments() {
    return Array.from(this.deployments.values());
  }

  /**
   * Get deployment details
   */
  getDeployment(deploymentId) {
    return this.deployments.get(deploymentId);
  }
}

// Example usage
async function main() {
  const deployer = new DeploymentSystem('digitalocean');

  // Deploy new server
  const deployment = await deployer.deploy({
    serverConfig: {
      name: 'my-gws-app',
      region: 'nyc3',
      size: 's-1vcpu-2gb',
    },
    sshKey: './path/to/ssh/key', // Optional: for GWS configuration
  });

  console.log('Deployment Info:');
  console.log('================');
  console.log(`ID: ${deployment.id}`);
  console.log(`Endpoint: ${deployment.endpoint}`);
  console.log(`Access Key: ${deployment.accessKey}`);
  if (deployment.gwsCredentials) {
    console.log(`GWS API Key: ${deployment.gwsCredentials.apiKey}`);
  }

  // Execute GWS command
  // const result = await deployer.executeGWSCommand(deployment.id, 'gws app list');
  // console.log('Apps:', result);

  // List deployments
  // const deployments = deployer.listDeployments();
  // console.log('Active deployments:', deployments.length);

  // Delete deployment when done
  // await deployer.deleteDeployment(deployment.id);
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export default DeploymentSystem;
