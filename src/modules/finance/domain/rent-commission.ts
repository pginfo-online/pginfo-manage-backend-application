import { UnprocessableEntityException } from '@nestjs/common';
import type { RentCommissionType } from '@prisma/client';
import { z } from 'zod';

export const rentCommissionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('PERCENTAGE'),
    value: z.number().int().min(0).max(9999),
  }),
  z.object({
    type: z.literal('FIXED'),
    value: z.number().int().min(0).max(2147483647),
  }),
  z.object({ type: z.literal('EXEMPT'), value: z.literal(0) }),
]);
export type RentCommissionPolicy = { type: RentCommissionType; value: number };

export function calculateRentSplit(
  amount: number,
  policy: RentCommissionPolicy,
) {
  if (!Number.isSafeInteger(amount) || amount < 100 || amount > 2147483647)
    throw new UnprocessableEntityException(
      'Cashfree rent amount must be at least ₹1 and within the supported range',
    );
  const commissionAmount =
    policy.type === 'PERCENTAGE'
      ? Math.floor((amount * policy.value + 5000) / 10000)
      : policy.type === 'FIXED'
        ? policy.value
        : 0;
  const ownerAmount = amount - commissionAmount;
  if (ownerAmount <= 0)
    throw new UnprocessableEntityException(
      'The configured commission must leave a positive owner share',
    );
  return { commissionAmount, ownerAmount };
}
