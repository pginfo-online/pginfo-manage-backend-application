import { z } from 'zod';
import {
  GENDERS,
  LISTING_CATEGORIES,
  SHARE_TYPES,
} from '../domain/listings.constants.js';

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const label = z.string().trim().min(1).max(120);
const money = z.number().nonnegative().max(1e12);
const phone = z
  .string()
  .regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number');
const image = z.object({
  url: z.string().url().startsWith('https://').max(2048),
  publicId: z.string().max(500).optional(),
  caption: z.string().max(150).optional(),
});
const room = z
  .object({
    _id: id.optional(),
    shareType: z.enum(SHARE_TYPES),
    rent: money.positive(),
    depositAmount: money.optional(),
    totalBeds: z.number().int().min(1).max(500),
    availableBeds: z.number().int().min(0),
    acIncluded: z.boolean().optional(),
    bathroomType: z.enum(['attached', 'shared', 'common-floor']).optional(),
  })
  .refine(
    (r) => r.availableBeds <= r.totalBeds,
    'Available beds exceed total beds',
  );
const pg = z
  .object({
    propertySubtype: label,
    gender: z.enum(GENDERS),
    food: z.enum(['veg', 'nonveg', 'both', 'none']),
    foodIncluded: z.boolean(),
    isAvailable: z.boolean(),
    noticePeriod: z.number().int().nonnegative(),
    minStay: z.number().int().nonnegative(),
    roomConfigs: z.array(room).min(1).max(30),
  })
  .partial();
const space = z.object({
  carpetAreaSqFt: z.number().min(10).max(1e8),
  floorNumber: z.number().int().min(-5).max(200),
});
const residential = space
  .extend({
    propertySubtype: label,
    bhk: label,
    bathrooms: z.number().int().positive(),
    furnishingStatus: z.enum([
      'unfurnished',
      'semi_furnished',
      'fully_furnished',
    ]),
  })
  .partial();
const commercial = space
  .extend({
    commercialSubtype: label,
    fitoutStatus: z.enum([
      'bare_shell',
      'warm_shell',
      'fully_furnished_plug_and_play',
    ]),
  })
  .partial();
export const changes = z
  .object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().max(5000),
    address: z.string().trim().min(5).max(500),
    landmark: z.string().max(200),
    postalCode: z
      .string()
      .regex(/^\d{6}$/)
      .or(z.literal('')),
    cityId: id,
    areaId: id,
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    contactPhone: phone,
    contactWhatsapp: phone.or(z.literal('')),
    contactEmail: z.string().email().or(z.literal('')),
    preferredContactHours: z.string().max(100),
    pricing: z
      .object({
        expectedPrice: money.positive(),
        securityDeposit: money,
        maintenanceCharges: money,
        bookingAmount: money,
        pricingNegotiable: z.boolean(),
      })
      .partial(),
    photos: z.array(image).max(30),
    amenities: z.array(label).max(100),
    pgDetails: pg,
    residentialDetails: residential,
    commercialDetails: commercial,
  })
  .partial();
export const create = changes
  .extend({
    owner: id,
    category: z.enum(LISTING_CATEGORIES),
    purpose: z.enum(['rent', 'sale']),
    pricing: z.object({
      expectedPrice: money.positive(),
      securityDeposit: money.optional(),
      maintenanceCharges: money.optional(),
      bookingAmount: money.optional(),
      pricingNegotiable: z.boolean().optional(),
    }),
  })
  .required({
    title: true,
    address: true,
    contactPhone: true,
    cityId: true,
    areaId: true,
  })
  .strict()
  .superRefine((v, ctx) => {
    if (
      v.category === 'pg'
        ? !v.pgDetails?.roomConfigs
        : v.category === 'commercial'
          ? !v.commercialDetails?.commercialSubtype ||
            !v.commercialDetails.carpetAreaSqFt
          : !v.residentialDetails?.bhk ||
            !v.residentialDetails.carpetAreaSqFt ||
            !v.residentialDetails.bathrooms
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Complete the category details',
      });
  });
const version = z.string().datetime();
export const locationInput = z
  .object({
    name: label,
    state: label.optional(),
    city: id.optional(),
    order: z.number().int().min(0).max(1000000),
    isActive: z.boolean(),
    image: image.nullable(),
    version: version.optional(),
  })
  .strict();
export const edit = z
  .object({
    version,
    changes: changes.strict(),
    mode: z.enum(['save', 'propose', 'resubmit']),
    requestId: id.optional(),
    requestVersion: version.optional(),
  })
  .strict();
export const decision = z
  .object({
    version,
    action: z.enum([
      'approved',
      'rejected',
      'correction_required',
      'verify',
      'unverify',
      'delete',
    ]),
    reason: z.string().trim().max(1000).default(''),
  })
  .strict()
  .refine(
    (v) =>
      !['rejected', 'correction_required', 'delete'].includes(v.action) ||
      v.reason.length >= 3,
    'Explain your decision in at least three characters',
  );
export const dataset = z.enum([
  'properties',
  'requests',
  'cities',
  'areas',
  'users',
]);
export type Dataset = z.infer<typeof dataset>;
export const filters = z
  .object({
    q: label.optional(),
    cityId: id.optional(),
    areaId: id.optional(),
    owner: id.optional(),
    category: z.enum(LISTING_CATEGORIES).optional(),
    status: label.optional(),
    gender: z.enum(GENDERS).optional(),
    verified: z.enum(['true', 'false']).optional(),
    active: z.enum(['true', 'false']).optional(),
    role: label.optional(),
    sharing: z.enum(SHARE_TYPES).optional(),
    amenity: label.optional(),
    available: z.enum(['true', 'false']).optional(),
    hasPhotos: z.enum(['true', 'false']).optional(),
    purpose: z.enum(['rent', 'sale']).optional(),
    min: z.coerce.number().nonnegative().optional(),
    max: z.coerce.number().nonnegative().optional(),
    from: z.string().date().optional(),
    to: z.string().date().optional(),
    sort: z
      .enum(['newest', 'oldest', 'price', 'views', 'name'])
      .default('newest'),
    page: z.coerce.number().int().min(1).max(100000).default(1),
  })
  .strict()
  .refine(
    (f) =>
      (f.min ?? 0) <= (f.max ?? Infinity) &&
      (!f.from || !f.to || f.from <= f.to),
    'Invalid date or price range',
  );
export type Filters = z.infer<typeof filters>;
