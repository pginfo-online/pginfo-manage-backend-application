import { describe, it, expect, vi } from 'vitest';
import type {
  HealthCheckService,
  HealthIndicatorService,
  PrismaHealthIndicator,
} from '@nestjs/terminus';
import type { Redis } from 'ioredis';
import type { PrismaService } from '../../src/platform/database/index.js';
import { HealthController } from '../../src/platform/observability/health.controller.js';

describe('HealthController', () => {
  it('checks both database and Redis on readiness', async () => {
    const pingCheck = vi.fn(async () => ({ database: { status: 'up' } }));
    const ping = vi.fn(async () => 'PONG');
    const attempt = vi.fn((fn: () => Promise<void>) => ({
      withTimeout: vi.fn(async () => {
        await fn();
        return { redis: { status: 'up' } };
      }),
    }));

    const healthCheckService = {
      check: vi.fn(async (indicators: Array<() => Promise<unknown>>) => {
        const results = await Promise.all(indicators.map((fn) => fn()));
        return { status: 'ok', details: Object.assign({}, ...results) };
      }),
    } as unknown as HealthCheckService;

    const healthIndicatorService = {
      check: vi.fn(() => ({ attempt })),
    } as unknown as HealthIndicatorService;

    const controller = new HealthController(
      healthCheckService,
      healthIndicatorService,
      { pingCheck } as unknown as PrismaHealthIndicator,
      {} as PrismaService,
      { ping } as unknown as Redis,
    );

    const result = await controller.readiness();
    expect(pingCheck).toHaveBeenCalledTimes(1);
    expect(ping).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      status: 'ok',
      details: {
        database: { status: 'up' },
        redis: { status: 'up' },
      },
    });
  });

  it('throws when Redis PING returns an unexpected value', async () => {
    const pingCheck = vi.fn(async () => ({ database: { status: 'up' } }));
    const ping = vi.fn(async () => 'NOPE');
    const attempt = vi.fn((fn: () => Promise<void>) => ({
      withTimeout: vi.fn(async () => {
        await fn();
        return { redis: { status: 'up' } };
      }),
    }));

    const healthCheckService = {
      check: vi.fn(async (indicators: Array<() => Promise<unknown>>) =>
        Promise.all(indicators.map((fn) => fn())),
      ),
    } as unknown as HealthCheckService;

    const healthIndicatorService = {
      check: vi.fn(() => ({ attempt })),
    } as unknown as HealthIndicatorService;

    const controller = new HealthController(
      healthCheckService,
      healthIndicatorService,
      { pingCheck } as unknown as PrismaHealthIndicator,
      {} as PrismaService,
      { ping } as unknown as Redis,
    );

    await expect(controller.readiness()).rejects.toThrow(
      'Unexpected Redis PING response: NOPE',
    );
  });
});
