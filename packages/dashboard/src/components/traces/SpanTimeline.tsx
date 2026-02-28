import { clsx } from 'clsx';
import type { Trace } from '../../api/client';

interface SpanTimelineProps {
  spans: Trace[];
  onSelectSpan: (span: Trace) => void;
  selectedSpan: Trace | null;
}

export function SpanTimeline({ spans, onSelectSpan, selectedSpan }: SpanTimelineProps) {
  if (spans.length === 0) return null;

  const startTimes = spans.map((s) => new Date(s.started_at).getTime());
  const endTimes = spans.map((s) => new Date(s.ended_at).getTime());
  const minTime = Math.min(...startTimes);
  const maxTime = Math.max(...endTimes);
  const totalDuration = maxTime - minTime || 1;

  return (
    <div className="card">
      <h3 className="text-sm font-medium text-gray-400 mb-4">Span Timeline</h3>
      <div className="space-y-1">
        {spans.map((span) => {
          const start = new Date(span.started_at).getTime();
          const end = new Date(span.ended_at).getTime();
          const left = ((start - minTime) / totalDuration) * 100;
          const width = Math.max(((end - start) / totalDuration) * 100, 0.5);
          const isSelected = selectedSpan?.span_id === span.span_id;
          const depth = getSpanDepth(span, spans);

          return (
            <div
              key={span.id}
              className={clsx(
                'flex items-center gap-3 px-3 py-1.5 rounded cursor-pointer transition-colors',
                isSelected ? 'bg-brand-600/20' : 'hover:bg-gray-800/50',
              )}
              onClick={() => onSelectSpan(span)}
              style={{ paddingLeft: `${depth * 20 + 12}px` }}
            >
              <div className="w-36 flex-shrink-0">
                <p className="text-xs font-mono text-gray-300 truncate">{span.operation}</p>
              </div>
              <div className="flex-1 h-6 bg-gray-800 rounded relative">
                <div
                  className={clsx(
                    'absolute top-0.5 bottom-0.5 rounded',
                    span.error ? 'bg-red-500/60' : 'bg-brand-500/60',
                  )}
                  style={{ left: `${left}%`, width: `${width}%` }}
                />
              </div>
              <div className="w-20 text-right">
                <span className="text-xs font-mono text-gray-400">
                  {span.duration_ms.toFixed(1)}ms
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Time axis */}
      <div className="flex justify-between mt-3 px-3 text-xs text-gray-600">
        <span>0ms</span>
        <span>{((maxTime - minTime) / 2).toFixed(0)}ms</span>
        <span>{(maxTime - minTime).toFixed(0)}ms</span>
      </div>
    </div>
  );
}

function getSpanDepth(span: Trace, allSpans: Trace[]): number {
  let depth = 0;
  let current = span;
  while (current.parent_span_id) {
    const parent = allSpans.find((s) => s.span_id === current.parent_span_id);
    if (!parent) break;
    depth++;
    current = parent;
  }
  return depth;
}
