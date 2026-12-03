export function buildRedisConnectionOptions(config) {
    const redisUrl = config.get('REDIS_URL');
    const configuredDb = config.get('REDIS_DB');
    const tlsEnabled = config.get('REDIS_TLS_ENABLED');
    if (redisUrl) {
        const parsed = new URL(redisUrl);
        const pathDb = parsed.pathname.replace(/^\//, '').trim();
        const db = pathDb !== '' && /^\d+$/.test(pathDb) ? Number(pathDb) : configuredDb;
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
//# sourceMappingURL=redis.config.js.map