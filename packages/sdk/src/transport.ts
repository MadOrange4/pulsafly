import type { IngestPayload, TraceStackConfig } from './types.js';

export class Transport {
  private readonly serverUrl: string;
  private readonly apiKey: string;
  private readonly maxRetries: number;
  private readonly debug: boolean;

  constructor(config: TraceStackConfig) {
    this.serverUrl = config.serverUrl.replace(/\/$/, '');
    this.apiKey = config.apiKey;
    this.maxRetries = config.maxRetries ?? 3;
    this.debug = config.debug ?? false;
  }

  async send(payload: IngestPayload): Promise<boolean> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const response = await fetch(`${this.serverUrl}/api/ingest`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-tracestack-key': this.apiKey,
          },
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          if (this.debug) {
            console.debug(`[TraceStack] Sent payload successfully`);
          }
          return true;
        }

        if (response.status === 429) {
          // Rate limited — exponential backoff
          const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
          if (this.debug) {
            console.debug(`[TraceStack] Rate limited, retrying in ${delay}ms`);
          }
          await this.sleep(delay);
          continue;
        }

        lastError = new Error(`HTTP ${response.status}: ${response.statusText}`);
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));

        if (attempt < this.maxRetries) {
          const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
          if (this.debug) {
            console.debug(`[TraceStack] Send failed, retrying in ${delay}ms: ${lastError.message}`);
          }
          await this.sleep(delay);
        }
      }
    }

    if (this.debug) {
      console.error(`[TraceStack] Failed to send after ${this.maxRetries} retries:`, lastError);
    }
    return false;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
