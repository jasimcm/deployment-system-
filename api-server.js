import express from 'express';
import cors from 'cors';
import DeploymentSystem from './deployment-system.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize deployment system
const deployer = new DeploymentSystem(process.env.CLOUD_PROVIDER || 'digitalocean');

// API Routes

/**
 * Create new deployment
 * POST /api/deploy
 */
app.post('/api/deploy', async (req, res) => {
  try {
    const { name, region, size, provider, sshKey } = req.body;

    const deployment = await deployer.deploy({
      serverConfig: {
        name: name || `gws-server-${Date.now()}`,
        region: region || 'nyc3',
        size: size || 's-1vcpu-2gb',
      },
      sshKey,
    });

    res.json({
      success: true,
      deployment: {
        id: deployment.id,
        name,
        endpoint: deployment.endpoint,
        accessKey: deployment.accessKey,
        ip: deployment.ip,
        status: deployment.status,
        createdAt: deployment.createdAt,
        gwsCredentials: deployment.gwsCredentials,
      },
    });
  } catch (error) {
    console.error('Deployment error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * List all deployments
 * GET /api/deployments
 */
app.get('/api/deployments', (req, res) => {
  const deployments = deployer.listDeployments();
  res.json(deployments);
});

/**
 * Get specific deployment
 * GET /api/deployments/:id
 */
app.get('/api/deployments/:id', (req, res) => {
  const deployment = deployer.getDeployment(req.params.id);
  
  if (!deployment) {
    return res.status(404).json({
      success: false,
      error: 'Deployment not found',
    });
  }

  res.json(deployment);
});

/**
 * Delete deployment
 * DELETE /api/deployments/:id
 */
app.delete('/api/deployments/:id', async (req, res) => {
  try {
    await deployer.deleteDeployment(req.params.id);
    res.json({
      success: true,
      message: 'Deployment deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * Execute GWS command on deployment
 * POST /api/deployments/:id/execute
 */
app.post('/api/deployments/:id/execute', async (req, res) => {
  try {
    const { command } = req.body;
    const result = await deployer.executeGWSCommand(req.params.id, command);
    res.json({
      success: true,
      output: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * Update app on deployment
 * POST /api/deployments/:id/app/update
 */
app.post('/api/deployments/:id/app/update', async (req, res) => {
  try {
    const { appCode, appName } = req.body;
    const deployment = deployer.getDeployment(req.params.id);
    
    if (!deployment) {
      return res.status(404).json({
        success: false,
        error: 'Deployment not found',
      });
    }

    // Execute commands to update the app
    const commands = [
      `gws app create ${appName}`,
      `gws app deploy ${appName} --code "${appCode}"`,
    ];

    const results = [];
    for (const cmd of commands) {
      const result = await deployer.executeGWSCommand(req.params.id, cmd);
      results.push(result);
    }

    res.json({
      success: true,
      results,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * Create app on deployment
 * POST /api/deployments/:id/app/create
 */
app.post('/api/deployments/:id/app/create', async (req, res) => {
  try {
    const { appName, appType } = req.body;
    const result = await deployer.executeGWSCommand(
      req.params.id,
      `gws app create ${appName} --type ${appType || 'web'}`
    );

    res.json({
      success: true,
      output: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * Delete app on deployment
 * DELETE /api/deployments/:id/app/:appName
 */
app.delete('/api/deployments/:id/app/:appName', async (req, res) => {
  try {
    const result = await deployer.executeGWSCommand(
      req.params.id,
      `gws app delete ${req.params.appName} --force`
    );

    res.json({
      success: true,
      output: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * List apps on deployment
 * GET /api/deployments/:id/apps
 */
app.get('/api/deployments/:id/apps', async (req, res) => {
  try {
    const result = await deployer.executeGWSCommand(
      req.params.id,
      'gws app list --json'
    );

    res.json({
      success: true,
      apps: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * Health check
 * GET /health
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    deployments: deployer.listDeployments().length,
    timestamp: new Date().toISOString(),
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: err.message,
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Deployment API Server running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔑 Cloud Provider: ${process.env.CLOUD_PROVIDER || 'digitalocean'}`);
});

export default app;
