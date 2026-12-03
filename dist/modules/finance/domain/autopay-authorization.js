export const autopayInviteLifetimeMs = 2 * 86_400_000;
export function autopayAuthorizationExpiresAt(createdAt) {
    return new Date(createdAt.getTime() + autopayInviteLifetimeMs);
}
export function shareableAutopayLink(mandate) {
    if (mandate.cancellationRequestedAt || mandate.collectionMode !== 'AUTOPAY')
        return null;
    if (mandate.cashfreeSubscriptionId) {
        return mandate.status === 'CREATED' &&
            mandate.gatewayStatusAt &&
            autopayAuthorizationExpiresAt(mandate.createdAt).getTime() > Date.now()
            ? mandate.shortUrl
            : null;
    }
    return ['CREATED', 'PENDING'].includes(mandate.status)
        ? mandate.shortUrl
        : null;
}
//# sourceMappingURL=autopay-authorization.js.map