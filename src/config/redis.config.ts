import type { ConfigService } from '@nestjs/config';
import type { RedisOptions } from 'ioredis';
import type { EnvConfig } from './env.schema.js';

/**
 * Builds ioredis / BullMQ connection options from validated environment config.
 *
 * When REDIS_URL is set (e.g. "redis://127.0.0.1:6379/1"), it takes precedence
 * so host, port, credentials, TLS ("rediss://"), and database index are parsed
 * consistently across CacheModule, QueueModule, and Worker processes.
 */
export function buildRedisConnectionOptions(
  config: ConfigService<EnvConfig, true>,
): RedisOptions {
  const redisUrl = config.get('REDIS_URL');
  const configuredDb = config.get('REDIS_DB');
  const tlsEnabled = config.get('REDIS_TLS_ENABLED');

  if (redisUrl) {
    const parsed = new URL(redisUrl);
    const pathDb = parsed.pathname.replace(/^\//, '').trim();
    const db =
      pathDb !== '' && /^\d+$/.test(pathDb) ? Number(pathDb) : configuredDb;

    return {
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : 6379,
      username: parsed.username
        ? decodeURIComponent(parsed.username)
        : undefined,
      password: parsed.password
        ? decodeURIComponent(parsed.password)
        : config.get('REDIS_PASSWORD') || undefined,
      db,
      tls: parsed.protocol === 'rediss:' || tlsEnabled ? {} : undefined,
      maxRetriesPerRequest: null,
    };
  }

  return {
    host: config.get('REDIS_HOST'),
    port: config.get('REDIS_PORT'),
    password: config.get('REDIS_PASSWORD') || undefined,
    db: configuredDb,
    tls: tlsEnabled ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}
