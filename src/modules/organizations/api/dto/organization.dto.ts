import { z } from 'zod';
import { indianMobileSchema } from '../../../identity/api/dto/auth.dto.js';

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Organization name must be at least 2 characters')
    .max(100),
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(
      /^[a-z0-9-]+$/,
      'Slug must contain only lowercase alphanumeric characters and hyphens',
    )
    .optional(),
});

export type CreateOrganizationDto = z.infer<typeof createOrganizationSchema>;

const memberRole = z
  .enum(['ADMIN', 'MANAGER', 'STAFF', 'VIEWER'])
  .default('VIEWER');

export const addMemberSchema = z.union([
  z.object({ mobile: indianMobileSchema, role: memberRole }).strict(),
  z
    .object({
      email: z.string().trim().email('Invalid email address').toLowerCase(),
      role: memberRole,
    })
    .strict(),
]);

export type AddMemberDto = z.infer<typeof addMemberSchema>;

export const updateMemberRoleSchema = z.object({
  role: z.enum(['ADMIN', 'MANAGER', 'STAFF', 'VIEWER']),
});

export type UpdateMemberRoleDto = z.infer<typeof updateMemberRoleSchema>;
