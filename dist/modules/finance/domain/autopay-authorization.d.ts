import type { TenantMandate } from '@prisma/client';
export declare const autopayInviteLifetimeMs: number;
export declare function autopayAuthorizationExpiresAt(createdAt: Date): Date;
export declare function shareableAutopayLink(mandate: Pick<TenantMandate, 'cancellationRequestedAt' | 'collectionMode' | 'status' | 'shortUrl' | 'createdAt' | 'cashfreeSubscriptionId' | 'gatewayStatusAt'>): string | null;
