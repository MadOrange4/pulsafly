import { NavLink } from 'react-router-dom';
import { BarChart3, Activity, Bell, Settings, Radio } from 'lucide-react';
import { clsx } from 'clsx';
import { useMetricsStore } from '../stores/metricsStore';

const navItems = [
  { to: '/', icon: BarChart3, label: 'Dashboard' },
  { to: '/traces', icon: Activity, label: 'Traces' },
  { to: '/alerts', icon: Bell, label: 'Alerts' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export function Sidebar() {
  const isConnected = useMetricsStore((s) => s.isConnected);

  return (
    <aside className="w-64 bg-gray-900 border-r border-gray-800 flex flex-col min-h-screen">
      <div className="p-6 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-lg flex items-center justify-center font-bold text-white text-sm select-none">
            Pf
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">Pulsafly</h1>
            <p className="text-xs text-gray-500">Performance Monitoring</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-600/10 text-brand-400'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800',
              )
            }
          >
            <Icon className="w-4.5 h-4.5" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Connection Status */}
      <div className="p-4 border-t border-gray-800">
        <div className="flex items-center gap-2 text-xs">
          <Radio
            className={clsx(
              'w-3.5 h-3.5',
              isConnected ? 'text-emerald-400' : 'text-red-400',
            )}
          />
          <span className={isConnected ? 'text-emerald-400' : 'text-red-400'}>
            {isConnected ? 'Live connected' : 'Disconnected'}
          </span>
        </div>
      </div>
    </aside>
  );
}
