import { useState, useEffect } from 'react';
import { Search, Filter } from 'lucide-react';
import { TraceList } from '../components/traces/TraceList';
import { TraceDetail } from '../components/traces/TraceDetail';
import { api } from '../api/client';
import type { Trace } from '../api/client';

export function Traces() {
  const [traces, setTraces] = useState<Trace[]>([]);
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterError, setFilterError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params: Record<string, string> = { limit: '100' };
    if (filterError) params.error = 'true';
    if (search) params.operation = search;

    api
      .getTraces(params)
      .then((result) => setTraces(result.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [search, filterError]);

  if (selectedTraceId) {
    return <TraceDetail traceId={selectedTraceId} onBack={() => setSelectedTraceId(null)} />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Traces</h1>
        <p className="text-sm text-gray-500 mt-1">Distributed traces across your services</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search by operation..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg pl-10 pr-4 py-2.5 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <button
          onClick={() => setFilterError(!filterError)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            filterError
              ? 'bg-red-500/10 text-red-400 border border-red-500/30'
              : 'bg-gray-800 text-gray-400 border border-gray-700 hover:text-white'
          }`}
        >
          <Filter className="w-4 h-4" />
          Errors Only
        </button>
      </div>

      {/* Trace List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-500" />
        </div>
      ) : (
        <TraceList traces={traces} onSelect={setSelectedTraceId} />
      )}
    </div>
  );
}
