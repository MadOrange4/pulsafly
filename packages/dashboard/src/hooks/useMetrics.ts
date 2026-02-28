import { useEffect, useCallback } from 'react';
import { api } from '../api/client';
import { useMetricsStore, getTimeRangeMs } from '../stores/metricsStore';

export function useMetrics() {
  const {
    selectedService,
    timeRange,
    setServices,
    setOverview,
    setTimeSeries,
    setRecentTraces,
    setRecentEvents,
  } = useMetricsStore();

  const refresh = useCallback(async () => {
    try {
      const services = await api.getServices();
      setServices(services);

      const service = selectedService ?? services[0]?.name;
      if (!service) return;

      const now = new Date();
      const from = new Date(now.getTime() - getTimeRangeMs(timeRange)).toISOString();
      const to = now.toISOString();

      const [overview, timeSeries, traces, events] = await Promise.all([
        api.getServiceOverview(service, from, to),
        api.getTimeSeries(service, from, to),
        api.getTraces({ service, from, to, limit: '50' }),
        api.getEvents({ service, from, to, limit: '20' }),
      ]);

      setOverview(overview);
      setTimeSeries(timeSeries);
      setRecentTraces(traces.data);
      setRecentEvents(events);
    } catch (err) {
      console.error('Failed to fetch metrics:', err);
    }
  }, [selectedService, timeRange, setServices, setOverview, setTimeSeries, setRecentTraces, setRecentEvents]);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 15000);
    return () => clearInterval(interval);
  }, [refresh]);

  return { refresh };
}
