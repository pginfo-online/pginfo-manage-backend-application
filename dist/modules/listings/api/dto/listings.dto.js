import { z } from 'zod';
import { GENDERS, LISTING_CATEGORIES, PG_SUBTYPES, SHARE_TYPES, SORT_MODES, } from '../../domain/listings.constants.js';
const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ObjectId');
const optionalBooleanParam = z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional();
export const exploreSummaryQuerySchema = z.object({
    cityId: objectIdString.optional(),
    city: z.string().trim().max(100).optional(),
});
export const citiesQuerySchema = z.object({
    q: z.string().trim().max(100).optional(),
    name: z.string().trim().max(100).optional(),
    after: objectIdString.optional(),
    popularOnly: optionalBooleanParam,
    includeEmpty: optionalBooleanParam,
    limit: z.coerce.number().int().min(1).max(100).default(50),
});
export const areasQuerySchema = z.object({
    q: z.string().trim().max(100).optional(),
    name: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
});
export const findOrCreateAreaSchema = z
    .object({
    cityId: objectIdString,
    name: z.string().trim().min(2).max(100),
})
    .strict();
export const browsePropertiesQuerySchema = z.object({
    cityId: objectIdString.optional(),
    city: z.string().trim().max(100).optional(),
    areaId: objectIdString.optional(),
    areaIds: z.string().trim().max(400).optional(),
    area: z.string().trim().max(100).optional(),
    category: z.enum(['all', ...LISTING_CATEGORIES]).optional(),
    purpose: z.enum(['all', 'rent', 'sale']).optional(),
    propertyType: z.string().trim().max(150).optional(),
    pgSubtype: z.string().trim().max(150).optional(),
    sharingType: z.string().trim().max(150).optional(),
    gender: z.enum(GENDERS).optional(),
    minPrice: z.coerce.number().min(0).max(1e12).optional(),
    maxPrice: z.coerce.number().min(0).max(1e12).optional(),
    amenities: z.string().trim().max(500).optional(),
    foodIncluded: optionalBooleanParam,
    bhk: z.string().trim().max(100).optional(),
    furnishingStatus: z
        .enum(['unfurnished', 'semi_furnished', 'fully_furnished'])
        .optional(),
    commercialSubtype: z.string().trim().max(150).optional(),
    isVerified: optionalBooleanParam,
    q: z.string().trim().max(120).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().min(1).max(50).default(10),
    sort: z.enum(SORT_MODES).default('relevance'),
    page: z.coerce.number().int().min(1).max(500).default(1),
    limit: z.coerce.number().int().min(1).max(40).default(20),
    after: objectIdString.optional(),
});
export const suggestionsQuerySchema = z.object({
    q: z.string().trim().min(1).max(100),
    cityId: objectIdString.optional(),
    city: z.string().trim().max(100).optional(),
    category: z.enum(['all', ...LISTING_CATEGORIES]).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
});
export const geocodeQuerySchema = z.object({
    address: z.string().trim().min(3).max(300).optional(),
    placeId: z.string().trim().min(3).max(200).optional(),
});
export const reverseGeocodeQuerySchema = z.object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
});
export const legacyCredentialsSchema = z
    .object({
    identifier: z.string().trim().min(3).max(254),
    password: z.string().min(1).max(256),
})
    .strict();
export const sendLinkOtpSchema = z
    .object({
    mobile: z.string().trim().min(10).max(20),
})
    .strict();
export const verifyLinkOtpSchema = z
    .object({
    mobile: z.string().trim().min(10).max(20),
    otp: z.string().trim().regex(/^\d{4}$/, 'OTP must be 4 digits'),
})
    .strict();
const photoItemSchema = z
    .object({
    url: z.string().url().startsWith('https://').max(1000),
    publicId: z.string().trim().max(300).optional().default(''),
    caption: z.string().trim().max(150).optional(),
    isMain: z.boolean().optional().default(false),
    order: z.number().int().min(0).max(50).optional().default(0),
})
    .strict();
const roomConfigInputSchema = z
    .object({
    shareType: z.enum(SHARE_TYPES),
    rent: z.number().positive().max(1e9),
    depositAmount: z.number().min(0).max(1e9).optional(),
    totalBeds: z.number().int().min(1).max(500).optional().default(1),
    availableBeds: z.number().int().min(0).max(500).optional().default(1),
    bathroomType: z
        .enum(['attached', 'shared', 'common-floor'])
        .optional()
        .default('shared'),
    acIncluded: z.boolean().optional().default(false),
})
    .strict();
const mealTimingSchema = z
    .object({
    provided: z.boolean().default(true),
    from: z.string().trim().max(20).optional(),
    to: z.string().trim().max(20).optional(),
})
    .strict();
const amount = z.number().positive().max(1e12);
const nonNegativeAmount = z.number().min(0).max(1e12);
const submissionBase = z.object({
    requestId: z.string().uuid(),
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().max(5000).optional().default(''),
    cityId: objectIdString,
    areaId: objectIdString,
    address: z.string().trim().min(5).max(500),
    landmark: z.string().trim().max(200).optional().default(''),
    pincode: z
        .string()
        .trim()
        .regex(/^\d{6}$/, 'Enter a valid 6-digit pincode')
        .optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    contactPhone: z.string().regex(/^[6-9]\d{9}$/),
    contactWhatsapp: z
        .string()
        .regex(/^[6-9]\d{9}$/)
        .optional(),
    preferredContactHours: z.string().trim().max(100).optional().default(''),
    listedBy: z
        .enum(['owner', 'property_manager', 'agent', 'builder'])
        .optional()
        .default('owner'),
    expectedPrice: amount,
    securityDeposit: nonNegativeAmount.optional().default(0),
    bookingAmount: nonNegativeAmount.optional().default(0),
    maintenanceCharges: nonNegativeAmount.optional().default(0),
    pricingNegotiable: z.boolean().optional().default(false),
    purpose: z.enum(['rent', 'sale']).default('rent'),
    photos: z.array(photoItemSchema).max(20).optional().default([]),
    amenities: z.array(z.string().trim().min(1).max(80)).max(40).optional().default([]),
    status: z.enum(['draft', 'submitted']).optional().default('submitted'),
    consentToPublish: z.boolean().optional().default(true),
});
export const submissionSchema = z.discriminatedUnion('category', [
    submissionBase
        .extend({
        category: z.literal('pg'),
        purpose: z.literal('rent'),
        propertySubtype: z.enum(PG_SUBTYPES).optional().default('PG'),
        gender: z.enum(GENDERS).optional().default('any'),
        preferredTenants: z
            .array(z.enum(['student', 'working_professional', 'family', 'any']))
            .optional()
            .default(['any']),
        shareType: z.enum(SHARE_TYPES).optional(),
        roomConfigs: z.array(roomConfigInputSchema).min(1).max(10).optional(),
        foodIncluded: z.boolean().optional().default(false),
        food: z
            .enum(['veg', 'nonveg', 'both', 'none'])
            .optional()
            .default('none'),
        mealTimings: z
            .object({
            breakfast: mealTimingSchema.optional(),
            lunch: mealTimingSchema.optional(),
            dinner: mealTimingSchema.optional(),
        })
            .optional(),
        rules: z
            .object({
            smokingAllowed: z.boolean().optional().default(false),
            alcoholAllowed: z.boolean().optional().default(false),
            petsAllowed: z.boolean().optional().default(false),
            guestsAllowed: z.boolean().optional().default(true),
            visitorPolicy: z
                .enum(['not_allowed', 'lobby_only', 'room_allowed'])
                .optional()
                .default('lobby_only'),
            curfewTime: z.string().trim().max(40).optional(),
            cookingAllowed: z.boolean().optional().default(false),
            nonVegAllowed: z.boolean().optional().default(true),
        })
            .optional(),
        noticePeriod: z.number().int().min(0).max(365).optional().default(30),
        minStay: z.number().int().min(0).max(36).optional().default(1),
        floors: z.number().int().min(1).max(100).optional(),
        totalRooms: z.number().int().min(1).max(2000).optional(),
    })
        .strict(),
    submissionBase
        .extend({
        category: z.literal('residential_rental'),
        propertySubtype: z
            .enum([
            'apartment_flat',
            'independent_house',
            'villa',
            'builder_floor',
            'studio_apartment',
            'penthouse',
            'duplex',
        ])
            .optional()
            .default('apartment_flat'),
        bhk: z.enum([
            '1RK',
            '1BHK',
            '2BHK',
            '2.5BHK',
            '3BHK',
            '3.5BHK',
            '4BHK',
            '5BHK+',
        ]),
        carpetAreaSqFt: z.number().min(10).max(1e8),
        bedrooms: z.number().int().min(1).max(50).optional(),
        bathrooms: z.number().int().min(1).max(100),
        balconies: z.number().int().min(0).max(30).optional().default(0),
        furnishingStatus: z
            .enum(['unfurnished', 'semi_furnished', 'fully_furnished'])
            .optional()
            .default('semi_furnished'),
        floorNumber: z.number().int().min(-5).max(200).optional(),
        totalFloors: z.number().int().min(1).max(200).optional(),
        facing: z.string().trim().max(30).optional(),
        preferredTenants: z
            .array(z.enum([
            'family',
            'bachelors_male',
            'bachelors_female',
            'company_lease',
            'any',
        ]))
            .optional()
            .default(['any']),
    })
        .strict(),
    submissionBase
        .extend({
        category: z.literal('commercial'),
        commercialSubtype: z.enum([
            'office_space',
            'retail_shop',
            'showroom',
            'warehouse_godown',
            'co_working',
            'industrial_shed_factory',
            'commercial_plot_land',
            'commercial_building_floor',
        ]),
        carpetAreaSqFt: z.number().min(10).max(1e8),
        fitoutStatus: z
            .enum(['bare_shell', 'warm_shell', 'fully_furnished_plug_and_play'])
            .optional()
            .default('bare_shell'),
        floorNumber: z.number().int().min(-5).max(200).optional(),
        totalFloors: z.number().int().min(1).max(200).optional(),
        coveredParkingSlots: z.number().int().min(0).max(1000).optional().default(0),
    })
        .strict(),
]).refine((v) => v.category !== 'pg' ||
    Boolean(v.shareType || (v.roomConfigs && v.roomConfigs.length > 0)), {
    message: 'Provide at least one room sharing configuration',
    path: ['roomConfigs'],
});
export const updateSubmissionSchema = z
    .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().max(5000).optional(),
    address: z.string().trim().min(5).max(500).optional(),
    landmark: z.string().trim().max(200).optional(),
    contactPhone: z.string().regex(/^[6-9]\d{9}$/).optional(),
    expectedPrice: amount.optional(),
    securityDeposit: nonNegativeAmount.optional(),
    bookingAmount: nonNegativeAmount.optional(),
    photos: z.array(photoItemSchema).max(20).optional(),
    amenities: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
    status: z.enum(['draft', 'submitted']).optional(),
})
    .strict();
export const enquirySchema = z
    .object({ message: z.string().trim().min(1).max(500) })
    .strict();
export const visitRequestSchema = z
    .object({
    scheduledDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    scheduledTime: z.string().trim().min(2).max(40),
    message: z.string().trim().max(500).optional().default(''),
})
    .strict();
export const moderationReviewSchema = z
    .object({
    expectedStatus: z.enum([
        'submitted',
        'pending',
        'pending_review',
        'approved',
    ]),
    decision: z.enum([
        'approved',
        'rejected',
        'correction_required',
        'suspended',
    ]),
    reason: z.string().trim().min(1).max(500),
})
    .strict()
    .refine((v) => v.expectedStatus === 'approved'
    ? v.decision === 'suspended'
    : v.decision !== 'suspended', { message: 'Invalid moderation transition' });
//# sourceMappingURL=listings.dto.js.map