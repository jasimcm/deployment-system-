import React, { useState, useEffect } from 'react';
import { Cloud, Server, Terminal, Key, Trash2, Plus, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';

export default function DeploymentManager() {
  const [deployments, setDeployments] = useState([]);
  const [activeTab, setActiveTab] = useState('deployments');
  const [showNewDeployment, setShowNewDeployment] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedDeployment, setSelectedDeployment] = useState(null);
  
  // New deployment form state
  const [newDeployConfig, setNewDeployConfig] = useState({
    name: '',
    region: 'nyc3',
    size: 's-1vcpu-2gb',
    provider: 'digitalocean'
  });

  // Simulated API calls - replace with actual backend
  const api = {
    async createDeployment(config) {
      setLoading(true);
      try {
        const response = await fetch('/api/deploy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config)
        });
        const deployment = await response.json();
        return deployment;
      } finally {
        setLoading(false);
      }
    },

    async listDeployments() {
      const response = await fetch('/api/deployments');
      return await response.json();
    },

    async deleteDeployment(id) {
      await fetch(`/api/deployments/${id}`, { method: 'DELETE' });
    },

    async executeCommand(deploymentId, command) {
      const response = await fetch(`/api/deployments/${deploymentId}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command })
      });
      return await response.json();
    }
  };

  useEffect(() => {
    loadDeployments();
  }, []);

  const loadDeployments = async () => {
    try {
      const data = await api.listDeployments();
      setDeployments(data);
    } catch (error) {
      console.error('Failed to load deployments:', error);
    }
  };

  const handleCreateDeployment = async () => {
    try {
      const deployment = await api.createDeployment(newDeployConfig);
      setDeployments([...deployments, deployment]);
      setShowNewDeployment(false);
      setNewDeployConfig({ name: '', region: 'nyc3', size: 's-1vcpu-2gb', provider: 'digitalocean' });
    } catch (error) {
      alert('Failed to create deployment: ' + error.message);
    }
  };

  const handleDeleteDeployment = async (id) => {
    if (!confirm('Are you sure you want to delete this deployment? This will destroy the server.')) {
      return;
    }
    
    try {
      await api.deleteDeployment(id);
      setDeployments(deployments.filter(d => d.id !== id));
    } catch (error) {
      alert('Failed to delete deployment: ' + error.message);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    alert('Copied to clipboard!');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="max-w-7xl mx-auto p-6">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Cloud className="w-10 h-10 text-purple-400" />
            <h1 className="text-4xl font-bold text-white">GWS Deployment System</h1>
          </div>
          <p className="text-slate-300">Deploy and manage PicoClaw + GWS CLI servers</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 mb-6 border-b border-slate-700">
          <button
            onClick={() => setActiveTab('deployments')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'deployments'
                ? 'text-purple-400 border-b-2 border-purple-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Deployments
          </button>
          <button
            onClick={() => setActiveTab('console')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'console'
                ? 'text-purple-400 border-b-2 border-purple-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Console
          </button>
        </div>

        {/* Deployments Tab */}
        {activeTab === 'deployments' && (
          <div>
            {/* Action Bar */}
            <div className="flex justify-between items-center mb-6">
              <button
                onClick={() => setShowNewDeployment(!showNewDeployment)}
                className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                New Deployment
              </button>
              <button
                onClick={loadDeployments}
                className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </button>
            </div>

            {/* New Deployment Form */}
            {showNewDeployment && (
              <div className="bg-slate-800 rounded-lg p-6 mb-6 border border-slate-700">
                <h3 className="text-xl font-semibold text-white mb-4">Create New Deployment</h3>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Deployment Name
                    </label>
                    <input
                      type="text"
                      value={newDeployConfig.name}
                      onChange={(e) => setNewDeployConfig({...newDeployConfig, name: e.target.value})}
                      placeholder="my-gws-app"
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Provider
                    </label>
                    <select
                      value={newDeployConfig.provider}
                      onChange={(e) => setNewDeployConfig({...newDeployConfig, provider: e.target.value})}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500"
                    >
                      <option value="digitalocean">DigitalOcean</option>
                      <option value="linode">Linode</option>
                      <option value="vultr">Vultr</option>
                      <option value="aws">AWS EC2</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Region
                    </label>
                    <select
                      value={newDeployConfig.region}
                      onChange={(e) => setNewDeployConfig({...newDeployConfig, region: e.target.value})}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500"
                    >
                      <option value="nyc3">New York 3</option>
                      <option value="sfo3">San Francisco 3</option>
                      <option value="lon1">London 1</option>
                      <option value="fra1">Frankfurt 1</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Server Size
                    </label>
                    <select
                      value={newDeployConfig.size}
                      onChange={(e) => setNewDeployConfig({...newDeployConfig, size: e.target.value})}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500"
                    >
                      <option value="s-1vcpu-1gb">1 vCPU / 1GB RAM</option>
                      <option value="s-1vcpu-2gb">1 vCPU / 2GB RAM</option>
                      <option value="s-2vcpu-4gb">2 vCPU / 4GB RAM</option>
                      <option value="s-4vcpu-8gb">4 vCPU / 8GB RAM</option>
                    </select>
                  </div>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={handleCreateDeployment}
                    disabled={loading || !newDeployConfig.name}
                    className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-600 text-white px-6 py-2 rounded-lg transition-colors"
                  >
                    {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    {loading ? 'Deploying...' : 'Deploy Server'}
                  </button>
                  <button
                    onClick={() => setShowNewDeployment(false)}
                    className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-2 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Deployments Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {deployments.length === 0 ? (
                <div className="col-span-2 text-center py-12 bg-slate-800 rounded-lg border border-slate-700">
                  <Server className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                  <p className="text-slate-400">No deployments yet. Create your first deployment to get started.</p>
                </div>
              ) : (
                deployments.map((deployment) => (
                  <div key={deployment.id} className="bg-slate-800 rounded-lg p-6 border border-slate-700 hover:border-purple-500 transition-colors">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                        <Server className="w-8 h-8 text-purple-400" />
                        <div>
                          <h3 className="text-lg font-semibold text-white">{deployment.name || deployment.id}</h3>
                          <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full ${
                            deployment.status === 'active' 
                              ? 'bg-green-500/20 text-green-400' 
                              : 'bg-yellow-500/20 text-yellow-400'
                          }`}>
                            {deployment.status === 'active' ? <CheckCircle className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                            {deployment.status}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => handleDeleteDeployment(deployment.id)}
                        className="text-red-400 hover:text-red-300 transition-colors"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="text-xs text-slate-500 uppercase tracking-wider">Endpoint</label>
                        <div className="flex items-center gap-2 mt-1">
                          <code className="text-sm text-purple-300 bg-slate-900 px-3 py-1 rounded flex-1">
                            {deployment.endpoint}
                          </code>
                          <button
                            onClick={() => copyToClipboard(deployment.endpoint)}
                            className="text-slate-400 hover:text-white transition-colors"
                          >
                            <Key className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="text-xs text-slate-500 uppercase tracking-wider">Access Key</label>
                        <div className="flex items-center gap-2 mt-1">
                          <code className="text-sm text-green-300 bg-slate-900 px-3 py-1 rounded flex-1 truncate">
                            {deployment.accessKey}
                          </code>
                          <button
                            onClick={() => copyToClipboard(deployment.accessKey)}
                            className="text-slate-400 hover:text-white transition-colors"
                          >
                            <Key className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-slate-500">IP:</span>
                          <span className="text-slate-300 ml-2">{deployment.ip}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">Created:</span>
                          <span className="text-slate-300 ml-2">
                            {new Date(deployment.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => setSelectedDeployment(deployment)}
                        className="w-full mt-4 flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg transition-colors"
                      >
                        <Terminal className="w-4 h-4" />
                        Open Console
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Console Tab */}
        {activeTab === 'console' && (
          <ConsolePanel 
            deployment={selectedDeployment} 
            onExecuteCommand={(cmd) => api.executeCommand(selectedDeployment.id, cmd)}
          />
        )}
      </div>
    </div>
  );
}

function ConsolePanel({ deployment, onExecuteCommand }) {
  const [command, setCommand] = useState('');
  const [output, setOutput] = useState([]);
  const [executing, setExecuting] = useState(false);

  const handleExecute = async () => {
    if (!command.trim() || !deployment) return;

    setExecuting(true);
    setOutput([...output, { type: 'input', text: `$ ${command}` }]);

    try {
      const result = await onExecuteCommand(command);
      setOutput(prev => [...prev, { type: 'output', text: result.output || JSON.stringify(result) }]);
    } catch (error) {
      setOutput(prev => [...prev, { type: 'error', text: error.message }]);
    } finally {
      setExecuting(false);
      setCommand('');
    }
  };

  if (!deployment) {
    return (
      <div className="text-center py-12 bg-slate-800 rounded-lg border border-slate-700">
        <Terminal className="w-16 h-16 text-slate-600 mx-auto mb-4" />
        <p className="text-slate-400">Select a deployment to access the console</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-800 rounded-lg border border-slate-700">
      <div className="border-b border-slate-700 px-4 py-3 flex items-center gap-3">
        <Terminal className="w-5 h-5 text-purple-400" />
        <span className="text-white font-medium">{deployment.name || deployment.id}</span>
        <span className="text-slate-500 text-sm ml-auto">{deployment.endpoint}</span>
      </div>

      <div className="p-4 bg-slate-900 font-mono text-sm h-96 overflow-y-auto">
        {output.map((line, i) => (
          <div
            key={i}
            className={
              line.type === 'input'
                ? 'text-green-400'
                : line.type === 'error'
                ? 'text-red-400'
                : 'text-slate-300'
            }
          >
            {line.text}
          </div>
        ))}
      </div>

      <div className="border-t border-slate-700 p-4 flex gap-2">
        <input
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleExecute()}
          placeholder="Enter GWS CLI command (e.g., gws app list)"
          className="flex-1 bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
          disabled={executing}
        />
        <button
          onClick={handleExecute}
          disabled={executing || !command.trim()}
          className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-600 text-white px-6 py-2 rounded-lg transition-colors"
        >
          {executing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Terminal className="w-4 h-4" />}
          Execute
        </button>
      </div>
    </div>
  );
}
