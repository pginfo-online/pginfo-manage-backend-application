import { z } from 'zod';
import { SharingType, RoomStatus, BedStatus } from '@prisma/client';

const nullableInt = (min: number) =>
  z.preprocess(
    (v) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      return typeof v === 'string' ? Number(v) : v;
    },
    z.number().int().min(min).nullable().optional(),
  );

export const ROOM_VACANCY_TYPES = [
  'VACANT_ROOMS',
  'OCCUPIED_ROOMS',
  'SEMI_VACANT_ROOMS',
  'VACANT_BEDS',
  'OCCUPIED_BEDS',
] as const;

export const ROOM_STATUS_FILTERS = [
  'UNPAID_DUES',
  'UNDER_EVICTION',
  'NEW_BOOKINGS',
  'DISABLED_FOR_RENT',
] as const;

const typeTags = z.array(z.enum([
  'Short-Term', 'Long-Term', 'Corner Room', 'Large Room', 'Ventilation',
  'Furnished', 'Unfurnished', 'Semi Furnished', 'Premium Room', 'Private',
  'Double Sharing', 'Hall', 'Attached', 'Non-Attached',
])).max(14);

export const createRoomSchema = z.object({
  roomNumber: z.string().min(1, 'Room number is required').trim(),
  floor: z.string().trim().default('0'),
  sharingType: z.nativeEnum(SharingType),
  rentAmount: z.coerce
    .number()
    .int()
    .positive('Rent amount must be positive paise'),
  amenities: z.array(z.string()).default([]),
  typeTags: typeTags.optional(),
  description: z.string().optional(),
  unitType: z.string().trim().default('Room'),
  gender: z.string().trim().default('UNISEX'),
  remarks: z.string().trim().optional(),
  lockInPeriod: z.string().trim().default('No Lock-in'),
  dailyStayMinPaise: nullableInt(0),
  dailyStayMaxPaise: nullableInt(0),
  areaSqft: nullableInt(1),
  isDisabledForRent: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  images: z.array(z.string()).default([]),
  isVerified: z.boolean().default(true),
  availableFrom: z
    .string()
    .datetime()
    .optional()
    .transform((v) => (v ? new Date(v) : undefined)),
  /**
   * If provided, automatically generates beds for this room.
   * e.g. ["A", "B"] or 2
   */
  initialBedCount: z.coerce.number().int().min(1).max(20).optional(),
  bedNames: z.array(z.string()).optional(),
  bedRents: z.record(z.string(), z.number()).optional(),
});

export type CreateRoomDto = z.infer<typeof createRoomSchema>;

export const updateRoomSchema = z.object({
  roomNumber: z.string().min(1).trim().optional(),
  floor: z.string().trim().optional(),
  sharingType: z.nativeEnum(SharingType).optional(),
  rentAmount: z.coerce.number().int().positive().optional(),
  status: z.nativeEnum(RoomStatus).optional(),
  amenities: z.array(z.string()).optional(),
  typeTags: typeTags.optional(),
  description: z.string().nullable().optional(),
  unitType: z.string().trim().optional(),
  gender: z.string().trim().optional(),
  remarks: z.string().trim().nullable().optional(),
  lockInPeriod: z.string().trim().optional(),
  dailyStayMinPaise: nullableInt(0),
  dailyStayMaxPaise: nullableInt(0),
  areaSqft: nullableInt(1),
  isDisabledForRent: z.boolean().optional(),
  isPublished: z.boolean().optional(),
  images: z.array(z.string()).optional(),
  isVerified: z.boolean().optional(),
  availableFrom: z
    .string()
    .datetime()
    .optional()
    .transform((v) => (v ? new Date(v) : undefined)),
});

export type UpdateRoomDto = z.infer<typeof updateRoomSchema>;

export const createBedSchema = z.object({
  bedNumber: z.string().min(1, 'Bed number is required').trim(),
  rentAmount: z.coerce.number().int().positive().optional(),
  isDisabledForRent: z.boolean().default(false),
  remarks: z.string().trim().optional(),
});

export type CreateBedDto = z.infer<typeof createBedSchema>;

export const updateBedSchema = z.object({
  bedNumber: z.string().min(1).trim().optional(),
  status: z.nativeEnum(BedStatus).optional(),
  rentAmount: z.coerce.number().int().positive().nullable().optional(),
  isDisabledForRent: z.boolean().optional(),
  remarks: z.string().trim().nullable().optional(),
});

export type UpdateBedDto = z.infer<typeof updateBedSchema>;

export const queryRoomsSchema = z.object({
  typeTags: z.string().transform(v => v.split(',')).pipe(typeTags).optional(),
  unitTypes: z.string().transform(v => v.split(',')).pipe(z.array(z.string().trim().min(1).max(50)).max(20)).optional(),
  inventory: z.literal('true').optional(),
  renting: z.enum(['ACTIVE', 'DISABLED', 'UNPUBLISHED']).optional(),
  occupancy: z.enum(['EMPTY', 'PARTIAL', 'FULL', 'OCCUPIED']).optional(),
  verified: z.literal('false').optional(),
  order: z.enum(['roomNumber', 'status', 'rentAmount']).optional(),
  direction: z.enum(['asc', 'desc']).optional(),
  search: z.string().trim().max(100).optional(),
  status: z.nativeEnum(RoomStatus).optional(),
  sharingType: z.nativeEnum(SharingType).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'UNISEX']).optional(),
  floor: z.string().trim().max(30).optional(),
  unitType: z.string().trim().max(30).optional(),
  published: z.enum(['true', 'false']).optional(),
  statuses: z.string().transform((value) => value.split(','))
    .pipe(z.array(z.nativeEnum(RoomStatus)).min(1).max(10)).optional(),
  sharingTypes: z.string().transform((value) => value.split(','))
    .pipe(z.array(z.nativeEnum(SharingType)).min(1).max(12)).optional(),
  genders: z.string().transform((value) => value.split(','))
    .pipe(z.array(z.enum(['MALE', 'FEMALE', 'UNISEX'])).min(1).max(3)).optional(),
  propertyIds: z.string().transform((value) => value.split(',').map((v) => v.trim()).filter(Boolean))
    .pipe(z.array(z.string().uuid()).min(1).max(50)).optional(),
  vacancyTypes: z.string().transform((value) => value.split(',').map((v) => v.trim()).filter(Boolean))
    .pipe(z.array(z.enum(ROOM_VACANCY_TYPES)).min(1).max(10)).optional(),
  roomStatuses: z.string().transform((value) => value.split(',').map((v) => v.trim()).filter(Boolean))
    .pipe(z.array(z.enum(ROOM_STATUS_FILTERS)).min(1).max(10)).optional(),
  vacancy: z.enum(['VACANT', 'FULL', 'NO_ASSIGNABLE_BEDS']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type QueryRoomsDto = z.infer<typeof queryRoomsSchema>;
