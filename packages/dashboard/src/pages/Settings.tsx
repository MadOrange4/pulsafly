import { useState, useEffect } from 'react';
import { Server, Database, Wifi, RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import type { HealthStatus } from '../api/client';
import { clsx } from 'clsx';

export function Settings() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchHealth = () => {
    setLoading(true);
    api
      .health()
      .then(setHealth)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <p className="text-sm text-gray-500 mt-1">Server status and configuration</p>
        </div>
        <button
          onClick={fetchHealth}
          className="flex items-center gap-2 px-4 py-2 bg-gray-800 border border-gray-700 text-gray-300 rounded-lg text-sm hover:text-white transition-colors"
        >
          <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {/* Server Status */}
      <div className="card">
        <h2 className="text-lg font-semibold text-white mb-6">Server Health</h2>
        {health ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
            <div className="flex items-center gap-3">
              <div
                className={clsx(
                  'p-2 rounded-lg',
                  health.status === 'healthy' ? 'bg-emerald-500/10' : 'bg-red-500/10',
                )}
              >
                <Server
                  className={clsx(
                    'w-5 h-5',
                    health.status === 'healthy' ? 'text-emerald-400' : 'text-red-400',
                  )}
                />
              </div>
              <div>
                <p className="text-xs text-gray-500">Status</p>
                <p
                  className={clsx(
                    'text-sm font-medium',
                    health.status === 'healthy' ? 'text-emerald-400' : 'text-red-400',
                  )}
                >
                  {health.status}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Database className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Database</p>
                <p className="text-sm font-medium text-white">{health.database}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <Wifi className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <p className="text-xs text-gray-500">WS Clients</p>
                <p className="text-sm font-medium text-white">{health.wsClients}</p>
              </div>
            </div>

            <div>
              <p className="text-xs text-gray-500">Version</p>
              <p className="text-sm font-medium text-white font-mono">{health.version}</p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Uptime</p>
              <p className="text-sm font-medium text-white">{formatUptime(health.uptime)}</p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Memory (RSS / Heap)</p>
              <p className="text-sm font-medium text-white font-mono">
                {health.memory.rss}MB / {health.memory.heapUsed}MB
              </p>
            </div>
          </div>
        ) : (
          <p className="text-gray-500">Unable to connect to server</p>
        )}
      </div>

      {/* Configuration Docs */}
      <div className="card">
        <h2 className="text-lg font-semibold text-white mb-4">Configuration</h2>
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-medium text-gray-300 mb-2">Environment Variables</h3>
            <div className="bg-gray-950 rounded-lg p-4 font-mono text-xs text-gray-300 space-y-1">
              <p><span className="text-brand-400">TRACESTACK_PORT</span>=3899</p>
              <p><span className="text-brand-400">TRACESTACK_HOST</span>=0.0.0.0</p>
              <p><span className="text-brand-400">TRACESTACK_DB_PATH</span>=./tracestack.db</p>
              <p><span className="text-brand-400">TRACESTACK_API_KEYS</span>=ts_dev_key_12345</p>
              <p><span className="text-brand-400">TRACESTACK_CORS_ORIGINS</span>=http://localhost:5173</p>
              <p><span className="text-brand-400">TRACESTACK_RETENTION_DAYS</span>=30</p>
              <p><span className="text-brand-400">LOG_LEVEL</span>=info</p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium text-gray-300 mb-2">Quick Start</h3>
            <div className="bg-gray-950 rounded-lg p-4 font-mono text-xs text-gray-300 space-y-1">
              <p className="text-gray-500"># Install SDK in your app</p>
              <p>npm install @tracestack/sdk</p>
              <p></p>
              <p className="text-gray-500"># Initialize</p>
              <p>const ts = new TraceStack({'{'}</p>
              <p>  serverUrl: 'http://localhost:3899',</p>
              <p>  apiKey: 'ts_dev_key_12345',</p>
              <p>  serviceName: 'my-app',</p>
              <p>{'}'});</p>
              <p>ts.start();</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const min = Math.floor((seconds % 3600) / 60);

  if (days > 0) return `${days}d ${hours}h ${min}m`;
  if (hours > 0) return `${hours}h ${min}m`;
  return `${min}m`;
}
