import type { Redis } from 'ioredis';
export declare function propertyListRevisionKey(orgId: string): string;
export declare function invalidatePropertyLists(redis: Redis, orgId: string): Promise<void>;
