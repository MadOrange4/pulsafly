import { useEffect, useRef, useCallback } from 'react';
import { useMetricsStore } from '../stores/metricsStore';

interface WSMessage {
  type: string;
  data: unknown;
  timestamp: string;
}

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const { setIsConnected, addLiveTrace } = useMetricsStore();

  const connect = useCallback(() => {
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

      ws.onopen = () => {
        setIsConnected(true);
        // Subscribe to all channels
        ws.send(JSON.stringify({ type: 'subscribe', channel: 'traces' }));
        ws.send(JSON.stringify({ type: 'subscribe', channel: 'metrics' }));
        ws.send(JSON.stringify({ type: 'subscribe', channel: 'events' }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as WSMessage;
          if (msg.type === 'traces') {
            addLiveTrace(msg.data as never);
          }
        } catch {
          // Ignore parse errors
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        // Reconnect after delay
        reconnectTimeoutRef.current = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };

      wsRef.current = ws;
    } catch {
      reconnectTimeoutRef.current = setTimeout(connect, 5000);
    }
  }, [setIsConnected, addLiveTrace]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      wsRef.current?.close();
    };
  }, [connect]);

  return { isConnected: useMetricsStore((s) => s.isConnected) };
}
