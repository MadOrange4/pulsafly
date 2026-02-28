import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../src/database/index.js', () => ({
  getDatabase: vi.fn(() => ({
    prepare: vi.fn(() => ({
      all: vi.fn(() => []),
      get: vi.fn(() => ({ total: 10, errors: 1, count: 5, avg_latency: 200 })),
    })),
  })),
}));

import { AggregatorService } from '../src/services/aggregator.js';

describe('AggregatorService', () => {
  let aggregator: AggregatorService;

  beforeEach(() => {
    vi.clearAllMocks();
    aggregator = new AggregatorService(60000);
  });

  it('should create an instance', () => {
    expect(aggregator).toBeDefined();
  });

  it('should start and stop without errors', () => {
    aggregator.start();
    aggregator.stop();
  });

  it('should handle aggregation when no data exists', () => {
    expect(() => aggregator.aggregate()).not.toThrow();
  });
});
