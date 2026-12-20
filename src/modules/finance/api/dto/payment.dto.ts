import { z } from 'zod';
import { calendarDateSchema } from '../../../../common/validation/date.js';
import { datePresetValues } from '../../../../common/time/property-date.js';
import { BillingType, PaymentMode, PaymentStatus } from '@prisma/client';
import { moneyDate } from './money.dto.js';

export { datePresetValues };

export const recordPaymentSchema = z.object({
  residentId: z.string().uuid(),
  billingRecordId: z.string().uuid().optional(),
  amount: z.coerce
    .number()
    .int()
    .positive('Payment amount must be positive paise')
    .max(2147483647),
  mode: z
    .nativeEnum(PaymentMode)
    .refine(
      (m) => m !== 'RAZORPAY' && m !== 'CASHFREE',
      'Use the verified gateway flow for online payments',
    ),
  collectionDate: calendarDateSchema
    .default(() => new Date().toISOString().slice(0, 10))
    .transform((d) => new Date(d)),
  reference: z.string().trim().optional(),
  notes: z.string().optional(),
  proofUrl: z.string().url().optional(),
  idempotencyKey: z.string().optional(),
});

export type RecordPaymentDto = z.infer<typeof recordPaymentSchema>;

export const updatePaymentSchema = z.object({
  mode: z
    .nativeEnum(PaymentMode)
    .refine(
      (m) => m !== 'RAZORPAY' && m !== 'CASHFREE',
      'Online gateway mode cannot be changed manually',
    )
    .optional(),
  collectionDate: calendarDateSchema
    .transform((d) => new Date(d))
    .optional(),
  reference: z.string().trim().max(200).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type UpdatePaymentDto = z.infer<typeof updatePaymentSchema>;

export const refundPaymentSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export type RefundPaymentDto = z.infer<typeof refundPaymentSchema>;

const paymentModeSet = new Set<string>(Object.values(PaymentMode));
const billingTypeSet = new Set<string>(Object.values(BillingType));

export const queryPaymentsSchema = z
  .object({
    startDate: moneyDate.optional(),
    endDate: moneyDate.optional(),
    datePreset: z.enum(datePresetValues).optional(),
    dueDatePreset: z.enum(datePresetValues).optional(),
    dueStartDate: moneyDate.optional(),
    dueEndDate: moneyDate.optional(),
    residentId: z.string().uuid().optional(),
    propertyId: z.string().uuid().optional(),
    status: z.nativeEnum(PaymentStatus).optional(),
    mode: z.nativeEnum(PaymentMode).optional(),
    modes: z
      .string()
      .trim()
      .max(200)
      .optional()
      .refine(
        (val) =>
          !val ||
          val
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .every((s) => paymentModeSet.has(s)),
        'Invalid payment mode filter',
      ),
    collectionType: z.nativeEnum(BillingType).optional(),
    collectionTypes: z
      .string()
      .trim()
      .max(300)
      .optional()
      .refine(
        (val) =>
          !val ||
          val
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .every((s) => billingTypeSet.has(s)),
        'Invalid collection type filter',
      ),
    tenantType: z.enum(['ALL', 'ACTIVE', 'BOOKING']).optional(),
    collectedBy: z.string().uuid().optional(),
    sortBy: z
      .enum([
        'collectionDate',
        'amount',
        'tenant',
        'DATE_DESC',
        'DATE_ASC',
        'ROOM',
        'AMOUNT_DESC',
        'AMOUNT_ASC',
        'DUE_DESC',
        'DUE_ASC',
      ])
      .optional(),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    ({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate,
    {
      path: ['endDate'],
      message: 'End date must be on or after the start date',
    },
  )
  .refine(
    ({ dueStartDate, dueEndDate }) =>
      !dueStartDate || !dueEndDate || dueStartDate <= dueEndDate,
    {
      path: ['dueEndDate'],
      message: 'Due end date must be on or after the due start date',
    },
  );

export type QueryPaymentsDto = z.infer<typeof queryPaymentsSchema>;
