import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { logger } from '../utils/logger.js';
import type { Config } from '../config.js';

interface WSClient {
  ws: WebSocket;
  subscriptions: Set<string>;
  isAlive: boolean;
}

const clients = new Map<string, WSClient>();
let clientIdCounter = 0;

export function setupWebSocket(server: Server, config: Config): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });

  // Heartbeat to detect dead connections
  const heartbeat = setInterval(() => {
    for (const [id, client] of clients.entries()) {
      if (!client.isAlive) {
        client.ws.terminate();
        clients.delete(id);
        logger.debug(`WebSocket client ${id} terminated (no heartbeat)`);
        continue;
      }
      client.isAlive = false;
      client.ws.ping();
    }
  }, config.wsHeartbeatIntervalMs);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  wss.on('connection', (ws) => {
    const clientId = `ws_${++clientIdCounter}`;
    const client: WSClient = {
      ws,
      subscriptions: new Set(['traces', 'metrics', 'events']), // Subscribe to all by default
      isAlive: true,
    };
    clients.set(clientId, client);
    logger.debug(`WebSocket client connected: ${clientId}`);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString()) as {
          type: 'subscribe' | 'unsubscribe';
          channel: string;
        };

        if (msg.type === 'subscribe') {
          client.subscriptions.add(msg.channel);
          ws.send(JSON.stringify({ type: 'subscribed', channel: msg.channel }));
        } else if (msg.type === 'unsubscribe') {
          client.subscriptions.delete(msg.channel);
          ws.send(JSON.stringify({ type: 'unsubscribed', channel: msg.channel }));
        }
      } catch {
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
      }
    });

    ws.on('close', () => {
      clients.delete(clientId);
      logger.debug(`WebSocket client disconnected: ${clientId}`);
    });

    // Send welcome message
    ws.send(
      JSON.stringify({
        type: 'connected',
        clientId,
        subscriptions: Array.from(client.subscriptions),
      }),
    );
  });

  logger.info('WebSocket server initialized on /ws');
  return wss;
}

function broadcast(channel: string, data: unknown): void {
  const message = JSON.stringify({ type: channel, data, timestamp: new Date().toISOString() });
  for (const client of clients.values()) {
    if (client.subscriptions.has(channel) && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(message);
    }
  }
}

export function broadcastTrace(trace: unknown): void {
  broadcast('traces', trace);
}

export function broadcastMetric(metric: unknown): void {
  broadcast('metrics', metric);
}

export function broadcastEvent(event: unknown): void {
  broadcast('events', event);
}

export function getConnectedClients(): number {
  return clients.size;
}
