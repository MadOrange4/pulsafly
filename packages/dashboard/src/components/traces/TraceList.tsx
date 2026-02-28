import { clsx } from 'clsx';
import type { Trace } from '../../api/client';

interface TraceListProps {
  traces: Trace[];
  onSelect?: (traceId: string) => void;
}

export function TraceList({ traces, onSelect }: TraceListProps) {
  if (traces.length === 0) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">No traces found. Start sending telemetry data to see traces here.</p>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden p-0">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-800">
            <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-6 py-3">
              Operation
            </th>
            <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-6 py-3">
              Service
            </th>
            <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-6 py-3">
              Duration
            </th>
            <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-6 py-3">
              Status
            </th>
            <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-6 py-3">
              Time
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-800/50">
          {traces.map((trace) => (
            <tr
              key={trace.id}
              className="hover:bg-gray-800/30 cursor-pointer transition-colors"
              onClick={() => onSelect?.(trace.trace_id)}
            >
              <td className="px-6 py-3">
                <span className="text-sm font-mono text-gray-200">{trace.operation}</span>
              </td>
              <td className="px-6 py-3">
                <span className="badge badge-info">{trace.service_name}</span>
              </td>
              <td className="px-6 py-3">
                <span
                  className={clsx(
                    'text-sm font-mono',
                    trace.duration_ms > 1000 ? 'text-amber-400' :
                    trace.duration_ms > 5000 ? 'text-red-400' : 'text-gray-300',
                  )}
                >
                  {formatDuration(trace.duration_ms)}
                </span>
              </td>
              <td className="px-6 py-3">
                {trace.error ? (
                  <span className="badge badge-error">Error</span>
                ) : (
                  <span className="badge badge-success">
                    {trace.status_code ?? 'OK'}
                  </span>
                )}
              </td>
              <td className="px-6 py-3 text-sm text-gray-400">
                {new Date(trace.started_at).toLocaleTimeString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatDuration(ms: number): string {
  if (ms < 1) return `${(ms * 1000).toFixed(0)}µs`;
  if (ms < 1000) return `${ms.toFixed(1)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}
