# GWS Deployment System

Automated deployment system for provisioning cloud servers with PicoClaw and GWS CLI. This system allows users to create, manage, and interact with GWS applications through a simple API and web interface.

## Features

- 🚀 **One-Click Deployment**: Automatically provision servers on DigitalOcean, Linode, Vultr, or AWS
- 🛠️ **Pre-configured Stack**: Each server comes with PicoClaw and GWS CLI pre-installed
- 🔑 **Secure Access**: Automatic generation of access keys and endpoints
- 💻 **Web Console**: Interactive console to execute GWS commands
- 📊 **App Management**: Create, update, and delete GWS applications remotely
- 🔄 **Multi-Provider Support**: Switch between cloud providers easily

## Architecture

```
┌─────────────────┐
│   React UI      │ ← User Interface
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  API Server     │ ← Express.js Backend
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Deployment      │ ← Orchestration Layer
│ System          │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Cloud Provider  │ ← DigitalOcean/Linode/Vultr/AWS
│ API             │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Cloud Server    │
│ - Ubuntu 22.04  │
│ - Node.js       │
│ - Docker        │
│ - PicoClaw      │
│ - GWS CLI       │
└─────────────────┘
```

## Quick Start

### Prerequisites

- Node.js 18+ installed
- Cloud provider account (DigitalOcean, Linode, Vultr, or AWS)
- API token from your cloud provider

### Installation

1. **Clone or download the files**

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your cloud provider API key
   ```

4. **Start the API server**
   ```bash
   npm start
   ```

   The API will be available at `http://localhost:3001`

5. **Access the web interface**
   - Open the `deployment-ui.jsx` file in your browser or integrate it into your React app
   - Or use the API directly with curl/Postman

## Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `CLOUD_PROVIDER` | Cloud provider (digitalocean, linode, vultr, aws) | Yes |
| `CLOUD_API_KEY` | API key for your cloud provider | Yes |
| `PORT` | API server port (default: 3001) | No |
| `SSH_KEY_PATH` | Path to SSH key for server access | No |

### Cloud Provider Setup

#### DigitalOcean
1. Go to https://cloud.digitalocean.com/account/api/tokens
2. Generate new token
3. Set `CLOUD_API_KEY=dop_v1_xxxxx` in .env

#### Linode
1. Go to https://cloud.linode.com/profile/tokens
2. Create personal access token
3. Set `CLOUD_API_KEY=xxxxx` in .env

#### Vultr
1. Go to https://my.vultr.com/settings/#settingsapi
2. Generate API key
3. Set `CLOUD_API_KEY=xxxxx` in .env

## API Reference

### Create Deployment

**POST** `/api/deploy`

```json
{
  "name": "my-gws-app",
  "region": "nyc3",
  "size": "s-1vcpu-2gb",
  "provider": "digitalocean"
}
```

**Response:**
```json
{
  "success": true,
  "deployment": {
    "id": "deploy-1234567890-abc123",
    "endpoint": "http://192.0.2.1:3000",
    "accessKey": "64-char-hex-key",
    "ip": "192.0.2.1",
    "status": "active",
    "createdAt": "2024-03-09T10:30:00Z"
  }
}
```

### List Deployments

**GET** `/api/deployments`

**Response:**
```json
[
  {
    "id": "deploy-1234567890-abc123",
    "endpoint": "http://192.0.2.1:3000",
    "status": "active",
    ...
  }
]
```

### Execute GWS Command

**POST** `/api/deployments/:id/execute`

```json
{
  "command": "gws app list"
}
```

**Response:**
```json
{
  "success": true,
  "output": "List of apps..."
}
```

### Create App

**POST** `/api/deployments/:id/app/create`

```json
{
  "appName": "my-chat-app",
  "appType": "chat"
}
```

### Delete App

**DELETE** `/api/deployments/:id/app/:appName`

### Delete Deployment

**DELETE** `/api/deployments/:id`

## Usage Examples

### Programmatic Deployment

```javascript
import DeploymentSystem from './deployment-system.js';

const deployer = new DeploymentSystem('digitalocean');

// Create new deployment
const deployment = await deployer.deploy({
  serverConfig: {
    name: 'my-gws-app',
    region: 'nyc3',
    size: 's-1vcpu-2gb',
  },
});

console.log('Endpoint:', deployment.endpoint);
console.log('Access Key:', deployment.accessKey);

// Execute GWS commands
await deployer.executeGWSCommand(
  deployment.id,
  'gws app create my-app --type chat'
);

// List apps
const apps = await deployer.executeGWSCommand(
  deployment.id,
  'gws app list --json'
);
```

### Using the API

```bash
# Create deployment
curl -X POST http://localhost:3001/api/deploy \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-gws-app",
    "region": "nyc3",
    "size": "s-1vcpu-2gb"
  }'

# Execute command
curl -X POST http://localhost:3001/api/deployments/deploy-123/execute \
  -H "Content-Type: application/json" \
  -d '{"command": "gws app list"}'

# Delete deployment
curl -X DELETE http://localhost:3001/api/deployments/deploy-123
```

## Server Configuration

Each deployed server includes:

- **Operating System**: Ubuntu 22.04 LTS
- **Node.js**: Latest LTS version
- **Docker**: For containerization
- **PicoClaw**: Installed globally via npm
- **GWS CLI**: Installed globally via npm
- **Firewall**: Configured for ports 22, 80, 443, 3000
- **Systemd Service**: Auto-starts GWS on boot

### GWS Server Structure

```
/opt/gws-deployment/
├── node_modules/
├── apps/
│   └── (user applications)
├── config/
│   └── gws.config.json
└── logs/
    └── gws.log
```

## Security Considerations

1. **API Keys**: Store cloud provider API keys securely in environment variables
2. **Access Keys**: Each deployment gets a unique access key
3. **Firewall**: Only necessary ports are opened
4. **SSH Access**: Optional - only if you provide SSH key
5. **Authentication**: Enable GWS authentication for production use

## Troubleshooting

### Deployment Times Out
- Check cloud provider status page
- Verify API key has correct permissions
- Increase timeout in `waitForServer()` method

### Cannot Connect to Endpoint
- Wait 3-5 minutes for cloud-init to complete
- Check firewall rules on cloud provider dashboard
- Verify server is in "active" status

### GWS Commands Fail
- Ensure cloud-init completed (check deployment logs)
- Verify GWS CLI installed: SSH into server and run `gws --version`
- Check GWS service status: `systemctl status gws-app`

## Advanced Usage

### Custom Cloud-Init Script

Modify the `generateCloudInit()` method in `deployment-system.js` to customize server setup:

```javascript
generateCloudInit() {
  return `#!/bin/bash
# Your custom initialization script
apt-get update
# ... additional commands
`;
}
```

### Multi-Region Deployments

```javascript
const regions = ['nyc3', 'sfo3', 'lon1'];
const deployments = await Promise.all(
  regions.map(region => 
    deployer.deploy({ serverConfig: { region } })
  )
);
```

### Load Balancing

Deploy multiple servers and use a load balancer:

```javascript
// Create 3 servers
const servers = await Promise.all([
  deployer.deploy({ serverConfig: { name: 'gws-1' } }),
  deployer.deploy({ serverConfig: { name: 'gws-2' } }),
  deployer.deploy({ serverConfig: { name: 'gws-3' } }),
]);

// Configure load balancer with server IPs
const ips = servers.map(s => s.ip);
```

## Development

### Running in Development Mode

```bash
npm run dev
```

This uses nodemon for auto-reloading on code changes.

### Testing

```bash
# Test deployment
curl http://localhost:3001/health

# Manual deployment test
node deployment-system.js
```

## License

MIT

## Support

For issues, questions, or contributions, please open an issue on GitHub or contact the maintainers.

## Roadmap

- [ ] Support for more cloud providers (GCP, Azure)
- [ ] Automated backups
- [ ] Deployment templates
- [ ] Monitoring and alerting
- [ ] Auto-scaling
- [ ] CI/CD integration
- [ ] Web dashboard improvements
- [ ] Multi-user support with RBAC
