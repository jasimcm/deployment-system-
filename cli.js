#!/usr/bin/env node

/**
 * GWS Deployment CLI
 * Command-line interface for managing deployments
 */

import DeploymentSystem from './deployment-system.js';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const question = (prompt) => new Promise((resolve) => rl.question(prompt, resolve));

class DeploymentCLI {
  constructor() {
    this.deployer = new DeploymentSystem(process.env.CLOUD_PROVIDER || 'digitalocean');
    this.commands = {
      deploy: this.deployCommand.bind(this),
      list: this.listCommand.bind(this),
      delete: this.deleteCommand.bind(this),
      execute: this.executeCommand.bind(this),
      info: this.infoCommand.bind(this),
      help: this.helpCommand.bind(this),
    };
  }

  async run() {
    const args = process.argv.slice(2);
    const command = args[0];

    if (!command || command === 'help' || command === '--help' || command === '-h') {
      this.helpCommand();
      process.exit(0);
    }

    const handler = this.commands[command];
    if (!handler) {
      console.error(`❌ Unknown command: ${command}`);
      console.log('Run "gws-deploy help" for usage information');
      process.exit(1);
    }

    try {
      await handler(args.slice(1));
    } catch (error) {
      console.error(`❌ Error: ${error.message}`);
      process.exit(1);
    } finally {
      rl.close();
    }
  }

  async deployCommand(args) {
    console.log('🚀 Starting new deployment...\n');

    // Parse arguments or prompt for input
    const name = args[0] || await question('Deployment name: ');
    const region = args[1] || await question('Region (nyc3): ') || 'nyc3';
    const size = args[2] || await question('Server size (s-1vcpu-2gb): ') || 's-1vcpu-2gb';

    console.log('\n📋 Deployment Configuration:');
    console.log(`   Name: ${name}`);
    console.log(`   Region: ${region}`);
    console.log(`   Size: ${size}`);
    console.log(`   Provider: ${process.env.CLOUD_PROVIDER || 'digitalocean'}\n`);

    const confirm = await question('Proceed? (y/n): ');
    if (confirm.toLowerCase() !== 'y') {
      console.log('Deployment cancelled.');
      return;
    }

    const deployment = await this.deployer.deploy({
      serverConfig: { name, region, size },
    });

    console.log('\n✅ Deployment complete!\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`📦 Deployment ID: ${deployment.id}`);
    console.log(`🌐 Endpoint: ${deployment.endpoint}`);
    console.log(`🔑 Access Key: ${deployment.accessKey}`);
    console.log(`💻 IP Address: ${deployment.ip}`);
    console.log(`📅 Created: ${new Date(deployment.createdAt).toLocaleString()}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    if (deployment.gwsCredentials) {
      console.log('🔐 GWS Credentials:');
      console.log(`   API Key: ${deployment.gwsCredentials.apiKey}`);
      console.log();
    }

    console.log('💡 Next steps:');
    console.log(`   - Access your server: ${deployment.endpoint}`);
    console.log(`   - Execute commands: gws-deploy execute ${deployment.id} "gws app list"`);
    console.log(`   - View info: gws-deploy info ${deployment.id}`);
  }

  async listCommand() {
    const deployments = this.deployer.listDeployments();

    if (deployments.length === 0) {
      console.log('No deployments found.');
      return;
    }

    console.log(`\n📋 Active Deployments (${deployments.length}):\n`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    deployments.forEach((d, i) => {
      const status = d.status === 'active' ? '✅' : '⚠️';
      console.log(`${status} ${d.id}`);
      console.log(`   Endpoint: ${d.endpoint}`);
      console.log(`   IP: ${d.ip}`);
      console.log(`   Created: ${new Date(d.createdAt).toLocaleString()}`);
      if (i < deployments.length - 1) console.log('');
    });

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }

  async deleteCommand(args) {
    const deploymentId = args[0];

    if (!deploymentId) {
      console.error('❌ Deployment ID required');
      console.log('Usage: gws-deploy delete <deployment-id>');
      return;
    }

    const deployment = this.deployer.getDeployment(deploymentId);
    if (!deployment) {
      console.error(`❌ Deployment not found: ${deploymentId}`);
      return;
    }

    console.log('\n⚠️  WARNING: This will destroy the server and all data!\n');
    console.log(`Deployment: ${deploymentId}`);
    console.log(`Endpoint: ${deployment.endpoint}`);
    console.log(`IP: ${deployment.ip}\n`);

    const confirm = await question('Type "delete" to confirm: ');
    if (confirm !== 'delete') {
      console.log('Deletion cancelled.');
      return;
    }

    console.log('\n🗑️  Deleting deployment...');
    await this.deployer.deleteDeployment(deploymentId);
    console.log('✅ Deployment deleted successfully.\n');
  }

  async executeCommand(args) {
    const deploymentId = args[0];
    const command = args.slice(1).join(' ');

    if (!deploymentId || !command) {
      console.error('❌ Deployment ID and command required');
      console.log('Usage: gws-deploy execute <deployment-id> "<command>"');
      return;
    }

    const deployment = this.deployer.getDeployment(deploymentId);
    if (!deployment) {
      console.error(`❌ Deployment not found: ${deploymentId}`);
      return;
    }

    console.log(`\n💻 Executing on ${deploymentId}:`);
    console.log(`   ${command}\n`);

    const result = await this.deployer.executeGWSCommand(deploymentId, command);
    
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(result);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }

  async infoCommand(args) {
    const deploymentId = args[0];

    if (!deploymentId) {
      console.error('❌ Deployment ID required');
      console.log('Usage: gws-deploy info <deployment-id>');
      return;
    }

    const deployment = this.deployer.getDeployment(deploymentId);
    if (!deployment) {
      console.error(`❌ Deployment not found: ${deploymentId}`);
      return;
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`📦 Deployment: ${deployment.id}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log(`Status: ${deployment.status === 'active' ? '✅ Active' : '⚠️  ' + deployment.status}`);
    console.log(`Endpoint: ${deployment.endpoint}`);
    console.log(`IP Address: ${deployment.ip}`);
    console.log(`Access Key: ${deployment.accessKey}`);
    console.log(`Server ID: ${deployment.serverId}`);
    console.log(`Created: ${new Date(deployment.createdAt).toLocaleString()}`);

    if (deployment.gwsCredentials) {
      console.log('\n🔐 GWS Credentials:');
      console.log(`   API Key: ${deployment.gwsCredentials.apiKey}`);
      console.log(`   User: ${deployment.gwsCredentials.username || 'admin'}`);
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }

  helpCommand() {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║           GWS Deployment System CLI                       ║
║   Manage PicoClaw + GWS CLI cloud deployments            ║
╚═══════════════════════════════════════════════════════════╝

USAGE:
  gws-deploy <command> [options]

COMMANDS:
  deploy [name] [region] [size]
      Create a new deployment
      Example: gws-deploy deploy my-app nyc3 s-1vcpu-2gb

  list
      List all active deployments
      Example: gws-deploy list

  info <deployment-id>
      Show detailed information about a deployment
      Example: gws-deploy info deploy-1234567890-abc123

  execute <deployment-id> "<command>"
      Execute a GWS CLI command on a deployment
      Example: gws-deploy execute deploy-123 "gws app list"

  delete <deployment-id>
      Delete a deployment and destroy the server
      Example: gws-deploy delete deploy-1234567890-abc123

  help
      Show this help message

CONFIGURATION:
  Set these environment variables in .env:
  - CLOUD_PROVIDER: Cloud provider (digitalocean, linode, vultr, aws)
  - CLOUD_API_KEY: Your cloud provider API key

EXAMPLES:
  # Create a new deployment
  gws-deploy deploy

  # Create with specific configuration
  gws-deploy deploy my-app sfo3 s-2vcpu-4gb

  # List all deployments
  gws-deploy list

  # Execute GWS command
  gws-deploy execute deploy-123 "gws app create my-chat-app"

  # Get deployment info
  gws-deploy info deploy-123

  # Delete deployment
  gws-deploy delete deploy-123

For more information, visit: https://github.com/yourusername/gws-deployment
`);
  }
}

// Run CLI
const cli = new DeploymentCLI();
cli.run();
