import type { Redis } from 'ioredis';
export declare class ListingsCacheService {
    private readonly redis;
    private readonly logger;
    constructor(redis: Redis);
    getJson<T>(key: string): Promise<T | null>;
    setJson(key: string, value: unknown, ttlSeconds: number): Promise<void>;
    delByPrefix(prefix: string): Promise<void>;
}
