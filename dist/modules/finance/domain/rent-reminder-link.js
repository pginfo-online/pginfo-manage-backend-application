import { createHmac, timingSafeEqual } from 'node:crypto';
const uuid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
export const rentReminderTokenPattern = new RegExp('^(' +
    uuid +
    ')\\.(' +
    uuid +
    ')\\.(' +
    uuid +
    ')\\.([0-9]{10})\\.([A-Za-z0-9_-]{43})$');
const lifetime = 7 * 24 * 60 * 60;
function signature(value, key) {
    return createHmac('sha256', key)
        .update('pginfo:rent-reminder:' + value)
        .digest('base64url');
}
export function rentReminderToken(org, resident, property, key) {
    const expires = Math.floor(Date.now() / 1000) + lifetime;
    const value = [org, resident, property, expires].join('.');
    return value + '.' + signature(value, key);
}
export function readRentReminderToken(token, key) {
    const match = rentReminderTokenPattern.exec(token);
    if (!match)
        return;
    const [, organizationId, residentId, propertyId, expires, signed] = match;
    if (Number(expires) <= Math.floor(Date.now() / 1000))
        return;
    const expected = signature(token.slice(0, -(signed.length + 1)), key);
    if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signed)))
        return;
    return {
        organizationId: organizationId,
        residentId: residentId,
        propertyId: propertyId,
    };
}
export function rentReminderPrefix(webhook) {
    const url = URL.parse(webhook);
    if (!url ||
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        !url.pathname.endsWith('/webhooks/cashfree'))
        return;
    url.pathname = url.pathname.replace(/\/webhooks\/cashfree$/, '/rent/reminder');
    url.search = '';
    url.hash = 'invite=';
    return url.href;
}
//# sourceMappingURL=rent-reminder-link.js.map