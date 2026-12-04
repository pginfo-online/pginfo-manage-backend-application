import { describe, it, expect } from 'vitest';
import type { ConfigService } from '@nestjs/config';
import {
  buildRedisConnectionOptions,
  envSchema,
  type EnvConfig,
} from '../../src/config/index.js';

const baseEnv = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/pginfo',
  JWT_SECRET: 'a-very-strong-production-access-secret-123456',
  JWT_REFRESH_SECRET: 'a-different-strong-production-refresh-secret-789',
};

function makeConfigService(parsed: EnvConfig): ConfigService<EnvConfig, true> {
  return {
    get: <K extends keyof EnvConfig>(key: K) => parsed[key],
  } as unknown as ConfigService<EnvConfig, true>;
}

describe('Redis & production environment configuration', () => {
  it('parses REDIS_URL with DB index (/1) into ioredis/BullMQ options', () => {
    const parsed = envSchema.parse({
      ...baseEnv,
      REDIS_URL: 'redis://127.0.0.1:6379/1',
    });

    const options = buildRedisConnectionOptions(makeConfigService(parsed));
    expect(options).toMatchObject({
      host: '127.0.0.1',
      port: 6379,
      db: 1,
      maxRetriesPerRequest: null,
    });
    expect(options.tls).toBeUndefined();
  });

  it('parses rediss:// URL with credentials and TLS enabled', () => {
    const parsed = envSchema.parse({
      ...baseEnv,
      REDIS_URL: 'rediss://default:s3cr%40t@redis.internal:6380/3',
    });

    const options = buildRedisConnectionOptions(makeConfigService(parsed));
    expect(options).toMatchObject({
      host: 'redis.internal',
      port: 6380,
      username: 'default',
      password: 's3cr@t',
      db: 3,
      tls: {},
      maxRetriesPerRequest: null,
    });
  });

  it('falls back to REDIS_HOST, REDIS_PORT, REDIS_PASSWORD, and REDIS_DB when REDIS_URL is empty', () => {
    const parsed = envSchema.parse({
      ...baseEnv,
      REDIS_URL: '',
      REDIS_HOST: '10.0.0.5',
      REDIS_PORT: '6381',
      REDIS_PASSWORD: 'secret',
      REDIS_DB: '2',
      REDIS_TLS_ENABLED: 'true',
    });

    const options = buildRedisConnectionOptions(makeConfigService(parsed));
    expect(options).toMatchObject({
      host: '10.0.0.5',
      port: 6381,
      password: 'secret',
      db: 2,
      tls: {},
      maxRetriesPerRequest: null,
    });
  });

  it('includes the production API and frontend domains in default CORS origins', () => {
    const parsed = envSchema.parse(baseEnv);
    expect(parsed.CORS_ORIGINS).toContain('https://api.payindia.studio');
    expect(parsed.CORS_ORIGINS).toContain('https://www.pginfo.pro');
  });

  it('rejects placeholder or identical JWT secrets in production', () => {
    expect(() =>
      envSchema.parse({
        ...baseEnv,
        JWT_SECRET: 'change-me-to-a-random-64-char-secret',
      }),
    ).toThrow();

    expect(() =>
      envSchema.parse({
        ...baseEnv,
        JWT_REFRESH_SECRET: baseEnv.JWT_SECRET,
      }),
    ).toThrow();
  });
});
