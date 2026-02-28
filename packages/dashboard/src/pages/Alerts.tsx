import { useState } from 'react';
import { Bell, Plus, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';
import { useMetricsStore } from '../stores/metricsStore';

interface AlertRule {
  id: string;
  name: string;
  service: string;
  condition: string;
  threshold: number;
  windowMinutes: number;
  enabled: boolean;
}

export function Alerts() {
  const { recentEvents, services } = useMetricsStore();
  const [rules, setRules] = useState<AlertRule[]>([
    {
      id: '1',
      name: 'High Error Rate',
      service: 'api-service',
      condition: 'error_rate_above',
      threshold: 5,
      windowMinutes: 5,
      enabled: true,
    },
    {
      id: '2',
      name: 'Slow Response Time',
      service: 'api-service',
      condition: 'latency_above',
      threshold: 2000,
      windowMinutes: 10,
      enabled: true,
    },
  ]);

  const [showAdd, setShowAdd] = useState(false);
  const [newRule, setNewRule] = useState({
    name: '',
    service: '',
    condition: 'error_rate_above',
    threshold: 5,
    windowMinutes: 5,
  });

  const addRule = () => {
    setRules([
      ...rules,
      {
        ...newRule,
        id: Date.now().toString(),
        enabled: true,
      },
    ]);
    setShowAdd(false);
    setNewRule({ name: '', service: '', condition: 'error_rate_above', threshold: 5, windowMinutes: 5 });
  };

  const toggleRule = (id: string) => {
    setRules(rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  };

  const deleteRule = (id: string) => {
    setRules(rules.filter((r) => r.id !== id));
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Alerts</h1>
          <p className="text-sm text-gray-500 mt-1">Configure alert rules and view recent alerts</p>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Rule
        </button>
      </div>

      {/* Add Rule Form */}
      {showAdd && (
        <div className="card space-y-4">
          <h3 className="text-sm font-medium text-gray-300">New Alert Rule</h3>
          <div className="grid grid-cols-2 gap-4">
            <input
              placeholder="Rule name"
              value={newRule.name}
              onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <select
              value={newRule.service}
              onChange={(e) => setNewRule({ ...newRule, service: e.target.value })}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200"
            >
              <option value="">Select service</option>
              {services.map((s) => (
                <option key={s.name} value={s.name}>{s.name}</option>
              ))}
            </select>
            <select
              value={newRule.condition}
              onChange={(e) => setNewRule({ ...newRule, condition: e.target.value })}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200"
            >
              <option value="error_rate_above">Error rate above (%)</option>
              <option value="latency_above">Latency above (ms)</option>
              <option value="throughput_below">Throughput below (req/min)</option>
            </select>
            <input
              type="number"
              placeholder="Threshold"
              value={newRule.threshold}
              onChange={(e) => setNewRule({ ...newRule, threshold: Number(e.target.value) })}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 text-sm text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={addRule}
              disabled={!newRule.name || !newRule.service}
              className="px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors disabled:opacity-50"
            >
              Create Rule
            </button>
          </div>
        </div>
      )}

      {/* Rules */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4">Alert Rules</h2>
        <div className="space-y-3">
          {rules.map((rule) => (
            <div key={rule.id} className="card flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Bell
                  className={clsx(
                    'w-5 h-5',
                    rule.enabled ? 'text-brand-400' : 'text-gray-600',
                  )}
                />
                <div>
                  <p className="text-sm font-medium text-white">{rule.name}</p>
                  <p className="text-xs text-gray-500">
                    {rule.service} · {rule.condition.replace(/_/g, ' ')} {rule.threshold} ·{' '}
                    {rule.windowMinutes}min window
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => toggleRule(rule.id)}
                  className={clsx(
                    'w-10 h-5 rounded-full transition-colors relative',
                    rule.enabled ? 'bg-brand-600' : 'bg-gray-700',
                  )}
                >
                  <div
                    className={clsx(
                      'w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform',
                      rule.enabled ? 'translate-x-5' : 'translate-x-0.5',
                    )}
                  />
                </button>
                <button
                  onClick={() => deleteRule(rule.id)}
                  className="p-1 text-gray-500 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Events */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4">Recent Events</h2>
        {recentEvents.length === 0 ? (
          <div className="card text-center py-8">
            <p className="text-gray-500">No events yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {recentEvents.map((event) => (
              <div key={event.id} className="card flex items-start gap-3 py-3">
                <div
                  className={clsx(
                    'w-2 h-2 rounded-full mt-1.5 flex-shrink-0',
                    event.level === 'critical' ? 'bg-red-500' :
                    event.level === 'error' ? 'bg-red-400' :
                    event.level === 'warn' ? 'bg-amber-400' : 'bg-blue-400',
                  )}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white">{event.message}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {event.service_name} · {event.type} · {new Date(event.timestamp).toLocaleString()}
                  </p>
                </div>
                <span
                  className={clsx(
                    'badge',
                    event.level === 'critical' || event.level === 'error' ? 'badge-error' :
                    event.level === 'warn' ? 'badge-warning' : 'badge-info',
                  )}
                >
                  {event.level}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
