/**
 * Shared Redis connection helper for standalone deployment & health scripts.
 * Supports REDIS_URL (including database path such as /1 and rediss:// TLS)
 * with fallback to REDIS_HOST, REDIS_PORT, REDIS_PASSWORD, REDIS_DB, and REDIS_TLS_ENABLED.
 */
export function getRedisConnection() {
  const redisUrl = process.env.REDIS_URL?.trim();
  const configuredDb = Number(process.env.REDIS_DB || 0);
  const tlsEnabled = process.env.REDIS_TLS_ENABLED === 'true';

  if (redisUrl) {
    const parsed = new URL(redisUrl);
    const pathDb = parsed.pathname.replace(/^\//, '').trim();
    return {
      host: parsed.hostname,
      port: Number(parsed.port || 6379),
      username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      password: parsed.password
        ? decodeURIComponent(parsed.password)
        : process.env.REDIS_PASSWORD || undefined,
      db: pathDb !== '' && /^\d+$/.test(pathDb) ? Number(pathDb) : configuredDb,
      tls: parsed.protocol === 'rediss:' || tlsEnabled ? {} : undefined,
    };
  }

  return {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    db: configuredDb,
    tls: tlsEnabled ? {} : undefined,
  };
}
