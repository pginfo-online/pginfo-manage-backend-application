import {
  SupportDemoStatus,
  SupportPriority,
  SupportResourceKind,
  SupportTicketStatus,
} from '@prisma/client';
import { z } from 'zod';

const queryText = z.string().trim().max(120).optional();
const positivePage = z.coerce.number().int().min(1);
export const paginationSchema = z.object({
  page: positivePage.max(10000).default(1),
  limit: positivePage.max(100).default(20),
});

export const ticketQuerySchema = paginationSchema.extend({
  search: queryText,
  priority: z.nativeEnum(SupportPriority).optional(),
  status: z.nativeEnum(SupportTicketStatus).optional(),
  group: z.enum(['ACTIVE', 'RESOLVED']).optional(),
  assigneeId: z.union([z.string().uuid(), z.literal('unassigned')]).optional(),
});
export const demoQuerySchema = paginationSchema.extend({
  search: queryText,
  status: z.nativeEnum(SupportDemoStatus).optional(),
});
export const resourceQuerySchema = paginationSchema.extend({
  kind: z.nativeEnum(SupportResourceKind),
  search: queryText,
});

const key = z.string().uuid();
const formBoolean = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => value === true || value === 'true');

export const createTicketSchema = z
  .object({
    requestKey: key,
    description: z.string().trim().min(10).max(4000),
    urgent: formBoolean.default(false),
  })
  .strict();

const version = z.number().int().positive();
export const updateTicketSchema = z
  .object({
    version,
    status: z.nativeEnum(SupportTicketStatus).optional(),
    priority: z.nativeEnum(SupportPriority).optional(),
    assigneeId: z.string().uuid().nullable().optional(),
    resolution: z.string().trim().min(3).max(2000).nullable().optional(),
    message: z.string().trim().min(1).max(1000).optional(),
  })
  .strict();

export const createDemoSchema = z
  .object({
    requestKey: key,
    fullName: z.string().trim().min(2).max(120),
    contact: z
      .string()
      .trim()
      .max(24)
      .transform((value) => value.replace(/[ ()-]/g, ''))
      .pipe(
        z.string().regex(/^\+?[0-9]{10,15}$/, 'Enter a valid contact number'),
      ),
    capacity: z.number().int().min(1).max(100000),
    scheduledAt: z
      .string()
      .datetime({ offset: true })
      .refine(
        (value) => Number.isFinite(Date.parse(value)),
        'Enter a valid demo date and time',
      ),
  })
  .strict();

export const updateDemoSchema = z
  .object({
    version,
    status: z.nativeEnum(SupportDemoStatus),
    message: z.string().trim().min(1).max(1000).nullable().optional(),
  })
  .strict();

const httpsUrl = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  }, 'Enter an HTTPS URL');

const resourceFields = {
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(1).max(4000).optional(),
  videoUrl: httpsUrl.optional(),
  published: formBoolean.default(false),
  sortOrder: z.coerce.number().int().min(0).max(100000).default(0),
};

export const createResourceSchema = z
  .object({
    ...resourceFields,
    kind: z.nativeEnum(SupportResourceKind),
  })
  .strict();

export const updateResourceSchema = z
  .object({
    ...resourceFields,
    version: z.coerce.number().int().positive(),
  })
  .strict();

export type Pagination = z.infer<typeof paginationSchema>;
export type TicketQuery = z.infer<typeof ticketQuerySchema>;
export type DemoQuery = z.infer<typeof demoQuerySchema>;
export type ResourceQuery = z.infer<typeof resourceQuerySchema>;
export type CreateTicket = z.infer<typeof createTicketSchema>;
export type UpdateTicket = z.infer<typeof updateTicketSchema>;
export type CreateDemo = z.infer<typeof createDemoSchema>;
export type UpdateDemo = z.infer<typeof updateDemoSchema>;
export type ResourceFields = z.infer<typeof createResourceSchema>;
export type UpdateResource = z.infer<typeof updateResourceSchema>;

export const resourceVersionSchema = updateResourceSchema.pick({
  version: true,
});
