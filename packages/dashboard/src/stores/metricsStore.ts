import { create } from 'zustand';
import type { Service, ServiceOverview, TimeSeriesPoint, Trace, EventRow } from '../api/client';

interface MetricsState {
  // Services
  services: Service[];
  selectedService: string | null;

  // Overview
  overview: ServiceOverview | null;

  // Time series
  timeSeries: TimeSeriesPoint[];

  // Traces
  recentTraces: Trace[];

  // Events
  recentEvents: EventRow[];

  // Real-time
  liveTraces: Trace[];
  isConnected: boolean;

  // Time range
  timeRange: '15m' | '1h' | '6h' | '24h' | '7d';

  // Actions
  setServices: (services: Service[]) => void;
  setSelectedService: (service: string | null) => void;
  setOverview: (overview: ServiceOverview | null) => void;
  setTimeSeries: (data: TimeSeriesPoint[]) => void;
  setRecentTraces: (traces: Trace[]) => void;
  setRecentEvents: (events: EventRow[]) => void;
  addLiveTrace: (trace: Trace) => void;
  setIsConnected: (connected: boolean) => void;
  setTimeRange: (range: '15m' | '1h' | '6h' | '24h' | '7d') => void;
}

export const useMetricsStore = create<MetricsState>((set) => ({
  services: [],
  selectedService: null,
  overview: null,
  timeSeries: [],
  recentTraces: [],
  recentEvents: [],
  liveTraces: [],
  isConnected: false,
  timeRange: '1h',

  setServices: (services) => set({ services }),
  setSelectedService: (service) => set({ selectedService: service }),
  setOverview: (overview) => set({ overview }),
  setTimeSeries: (data) => set({ timeSeries: data }),
  setRecentTraces: (traces) => set({ recentTraces: traces }),
  setRecentEvents: (events) => set({ recentEvents: events }),
  addLiveTrace: (trace) =>
    set((state) => ({
      liveTraces: [trace, ...state.liveTraces].slice(0, 100),
    })),
  setIsConnected: (connected) => set({ isConnected: connected }),
  setTimeRange: (range) => set({ timeRange: range }),
}));

export function getTimeRangeMs(range: string): number {
  switch (range) {
    case '15m': return 15 * 60 * 1000;
    case '1h': return 60 * 60 * 1000;
    case '6h': return 6 * 60 * 60 * 1000;
    case '24h': return 24 * 60 * 60 * 1000;
    case '7d': return 7 * 24 * 60 * 60 * 1000;
    default: return 60 * 60 * 1000;
  }
}
