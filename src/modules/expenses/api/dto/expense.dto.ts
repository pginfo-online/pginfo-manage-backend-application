import { z } from 'zod';
import { calendarDateSchema } from '../../../../common/validation/date.js';
import { datePresetValues } from '../../../../common/time/property-date.js';
import { PaymentMode } from '@prisma/client';

export const createExpenseSchema = z.object({
  propertyId: z.string().uuid(),
  categoryId: z.string().uuid(),
  amount: z.coerce
    .number()
    .int()
    .positive('Expense amount must be positive paise')
    .max(2147483647),
  expenseDate: calendarDateSchema
    .default(() => new Date().toISOString().slice(0, 10))
    .transform((d) => new Date(d)),
  paymentMode: z.nativeEnum(PaymentMode),
  paidBy: z.string().trim().optional(),
  paidTo: z.string().trim().optional(),
  description: z.string().min(1, 'Description is required').trim(),
  receiptUrl: z.string().url().optional(),
  notes: z.string().optional(),
});

export type CreateExpenseDto = z.infer<typeof createExpenseSchema>;

export const updateExpenseSchema = createExpenseSchema.partial();
export type UpdateExpenseDto = z.infer<typeof updateExpenseSchema>;

export const createExpenseCategorySchema = z.object({
  name: z.string().min(2, 'Category name is required').trim(),
});

export type CreateExpenseCategoryDto = z.infer<
  typeof createExpenseCategorySchema
>;

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const queryExpensesSchema = z.object({
  propertyId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  categoryIds: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .refine(
      (val) =>
        !val ||
        val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .every((s) => uuidRegex.test(s)),
      'Invalid category IDs',
    ),
  paymentMode: z.nativeEnum(PaymentMode).optional(),
  paidBy: z.string().trim().max(100).optional(),
  paidTo: z.string().trim().max(100).optional(),
  datePreset: z.enum(datePresetValues).optional(),
  search: z.string().trim().max(100).optional(),
  startDate: calendarDateSchema
    .optional()
    .transform((d) => (d ? new Date(d) : undefined)),
  endDate: calendarDateSchema
    .optional()
    .transform((d) => (d ? new Date(d) : undefined)),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type QueryExpensesDto = z.infer<typeof queryExpensesSchema>;
