import { randomUUID } from 'node:crypto';
export function propertyListRevisionKey(orgId) {
    return `org:property-list-revision:${orgId}`;
}
export async function invalidatePropertyLists(redis, orgId) {
    await redis.set(propertyListRevisionKey(orgId), randomUUID(), 'EX', 3600);
}
//# sourceMappingURL=property-list-cache.js.map