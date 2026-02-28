import { Activity, AlertTriangle, Clock, Zap } from 'lucide-react';
import { MetricCard } from '../components/MetricCard';
import { ResponseTimeChart } from '../components/charts/ResponseTimeChart';
import { ThroughputChart } from '../components/charts/ThroughputChart';
import { ErrorRateChart } from '../components/charts/ErrorRateChart';
import { TraceList } from '../components/traces/TraceList';
import { useMetricsStore } from '../stores/metricsStore';

export function Dashboard() {
  const { services, selectedService, overview, recentTraces, timeRange, setSelectedService, setTimeRange } =
    useMetricsStore();

  const errorRate =
    overview && overview.totalRequests > 0
      ? ((overview.errorCount / overview.totalRequests) * 100).toFixed(2)
      : '0.00';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">
            Real-time application performance monitoring
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Service selector */}
          <select
            value={selectedService ?? ''}
            onChange={(e) => setSelectedService(e.target.value || null)}
            className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            {services.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name}
              </option>
            ))}
            {services.length === 0 && <option value="">No services</option>}
          </select>

          {/* Time range selector */}
          <div className="flex bg-gray-800 rounded-lg border border-gray-700">
            {(['15m', '1h', '6h', '24h', '7d'] as const).map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-3 py-2 text-xs font-medium transition-colors ${
                  timeRange === range
                    ? 'bg-brand-600 text-white rounded-lg'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {range}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          title="Total Requests"
          value={overview?.totalRequests.toLocaleString() ?? '0'}
          icon={Activity}
          variant="default"
        />
        <MetricCard
          title="Avg Response Time"
          value={`${overview?.avgDuration ?? 0}ms`}
          subtitle={`P95: ${overview?.p95Duration ?? 0}ms`}
          icon={Clock}
          variant="default"
        />
        <MetricCard
          title="Error Rate"
          value={`${errorRate}%`}
          subtitle={`${overview?.errorCount ?? 0} errors`}
          icon={AlertTriangle}
          variant={Number(errorRate) > 5 ? 'error' : Number(errorRate) > 1 ? 'warning' : 'success'}
        />
        <MetricCard
          title="P99 Latency"
          value={`${overview?.p99Duration ?? 0}ms`}
          icon={Zap}
          variant={
            (overview?.p99Duration ?? 0) > 5000
              ? 'error'
              : (overview?.p99Duration ?? 0) > 1000
                ? 'warning'
                : 'success'
          }
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ResponseTimeChart />
        <ThroughputChart />
      </div>

      <ErrorRateChart />

      {/* Recent Traces */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4">Recent Traces</h2>
        <TraceList traces={recentTraces} />
      </div>
    </div>
  );
}
