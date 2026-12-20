import { z } from 'zod';
import { calendarDateSchema } from '../../../../common/validation/date.js';
import { PropertyType, PaymentMode } from '@prisma/client';

export const moneyCategories = [
  'Rent',
  'Deposit',
  'Electricity',
  'Water',
  'Internet',
  'Food',
  'Housekeeping',
  'Laundry',
  'Maintenance',
  'Repair',
  'Late Fine',
  'Damage Fine',
  'Key Charges',
  'Parking',
  'Common Areas',
  'KYC',
  'Agreement',
  'Move-out Charges',
] as const;
export const moneyDate = calendarDateSchema;
const paise = z.number().int().positive().max(2147483647);
export const packageSchema = z
  .object({
    propertyType: z.nativeEnum(PropertyType),
    name: z.string().trim().min(2).max(100),
    category: z.enum(moneyCategories),
    billing: z.enum(['FIXED', 'VARIABLE']),
    amount: z.number().int().min(0).max(2147483647),
    description: z.string().trim().max(1000).default(''),
    isActive: z.boolean().default(true),
    version: z.number().int().positive().optional(),
  })
  .refine(
    (d) => d.billing !== 'FIXED' || d.amount > 0,
    'Fixed packages require a positive amount',
  );
export const dueTypeFilterValues = [
  'RENT',
  'SECURITY_DEPOSIT',
  'ELECTRICITY',
  'ELECTRICITY_METER',
  'JOINING_FEE',
  'POLICE_VERIFICATION',
  'MESS',
  'LATE_FEE',
  'WIFI',
  'MAINTENANCE',
  'WATER',
  'OTHER',
] as const;

const dueTypeFilterSet = new Set<string>(dueTypeFilterValues);

export const moneyQuerySchema = z.object({
  propertyId: z.string().uuid().optional(),
  search: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z
    .enum(['DATE_ASC', 'DATE_DESC', 'ROOM', 'AMOUNT_DESC', 'AMOUNT_ASC'])
    .default('DATE_ASC'),
  date: z
    .enum([
      'ALL',
      'TODAY',
      'YESTERDAY',
      '7_DAYS',
      'THIS_MONTH',
      '30_DAYS',
      'PREVIOUS_MONTH',
      '3_MONTHS',
      '6_MONTHS',
      '12_MONTHS',
      'PREVIOUS_YEAR',
      'CUSTOM',
    ])
    .default('ALL'),
  defaulter: z.enum(['ALL', 'RENT', 'OTHER']).default('ALL'),
  tenantType: z.enum(['ALL', 'ACTIVE', 'BOOKING']).optional(),
  addedBy: z.string().uuid().optional(),
  type: z.enum(dueTypeFilterValues).optional(),
  types: z
    .string()
    .trim()
    .max(500)
    .optional()
    .refine(
      (value) =>
        !value ||
        value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
          .every((item) => dueTypeFilterSet.has(item)),
      'Invalid due type filter',
    ),
  active: z.enum(['ALL', 'ACTIVE', 'DISABLED']).default('ACTIVE'),
  startDate: moneyDate.optional(),
  endDate: moneyDate.optional(),
  mode: z.nativeEnum(PaymentMode).optional(),
}).refine(
  (d) => !d.startDate || !d.endDate || d.startDate <= d.endDate,
  'End date must be on or after start date',
);
export const offerSchema = z
  .object({
    amount: paise,
    validTill: moneyDate,
    minimumPayment: z.enum(['FULL', 'CUSTOM']),
    minimumAmount: paise.optional(),
    description: z.string().trim().min(1).max(1000),
  })
  .refine(
    (d) => d.minimumPayment !== 'CUSTOM' || d.minimumAmount !== undefined,
    'Enter a minimum payment',
  );
export const moneyPaymentSchema = z
  .object({
    residentId: z.string().uuid(),
    amount: paise,
    mode: z
      .nativeEnum(PaymentMode)
      .refine(
        (m) => m !== 'RAZORPAY' && m !== 'CASHFREE',
        'Use the online payment flow for gateway payments',
      ),
    collectionDate: moneyDate,
    notes: z.string().trim().max(1000).optional(),
    proofUrl: z.string().url().max(2048).optional(),
    idempotencyKey: z.string().uuid(),
    allocations: z
      .array(z.object({ billingRecordId: z.string().uuid(), amount: paise }))
      .min(1)
      .max(100),
  })
  .superRefine((d, ctx) => {
    if (d.allocations.reduce((s, a) => s + a.amount, 0) !== d.amount)
      ctx.addIssue({
        code: 'custom',
        message: 'Payment breakup must equal amount received',
      });
    if (
      new Set(d.allocations.map((a) => a.billingRecordId)).size !==
      d.allocations.length
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Duplicate bill in payment breakup',
      });
  });
export const remarkSchema = z.object({
  description: z.string().trim().min(1).max(2000),
});
export const partySchema = z.object({
  name: z.string().trim().min(1).max(100),
});
export const bankLinkSchema = z.object({
  propertyId: z.string().uuid().nullable(),
  version: z.number().int().positive().optional(),
});
export type MoneyQuery = z.infer<typeof moneyQuerySchema>;
export type MoneyPayment = z.infer<typeof moneyPaymentSchema>;
export type PackageInput = z.infer<typeof packageSchema>;
export type OfferInput = z.infer<typeof offerSchema>;
