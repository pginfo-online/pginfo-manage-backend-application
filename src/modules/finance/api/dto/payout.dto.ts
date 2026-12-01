import { z } from 'zod';
import { PayoutAccountStatus, KycStatus } from '@prisma/client';

export const onboardOwnerSchema = z.object({
  ownerName: z
    .string()
    .trim()
    .min(2, 'Owner name must be at least 2 characters')
    .max(100),
  email: z.string().trim().email('Invalid email address'),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91|91)?[6-9]\d{9}$/, 'Invalid Indian mobile number format'),
  businessName: z
    .string()
    .trim()
    .min(2, 'Business name must be at least 2 characters')
    .max(120),
  businessType: z
    .enum([
      'individual',
      'proprietorship',
      'partnership',
      'llp',
      'private_limited',
    ])
    .default('individual'),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{9,18}$/, 'Account number must be 9 to 18 digits'),
  ifscCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC code (e.g. HDFC0001234)'),
  propertyId: z.string().uuid().optional(),
});

export type OnboardOwnerDto = z.infer<typeof onboardOwnerSchema>;

export const queryPayoutAccountsSchema = z.object({
  search: z.string().trim().max(100).optional(),
  propertyId: z.string().uuid().optional(),
  status: z.nativeEnum(PayoutAccountStatus).optional(),
  kycStatus: z.nativeEnum(KycStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type QueryPayoutAccountsDto = z.infer<typeof queryPayoutAccountsSchema>;

export const cashfreeVendorSchema = z
  .object({
    pan: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'Enter a valid PAN'),
    account_type: z.enum(['INDIVIDUAL', 'BUSINESS']),
    business_type: z
      .string({ required_error: 'Select a Cashfree line of business' })
      .trim()
      .min(2, 'Select a Cashfree line of business')
      .max(100),
    gst: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]{3}$/, 'Enter a valid GSTIN')
      .optional(),
  })
  .refine(({ pan, gst }) => !gst || gst.slice(2, 12) === pan, {
    path: ['gst'],
    message: 'The GSTIN must be registered to the PAN entered above',
  });
export type CashfreeVendorDto = z.infer<typeof cashfreeVendorSchema>;
