import { z } from 'zod';
import {
  PropertyType,
  PropertyStatus,
  RoomCleaningStatus,
} from '@prisma/client';
import { isValidTimeZone } from '../../../../common/time/property-date.js';

export const PROPERTY_GENDER_VALUES = ['MALE', 'FEMALE', 'CO_ED'] as const;

export const propertyRulesSchema = z.object({
  noticePeriodDays: z.coerce.number().int().min(0).max(180).default(30),
  lockInMonths: z.coerce.number().int().min(0).max(36).default(0),
  gateCurfew: z.string().trim().max(60).optional(),
  visitorsAllowed: z.boolean().default(true),
  smokingAllowed: z.boolean().default(false),
  drinkingAllowed: z.boolean().default(false),
  petsAllowed: z.boolean().default(false),
  cookingAllowed: z.boolean().default(false),
  nonVegAllowed: z.boolean().default(true),
  securityDepositMonths: z.coerce.number().min(0).max(12).default(1),
  customRules: z.array(z.string().trim().min(1).max(200)).max(25).default([]),
});

export type PropertyRulesDto = z.infer<typeof propertyRulesSchema>;

const mealTimingSlotSchema = z.object({
  enabled: z.boolean().default(true),
  start: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Use HH:MM format')
    .default('08:00'),
  end: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Use HH:MM format')
    .default('10:00'),
});

export const foodSettingsSchema = z.object({
  included: z.boolean().default(true),
  type: z.enum(['VEG', 'NON_VEG', 'BOTH', 'NONE']).default('VEG'),
  monthlyChargePaise: z.coerce.number().int().min(0).max(50_000_00).default(0),
  notes: z.string().trim().max(500).optional(),
  timings: z
    .object({
      breakfast: mealTimingSlotSchema.default({
        enabled: true,
        start: '07:30',
        end: '09:30',
      }),
      lunch: mealTimingSlotSchema.default({
        enabled: true,
        start: '12:30',
        end: '14:30',
      }),
      snacks: mealTimingSlotSchema.default({
        enabled: false,
        start: '17:00',
        end: '18:30',
      }),
      dinner: mealTimingSlotSchema.default({
        enabled: true,
        start: '19:30',
        end: '21:30',
      }),
    })
    .default({}),
});

export type FoodSettingsDto = z.infer<typeof foodSettingsSchema>;

export const listingSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9](?:[a-z0-9-]{1,78}[a-z0-9])?$/,
    'Slug must be 3-80 lowercase letters, numbers, or hyphens',
  );

const websiteLink = z.string().trim().max(2048).url().regex(/^https?:\/\//i).or(z.literal('')).optional();
const amount = z.number().int().min(0).max(100000000);

export const websiteSchema = z.object({
  displayName: z.string().trim().max(100).optional(),
  logo: websiteLink,
  location: websiteLink,
  operatingYears: z.number().int().min(0).max(200).optional(),
  ownerBio: z.string().trim().max(600).optional(),
  services: z.string().trim().max(500).optional(),
  furnishing: z.enum(['Furnished','Semi Furnished','Unfurnished','']).optional(),
  area: z.number().int().min(0).max(10000000).optional(),
  showGender: z.boolean().optional(),
  parking: z.boolean().optional(),
  foodAvailable: z.boolean().optional(),
  foodIncluded: z.boolean().optional(),
  electricityIncluded: z.boolean().optional(),
  curfew: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal('')).optional(),
  rules: z.string().trim().max(1500).optional(),
  depositDays: z.number().int().min(0).max(3650).optional(),
  noticeDays: z.number().int().min(0).max(3650).optional(),
  lockInMonths: z.number().int().min(0).max(1200).optional(),
  token: amount.optional(),
  maintenance: amount.optional(),
  frequency: z.enum(['Monthly','Quarterly','Half-yearly','Yearly']).optional(),
  plans: z.array(z.object({
    months: z.number().int().min(1).max(120),
    rent: amount.min(1),deposit:amount.optional(),
  })).max(12).optional(),
  facebook: websiteLink,instagram: websiteLink,twitter:websiteLink,google:websiteLink,youtube:websiteLink,
  email: z.string().trim().max(254).email().or(z.literal('')).optional(),
  metaTitle: z.string().trim().max(100).optional(),
  metaDescription: z.string().trim().max(300).optional(),
  keywords: z.string().trim().max(300).optional(),
});

export const listingConfigSchema = z.object({
  website: websiteSchema.optional(),
  headline: z.string().trim().max(140).optional(),
  highlights: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
  preferredTenants: z
    .array(z.enum(['STUDENTS', 'WORKING_PROFESSIONALS', 'FAMILIES', 'ANY']))
    .max(4)
    .default(['STUDENTS', 'WORKING_PROFESSIONALS']),
  sharingLabels: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  startingRentPaise: z.coerce
    .number()
    .int()
    .min(0)
    .max(500_000_00)
    .nullable()
    .optional(),
  showContactPhone: z.boolean().default(true),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
    .or(z.literal(''))
    .optional(),
  physicalToursEnabled: z.boolean().default(true),
  videoToursEnabled: z.boolean().default(true),
  videoTourUrl: z
    .string()
    .trim()
    .url('Enter a valid URL')
    .or(z.literal(''))
    .optional(),
  nearbyLandmarks: z
    .array(z.string().trim().min(1).max(120))
    .max(10)
    .default([]),
  wishlistsCount: z.coerce.number().int().min(0).default(0),
});

export type ListingConfigDto = z.infer<typeof listingConfigSchema>;

export const savePropertyListingSchema = z.object({
  isListedPublicly: z.boolean(),
  listingSlug: listingSlugSchema.optional().or(z.literal('')),
  description: z.string().trim().max(3000).optional(),
  gender: z.enum(PROPERTY_GENDER_VALUES).optional(),
  amenities: z.array(z.string().trim().min(1).max(60)).max(40).optional(),
  images: z
    .array(z.string().trim().url('Image must be a valid URL'))
    .max(30)
    .optional(),
  coverImage: z.string().trim().url().nullable().optional().or(z.literal('')),
  contactPhone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/)
    .optional()
    .or(z.literal('')),
  rules: propertyRulesSchema.optional(),
  listingConfig: listingConfigSchema,
  roomPublishStates: z
    .array(
      z.object({
        roomId: z.string().uuid(),
        isPublished: z.boolean(),
      }),
    )
    .max(500)
    .optional(),
});

export type SavePropertyListingDto = z.infer<typeof savePropertyListingSchema>;

export const createPropertySchema = z.object({
  name: z.string().min(2, 'Property name is required').trim(),
  type: z.nativeEnum(PropertyType),
  addressLine1: z.string().min(3, 'Address line 1 is required').trim(),
  addressLine2: z.string().trim().optional(),
  city: z.string().min(2, 'City is required').trim(),
  state: z.string().min(2, 'State is required').trim(),
  pincode: z
    .string()
    .regex(/^[1-9][0-9]{5}$/, 'Please enter a valid 6-digit Indian PIN code'),
  country: z.string().length(2).default('IN'),
  ownerName: z.string().min(2).trim().optional(),
  contactPhone: z
    .string()
    .regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit mobile number')
    .optional(),
  contactEmail: z.string().email().optional(),
  timezone: z
    .string()
    .refine(isValidTimeZone, 'Please enter a valid IANA timezone')
    .default('Asia/Kolkata'),
  rentDueDay: z.coerce.number().int().min(1).max(28).default(1),
  description: z.string().optional(),
  amenities: z.array(z.string()).default([]),
  totalFloors: z.coerce.number().int().min(1).optional(),
  images: z.array(z.string().trim().url()).max(30).optional(),
  coverImage: z.string().trim().url().nullable().optional(),
  gender: z.enum(PROPERTY_GENDER_VALUES).optional(),
  rules: propertyRulesSchema.optional(),
  foodSettings: foodSettingsSchema.optional(),
});

export type CreatePropertyDto = z.infer<typeof createPropertySchema>;

export const updatePropertySchema = createPropertySchema.partial().extend({
  status: z.nativeEnum(PropertyStatus).optional(),
});

export type UpdatePropertyDto = z.infer<typeof updatePropertySchema>;

export const queryPropertiesSchema = z.object({
  view: z.literal('selector').optional(),
  search: z.string().optional(),
  status: z.nativeEnum(PropertyStatus).optional(),
  type: z.nativeEnum(PropertyType).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type QueryPropertiesDto = z.infer<typeof queryPropertiesSchema>;

export const occupancyTimelineQuerySchema = z.object({
  startDate: z.string().date('Use YYYY-MM-DD format'),
  endDate: z.string().date('Use YYYY-MM-DD format'),
  floor: z.string().trim().max(40).optional(),
  search: z.string().trim().max(100).optional(),
});

export type OccupancyTimelineQueryDto = z.infer<
  typeof occupancyTimelineQuerySchema
>;

export const timelineQuerySchema = z.object({
  category: z
    .enum([
      'ALL',
      'INVENTORY',
      'TENANT',
      'BOOKING',
      'LEAD',
      'FINANCE',
      'FOOD',
      'COMPLAINT',
      'LISTING',
      'SETTINGS',
      'CLEANING',
    ])
    .default('ALL'),
  search: z.string().trim().max(100).optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
}).refine(({ from, to }) => !from || !to || from <= to, {
  message: 'End date must be on or after start date',
  path: ['to'],
});

export type TimelineQueryDto = z.infer<typeof timelineQuerySchema>;

export const updateCleaningLogSchema = z.object({
  status: z.nativeEnum(RoomCleaningStatus),
  cleanedBy: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(400).optional(),
  tasks: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        label: z.string().trim().min(1).max(100),
        done: z.boolean(),
      }),
    )
    .max(20)
    .optional(),
});

export type UpdateCleaningLogDto = z.infer<typeof updateCleaningLogSchema>;

export const bulkCleanSchema = z.object({
  floor: z.string().trim().max(40).optional(),
  cleanedBy: z.string().trim().max(80).optional(),
});

export type BulkCleanDto = z.infer<typeof bulkCleanSchema>;

export const listingsOverviewQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['ALL', 'LISTED', 'UNLISTED']).default('ALL'),
  city: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

export type ListingsOverviewQueryDto = z.infer<
  typeof listingsOverviewQuerySchema
>;

export const publicListingEnquirySchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(100),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  email: z.string().trim().email().optional().or(z.literal('')),
  enquiryType: z
    .enum(['ENQUIRY', 'PHYSICAL_TOUR', 'VIDEO_TOUR', 'CALL_SCHEDULED'])
    .default('ENQUIRY'),
  sharingPreference: z.string().trim().max(40).optional(),
  preferredDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  message: z.string().trim().max(600).optional(),
});

export type PublicListingEnquiryDto = z.infer<
  typeof publicListingEnquirySchema
>;
