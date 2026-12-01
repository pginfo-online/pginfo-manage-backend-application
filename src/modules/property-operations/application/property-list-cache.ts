import { randomUUID } from 'node:crypto';
import type { Redis } from 'ioredis';

export function propertyListRevisionKey(orgId: string) {
  return `org:property-list-revision:${orgId}`;
}

export async function invalidatePropertyLists(redis: Redis, orgId: string) {
  // Outlive every cached page (60 seconds), including in-flight readers.
  await redis.set(propertyListRevisionKey(orgId), randomUUID(), 'EX', 3600);
}
