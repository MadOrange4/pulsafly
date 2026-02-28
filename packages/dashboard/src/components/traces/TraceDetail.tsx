import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { clsx } from 'clsx';
import { api } from '../../api/client';
import type { TraceDetail as TraceDetailType, Trace } from '../../api/client';
import { SpanTimeline } from './SpanTimeline';

interface TraceDetailProps {
  traceId: string;
  onBack: () => void;
}

export function TraceDetail({ traceId, onBack }: TraceDetailProps) {
  const [detail, setDetail] = useState<TraceDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSpan, setSelectedSpan] = useState<Trace | null>(null);

  useEffect(() => {
    api
      .getTraceDetail(traceId)
      .then(setDetail)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [traceId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-500" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">Trace not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-gray-800 rounded-lg transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-400" />
        </button>
        <div>
          <h2 className="text-lg font-semibold text-white">Trace Detail</h2>
          <p className="text-sm text-gray-500 font-mono">{traceId}</p>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card">
          <p className="text-xs text-gray-500">Total Spans</p>
          <p className="text-2xl font-bold text-white">{detail.totalSpans}</p>
        </div>
        <div className="card">
          <p className="text-xs text-gray-500">Total Duration</p>
          <p className="text-2xl font-bold text-white">{detail.totalDurationMs.toFixed(1)}ms</p>
        </div>
        <div className="card">
          <p className="text-xs text-gray-500">Errors</p>
          <p className={clsx('text-2xl font-bold', detail.spans.some((s) => s.error) ? 'text-red-400' : 'text-emerald-400')}>
            {detail.spans.filter((s) => s.error).length}
          </p>
        </div>
      </div>

      {/* Timeline */}
      <SpanTimeline spans={detail.spans} onSelectSpan={setSelectedSpan} selectedSpan={selectedSpan} />

      {/* Span Detail */}
      {selectedSpan && (
        <div className="card">
          <h3 className="text-sm font-medium text-gray-400 mb-4">Span Detail</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-500">Operation</p>
              <p className="text-white font-mono">{selectedSpan.operation}</p>
            </div>
            <div>
              <p className="text-gray-500">Service</p>
              <p className="text-white">{selectedSpan.service_name}</p>
            </div>
            <div>
              <p className="text-gray-500">Duration</p>
              <p className="text-white font-mono">{selectedSpan.duration_ms.toFixed(2)}ms</p>
            </div>
            <div>
              <p className="text-gray-500">Status</p>
              <p className={selectedSpan.error ? 'text-red-400' : 'text-emerald-400'}>
                {selectedSpan.error ? 'Error' : `${selectedSpan.status_code ?? 'OK'}`}
              </p>
            </div>
            <div>
              <p className="text-gray-500">Span ID</p>
              <p className="text-white font-mono text-xs">{selectedSpan.span_id}</p>
            </div>
            <div>
              <p className="text-gray-500">Parent Span ID</p>
              <p className="text-white font-mono text-xs">{selectedSpan.parent_span_id ?? 'None (root)'}</p>
            </div>
            {selectedSpan.metadata && (
              <div className="col-span-2">
                <p className="text-gray-500 mb-2">Metadata</p>
                <pre className="bg-gray-950 rounded-lg p-3 text-xs text-gray-300 overflow-auto">
                  {JSON.stringify(JSON.parse(selectedSpan.metadata), null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
