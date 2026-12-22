import { z } from 'zod';

export const activityQuerySchema = z.object({
  entityType: z.enum(['Resident', 'Room', 'Property', 'Payment', 'Expense']),
  entityId: z.string().uuid(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ActivityQueryDto = z.infer<typeof activityQuerySchema>;

export const notificationsQuerySchema = z.object({
  propertyId: z.string().uuid().optional(),
  entityType: z
    .enum(['ALL', 'Resident', 'Room', 'Property', 'Payment', 'Expense', 'Booking', 'Lead'])
    .default('ALL'),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type NotificationsQueryDto = z.infer<typeof notificationsQuerySchema>;
