import { z } from 'zod';
export declare const exploreSummaryQuerySchema: z.ZodObject<{
    cityId: z.ZodOptional<z.ZodString>;
    city: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    cityId?: string | undefined;
    city?: string | undefined;
}, {
    cityId?: string | undefined;
    city?: string | undefined;
}>;
export declare const citiesQuerySchema: z.ZodObject<{
    q: z.ZodOptional<z.ZodString>;
    name: z.ZodOptional<z.ZodString>;
    after: z.ZodOptional<z.ZodString>;
    popularOnly: z.ZodOptional<z.ZodEffects<z.ZodEnum<["true", "false"]>, boolean, "true" | "false">>;
    includeEmpty: z.ZodOptional<z.ZodEffects<z.ZodEnum<["true", "false"]>, boolean, "true" | "false">>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    limit: number;
    name?: string | undefined;
    after?: string | undefined;
    q?: string | undefined;
    popularOnly?: boolean | undefined;
    includeEmpty?: boolean | undefined;
}, {
    name?: string | undefined;
    after?: string | undefined;
    limit?: number | undefined;
    q?: string | undefined;
    popularOnly?: "true" | "false" | undefined;
    includeEmpty?: "true" | "false" | undefined;
}>;
export declare const areasQuerySchema: z.ZodObject<{
    q: z.ZodOptional<z.ZodString>;
    name: z.ZodOptional<z.ZodString>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    limit: number;
    name?: string | undefined;
    q?: string | undefined;
}, {
    name?: string | undefined;
    limit?: number | undefined;
    q?: string | undefined;
}>;
export declare const findOrCreateAreaSchema: z.ZodObject<{
    cityId: z.ZodString;
    name: z.ZodString;
}, "strict", z.ZodTypeAny, {
    name: string;
    cityId: string;
}, {
    name: string;
    cityId: string;
}>;
export declare const browsePropertiesQuerySchema: z.ZodObject<{
    cityId: z.ZodOptional<z.ZodString>;
    city: z.ZodOptional<z.ZodString>;
    areaId: z.ZodOptional<z.ZodString>;
    areaIds: z.ZodOptional<z.ZodString>;
    area: z.ZodOptional<z.ZodString>;
    category: z.ZodOptional<z.ZodEnum<["all", "pg", "residential_rental", "commercial"]>>;
    purpose: z.ZodOptional<z.ZodEnum<["all", "rent", "sale"]>>;
    propertyType: z.ZodOptional<z.ZodString>;
    pgSubtype: z.ZodOptional<z.ZodString>;
    sharingType: z.ZodOptional<z.ZodString>;
    gender: z.ZodOptional<z.ZodEnum<["male", "female", "any"]>>;
    minPrice: z.ZodOptional<z.ZodNumber>;
    maxPrice: z.ZodOptional<z.ZodNumber>;
    amenities: z.ZodOptional<z.ZodString>;
    foodIncluded: z.ZodOptional<z.ZodEffects<z.ZodEnum<["true", "false"]>, boolean, "true" | "false">>;
    bhk: z.ZodOptional<z.ZodString>;
    furnishingStatus: z.ZodOptional<z.ZodEnum<["unfurnished", "semi_furnished", "fully_furnished"]>>;
    commercialSubtype: z.ZodOptional<z.ZodString>;
    isVerified: z.ZodOptional<z.ZodEffects<z.ZodEnum<["true", "false"]>, boolean, "true" | "false">>;
    q: z.ZodOptional<z.ZodString>;
    lat: z.ZodOptional<z.ZodNumber>;
    lng: z.ZodOptional<z.ZodNumber>;
    radiusKm: z.ZodDefault<z.ZodNumber>;
    sort: z.ZodDefault<z.ZodEnum<["relevance", "price_asc", "price_desc", "newest", "distance"]>>;
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
    after: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    sort: "relevance" | "price_asc" | "price_desc" | "newest" | "distance";
    limit: number;
    radiusKm: number;
    page: number;
    purpose?: "all" | "rent" | "sale" | undefined;
    category?: "pg" | "residential_rental" | "commercial" | "all" | undefined;
    cityId?: string | undefined;
    areaId?: string | undefined;
    city?: string | undefined;
    area?: string | undefined;
    after?: string | undefined;
    isVerified?: boolean | undefined;
    q?: string | undefined;
    areaIds?: string | undefined;
    propertyType?: string | undefined;
    pgSubtype?: string | undefined;
    sharingType?: string | undefined;
    gender?: "male" | "female" | "any" | undefined;
    minPrice?: number | undefined;
    maxPrice?: number | undefined;
    amenities?: string | undefined;
    foodIncluded?: boolean | undefined;
    bhk?: string | undefined;
    furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    commercialSubtype?: string | undefined;
    lat?: number | undefined;
    lng?: number | undefined;
}, {
    sort?: "relevance" | "price_asc" | "price_desc" | "newest" | "distance" | undefined;
    purpose?: "all" | "rent" | "sale" | undefined;
    category?: "pg" | "residential_rental" | "commercial" | "all" | undefined;
    cityId?: string | undefined;
    areaId?: string | undefined;
    city?: string | undefined;
    area?: string | undefined;
    after?: string | undefined;
    limit?: number | undefined;
    isVerified?: "true" | "false" | undefined;
    q?: string | undefined;
    areaIds?: string | undefined;
    propertyType?: string | undefined;
    pgSubtype?: string | undefined;
    sharingType?: string | undefined;
    gender?: "male" | "female" | "any" | undefined;
    minPrice?: number | undefined;
    maxPrice?: number | undefined;
    amenities?: string | undefined;
    foodIncluded?: "true" | "false" | undefined;
    bhk?: string | undefined;
    furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    commercialSubtype?: string | undefined;
    lat?: number | undefined;
    lng?: number | undefined;
    radiusKm?: number | undefined;
    page?: number | undefined;
}>;
export type BrowsePropertiesQuery = z.infer<typeof browsePropertiesQuerySchema>;
export declare const suggestionsQuerySchema: z.ZodObject<{
    q: z.ZodString;
    cityId: z.ZodOptional<z.ZodString>;
    city: z.ZodOptional<z.ZodString>;
    category: z.ZodOptional<z.ZodEnum<["all", "pg", "residential_rental", "commercial"]>>;
    lat: z.ZodOptional<z.ZodNumber>;
    lng: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    q: string;
    category?: "pg" | "residential_rental" | "commercial" | "all" | undefined;
    cityId?: string | undefined;
    city?: string | undefined;
    lat?: number | undefined;
    lng?: number | undefined;
}, {
    q: string;
    category?: "pg" | "residential_rental" | "commercial" | "all" | undefined;
    cityId?: string | undefined;
    city?: string | undefined;
    lat?: number | undefined;
    lng?: number | undefined;
}>;
export declare const geocodeQuerySchema: z.ZodObject<{
    address: z.ZodOptional<z.ZodString>;
    placeId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    address?: string | undefined;
    placeId?: string | undefined;
}, {
    address?: string | undefined;
    placeId?: string | undefined;
}>;
export declare const reverseGeocodeQuerySchema: z.ZodObject<{
    lat: z.ZodNumber;
    lng: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    lat: number;
    lng: number;
}, {
    lat: number;
    lng: number;
}>;
export declare const legacyCredentialsSchema: z.ZodObject<{
    identifier: z.ZodString;
    password: z.ZodString;
}, "strict", z.ZodTypeAny, {
    password: string;
    identifier: string;
}, {
    password: string;
    identifier: string;
}>;
export declare const sendLinkOtpSchema: z.ZodObject<{
    mobile: z.ZodString;
}, "strict", z.ZodTypeAny, {
    mobile: string;
}, {
    mobile: string;
}>;
export declare const verifyLinkOtpSchema: z.ZodObject<{
    mobile: z.ZodString;
    otp: z.ZodString;
}, "strict", z.ZodTypeAny, {
    mobile: string;
    otp: string;
}, {
    mobile: string;
    otp: string;
}>;
export declare const submissionSchema: z.ZodEffects<z.ZodDiscriminatedUnion<"category", [z.ZodObject<{
    requestId: z.ZodString;
    title: z.ZodString;
    description: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    cityId: z.ZodString;
    areaId: z.ZodString;
    address: z.ZodString;
    landmark: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    pincode: z.ZodOptional<z.ZodString>;
    latitude: z.ZodOptional<z.ZodNumber>;
    longitude: z.ZodOptional<z.ZodNumber>;
    contactPhone: z.ZodString;
    contactWhatsapp: z.ZodOptional<z.ZodString>;
    preferredContactHours: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    listedBy: z.ZodDefault<z.ZodOptional<z.ZodEnum<["owner", "property_manager", "agent", "builder"]>>>;
    expectedPrice: z.ZodNumber;
    securityDeposit: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    bookingAmount: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    maintenanceCharges: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    pricingNegotiable: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    photos: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodObject<{
        url: z.ZodString;
        publicId: z.ZodDefault<z.ZodOptional<z.ZodString>>;
        caption: z.ZodOptional<z.ZodString>;
        isMain: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        order: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strict", z.ZodTypeAny, {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }, {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }>, "many">>>;
    amenities: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
    status: z.ZodDefault<z.ZodOptional<z.ZodEnum<["draft", "submitted"]>>>;
    consentToPublish: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
} & {
    category: z.ZodLiteral<"pg">;
    purpose: z.ZodLiteral<"rent">;
    propertySubtype: z.ZodDefault<z.ZodOptional<z.ZodEnum<["PG", "Co-living", "Hostel", "Working Men PG", "Working Women PG", "Student Accommodation"]>>>;
    gender: z.ZodDefault<z.ZodOptional<z.ZodEnum<["male", "female", "any"]>>>;
    preferredTenants: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodEnum<["student", "working_professional", "family", "any"]>, "many">>>;
    shareType: z.ZodOptional<z.ZodEnum<["single", "double", "triple", "four", "dormitory", "studio", "other"]>>;
    roomConfigs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        shareType: z.ZodEnum<["single", "double", "triple", "four", "dormitory", "studio", "other"]>;
        rent: z.ZodNumber;
        depositAmount: z.ZodOptional<z.ZodNumber>;
        totalBeds: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
        availableBeds: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
        bathroomType: z.ZodDefault<z.ZodOptional<z.ZodEnum<["attached", "shared", "common-floor"]>>>;
        acIncluded: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    }, "strict", z.ZodTypeAny, {
        rent: number;
        shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
        totalBeds: number;
        availableBeds: number;
        bathroomType: "attached" | "shared" | "common-floor";
        acIncluded: boolean;
        depositAmount?: number | undefined;
    }, {
        rent: number;
        shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
        depositAmount?: number | undefined;
        totalBeds?: number | undefined;
        availableBeds?: number | undefined;
        bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        acIncluded?: boolean | undefined;
    }>, "many">>;
    foodIncluded: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    food: z.ZodDefault<z.ZodOptional<z.ZodEnum<["veg", "nonveg", "both", "none"]>>>;
    mealTimings: z.ZodOptional<z.ZodObject<{
        breakfast: z.ZodOptional<z.ZodObject<{
            provided: z.ZodDefault<z.ZodBoolean>;
            from: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        }, {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        }>>;
        lunch: z.ZodOptional<z.ZodObject<{
            provided: z.ZodDefault<z.ZodBoolean>;
            from: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        }, {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        }>>;
        dinner: z.ZodOptional<z.ZodObject<{
            provided: z.ZodDefault<z.ZodBoolean>;
            from: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        }, {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        breakfast?: {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        } | undefined;
        lunch?: {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        } | undefined;
        dinner?: {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        } | undefined;
    }, {
        breakfast?: {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        } | undefined;
        lunch?: {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        } | undefined;
        dinner?: {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        } | undefined;
    }>>;
    rules: z.ZodOptional<z.ZodObject<{
        smokingAllowed: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        alcoholAllowed: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        petsAllowed: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        guestsAllowed: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        visitorPolicy: z.ZodDefault<z.ZodOptional<z.ZodEnum<["not_allowed", "lobby_only", "room_allowed"]>>>;
        curfewTime: z.ZodOptional<z.ZodString>;
        cookingAllowed: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        nonVegAllowed: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    }, "strip", z.ZodTypeAny, {
        smokingAllowed: boolean;
        alcoholAllowed: boolean;
        petsAllowed: boolean;
        guestsAllowed: boolean;
        visitorPolicy: "not_allowed" | "lobby_only" | "room_allowed";
        cookingAllowed: boolean;
        nonVegAllowed: boolean;
        curfewTime?: string | undefined;
    }, {
        smokingAllowed?: boolean | undefined;
        alcoholAllowed?: boolean | undefined;
        petsAllowed?: boolean | undefined;
        guestsAllowed?: boolean | undefined;
        visitorPolicy?: "not_allowed" | "lobby_only" | "room_allowed" | undefined;
        curfewTime?: string | undefined;
        cookingAllowed?: boolean | undefined;
        nonVegAllowed?: boolean | undefined;
    }>>;
    noticePeriod: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    minStay: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    floors: z.ZodOptional<z.ZodNumber>;
    totalRooms: z.ZodOptional<z.ZodNumber>;
}, "strict", z.ZodTypeAny, {
    status: "draft" | "submitted";
    description: string;
    purpose: "rent";
    category: "pg";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    landmark: string;
    gender: "male" | "female" | "any";
    amenities: string[];
    foodIncluded: boolean;
    requestId: string;
    title: string;
    preferredContactHours: string;
    listedBy: "owner" | "property_manager" | "agent" | "builder";
    expectedPrice: number;
    securityDeposit: number;
    bookingAmount: number;
    maintenanceCharges: number;
    pricingNegotiable: boolean;
    photos: {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }[];
    consentToPublish: boolean;
    propertySubtype: "PG" | "Co-living" | "Hostel" | "Working Men PG" | "Working Women PG" | "Student Accommodation";
    preferredTenants: ("family" | "any" | "student" | "working_professional")[];
    food: "none" | "veg" | "both" | "nonveg";
    noticePeriod: number;
    minStay: number;
    contactWhatsapp?: string | undefined;
    shareType?: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other" | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    roomConfigs?: {
        rent: number;
        shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
        totalBeds: number;
        availableBeds: number;
        bathroomType: "attached" | "shared" | "common-floor";
        acIncluded: boolean;
        depositAmount?: number | undefined;
    }[] | undefined;
    mealTimings?: {
        breakfast?: {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        } | undefined;
        lunch?: {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        } | undefined;
        dinner?: {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        } | undefined;
    } | undefined;
    rules?: {
        smokingAllowed: boolean;
        alcoholAllowed: boolean;
        petsAllowed: boolean;
        guestsAllowed: boolean;
        visitorPolicy: "not_allowed" | "lobby_only" | "room_allowed";
        cookingAllowed: boolean;
        nonVegAllowed: boolean;
        curfewTime?: string | undefined;
    } | undefined;
    floors?: number | undefined;
    totalRooms?: number | undefined;
}, {
    purpose: "rent";
    category: "pg";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    requestId: string;
    title: string;
    expectedPrice: number;
    status?: "draft" | "submitted" | undefined;
    description?: string | undefined;
    landmark?: string | undefined;
    contactWhatsapp?: string | undefined;
    gender?: "male" | "female" | "any" | undefined;
    amenities?: string[] | undefined;
    foodIncluded?: boolean | undefined;
    shareType?: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other" | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    preferredContactHours?: string | undefined;
    listedBy?: "owner" | "property_manager" | "agent" | "builder" | undefined;
    securityDeposit?: number | undefined;
    bookingAmount?: number | undefined;
    maintenanceCharges?: number | undefined;
    pricingNegotiable?: boolean | undefined;
    photos?: {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }[] | undefined;
    consentToPublish?: boolean | undefined;
    propertySubtype?: "PG" | "Co-living" | "Hostel" | "Working Men PG" | "Working Women PG" | "Student Accommodation" | undefined;
    preferredTenants?: ("family" | "any" | "student" | "working_professional")[] | undefined;
    roomConfigs?: {
        rent: number;
        shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
        depositAmount?: number | undefined;
        totalBeds?: number | undefined;
        availableBeds?: number | undefined;
        bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        acIncluded?: boolean | undefined;
    }[] | undefined;
    food?: "none" | "veg" | "both" | "nonveg" | undefined;
    mealTimings?: {
        breakfast?: {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        } | undefined;
        lunch?: {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        } | undefined;
        dinner?: {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        } | undefined;
    } | undefined;
    rules?: {
        smokingAllowed?: boolean | undefined;
        alcoholAllowed?: boolean | undefined;
        petsAllowed?: boolean | undefined;
        guestsAllowed?: boolean | undefined;
        visitorPolicy?: "not_allowed" | "lobby_only" | "room_allowed" | undefined;
        curfewTime?: string | undefined;
        cookingAllowed?: boolean | undefined;
        nonVegAllowed?: boolean | undefined;
    } | undefined;
    noticePeriod?: number | undefined;
    minStay?: number | undefined;
    floors?: number | undefined;
    totalRooms?: number | undefined;
}>, z.ZodObject<{
    requestId: z.ZodString;
    title: z.ZodString;
    description: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    cityId: z.ZodString;
    areaId: z.ZodString;
    address: z.ZodString;
    landmark: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    pincode: z.ZodOptional<z.ZodString>;
    latitude: z.ZodOptional<z.ZodNumber>;
    longitude: z.ZodOptional<z.ZodNumber>;
    contactPhone: z.ZodString;
    contactWhatsapp: z.ZodOptional<z.ZodString>;
    preferredContactHours: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    listedBy: z.ZodDefault<z.ZodOptional<z.ZodEnum<["owner", "property_manager", "agent", "builder"]>>>;
    expectedPrice: z.ZodNumber;
    securityDeposit: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    bookingAmount: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    maintenanceCharges: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    pricingNegotiable: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    purpose: z.ZodDefault<z.ZodEnum<["rent", "sale"]>>;
    photos: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodObject<{
        url: z.ZodString;
        publicId: z.ZodDefault<z.ZodOptional<z.ZodString>>;
        caption: z.ZodOptional<z.ZodString>;
        isMain: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        order: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strict", z.ZodTypeAny, {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }, {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }>, "many">>>;
    amenities: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
    status: z.ZodDefault<z.ZodOptional<z.ZodEnum<["draft", "submitted"]>>>;
    consentToPublish: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
} & {
    category: z.ZodLiteral<"residential_rental">;
    propertySubtype: z.ZodDefault<z.ZodOptional<z.ZodEnum<["apartment_flat", "independent_house", "villa", "builder_floor", "studio_apartment", "penthouse", "duplex"]>>>;
    bhk: z.ZodEnum<["1RK", "1BHK", "2BHK", "2.5BHK", "3BHK", "3.5BHK", "4BHK", "5BHK+"]>;
    carpetAreaSqFt: z.ZodNumber;
    bedrooms: z.ZodOptional<z.ZodNumber>;
    bathrooms: z.ZodNumber;
    balconies: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    furnishingStatus: z.ZodDefault<z.ZodOptional<z.ZodEnum<["unfurnished", "semi_furnished", "fully_furnished"]>>>;
    floorNumber: z.ZodOptional<z.ZodNumber>;
    totalFloors: z.ZodOptional<z.ZodNumber>;
    facing: z.ZodOptional<z.ZodString>;
    preferredTenants: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodEnum<["family", "bachelors_male", "bachelors_female", "company_lease", "any"]>, "many">>>;
}, "strict", z.ZodTypeAny, {
    status: "draft" | "submitted";
    description: string;
    purpose: "rent" | "sale";
    category: "residential_rental";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    landmark: string;
    amenities: string[];
    bhk: "1RK" | "1BHK" | "2BHK" | "2.5BHK" | "3BHK" | "3.5BHK" | "4BHK" | "5BHK+";
    furnishingStatus: "unfurnished" | "semi_furnished" | "fully_furnished";
    requestId: string;
    title: string;
    preferredContactHours: string;
    listedBy: "owner" | "property_manager" | "agent" | "builder";
    expectedPrice: number;
    securityDeposit: number;
    bookingAmount: number;
    maintenanceCharges: number;
    pricingNegotiable: boolean;
    photos: {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }[];
    consentToPublish: boolean;
    propertySubtype: "apartment_flat" | "independent_house" | "villa" | "builder_floor" | "studio_apartment" | "penthouse" | "duplex";
    preferredTenants: ("family" | "any" | "bachelors_male" | "bachelors_female" | "company_lease")[];
    carpetAreaSqFt: number;
    bathrooms: number;
    balconies: number;
    contactWhatsapp?: string | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    bedrooms?: number | undefined;
    floorNumber?: number | undefined;
    totalFloors?: number | undefined;
    facing?: string | undefined;
}, {
    category: "residential_rental";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    bhk: "1RK" | "1BHK" | "2BHK" | "2.5BHK" | "3BHK" | "3.5BHK" | "4BHK" | "5BHK+";
    requestId: string;
    title: string;
    expectedPrice: number;
    carpetAreaSqFt: number;
    bathrooms: number;
    status?: "draft" | "submitted" | undefined;
    description?: string | undefined;
    purpose?: "rent" | "sale" | undefined;
    landmark?: string | undefined;
    contactWhatsapp?: string | undefined;
    amenities?: string[] | undefined;
    furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    preferredContactHours?: string | undefined;
    listedBy?: "owner" | "property_manager" | "agent" | "builder" | undefined;
    securityDeposit?: number | undefined;
    bookingAmount?: number | undefined;
    maintenanceCharges?: number | undefined;
    pricingNegotiable?: boolean | undefined;
    photos?: {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }[] | undefined;
    consentToPublish?: boolean | undefined;
    propertySubtype?: "apartment_flat" | "independent_house" | "villa" | "builder_floor" | "studio_apartment" | "penthouse" | "duplex" | undefined;
    preferredTenants?: ("family" | "any" | "bachelors_male" | "bachelors_female" | "company_lease")[] | undefined;
    bedrooms?: number | undefined;
    balconies?: number | undefined;
    floorNumber?: number | undefined;
    totalFloors?: number | undefined;
    facing?: string | undefined;
}>, z.ZodObject<{
    requestId: z.ZodString;
    title: z.ZodString;
    description: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    cityId: z.ZodString;
    areaId: z.ZodString;
    address: z.ZodString;
    landmark: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    pincode: z.ZodOptional<z.ZodString>;
    latitude: z.ZodOptional<z.ZodNumber>;
    longitude: z.ZodOptional<z.ZodNumber>;
    contactPhone: z.ZodString;
    contactWhatsapp: z.ZodOptional<z.ZodString>;
    preferredContactHours: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    listedBy: z.ZodDefault<z.ZodOptional<z.ZodEnum<["owner", "property_manager", "agent", "builder"]>>>;
    expectedPrice: z.ZodNumber;
    securityDeposit: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    bookingAmount: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    maintenanceCharges: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    pricingNegotiable: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    purpose: z.ZodDefault<z.ZodEnum<["rent", "sale"]>>;
    photos: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodObject<{
        url: z.ZodString;
        publicId: z.ZodDefault<z.ZodOptional<z.ZodString>>;
        caption: z.ZodOptional<z.ZodString>;
        isMain: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        order: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strict", z.ZodTypeAny, {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }, {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }>, "many">>>;
    amenities: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
    status: z.ZodDefault<z.ZodOptional<z.ZodEnum<["draft", "submitted"]>>>;
    consentToPublish: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
} & {
    category: z.ZodLiteral<"commercial">;
    commercialSubtype: z.ZodEnum<["office_space", "retail_shop", "showroom", "warehouse_godown", "co_working", "industrial_shed_factory", "commercial_plot_land", "commercial_building_floor"]>;
    carpetAreaSqFt: z.ZodNumber;
    fitoutStatus: z.ZodDefault<z.ZodOptional<z.ZodEnum<["bare_shell", "warm_shell", "fully_furnished_plug_and_play"]>>>;
    floorNumber: z.ZodOptional<z.ZodNumber>;
    totalFloors: z.ZodOptional<z.ZodNumber>;
    coveredParkingSlots: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
}, "strict", z.ZodTypeAny, {
    status: "draft" | "submitted";
    description: string;
    purpose: "rent" | "sale";
    category: "commercial";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    landmark: string;
    amenities: string[];
    commercialSubtype: "office_space" | "retail_shop" | "showroom" | "warehouse_godown" | "co_working" | "industrial_shed_factory" | "commercial_plot_land" | "commercial_building_floor";
    requestId: string;
    title: string;
    preferredContactHours: string;
    listedBy: "owner" | "property_manager" | "agent" | "builder";
    expectedPrice: number;
    securityDeposit: number;
    bookingAmount: number;
    maintenanceCharges: number;
    pricingNegotiable: boolean;
    photos: {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }[];
    consentToPublish: boolean;
    carpetAreaSqFt: number;
    fitoutStatus: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play";
    coveredParkingSlots: number;
    contactWhatsapp?: string | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    floorNumber?: number | undefined;
    totalFloors?: number | undefined;
}, {
    category: "commercial";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    commercialSubtype: "office_space" | "retail_shop" | "showroom" | "warehouse_godown" | "co_working" | "industrial_shed_factory" | "commercial_plot_land" | "commercial_building_floor";
    requestId: string;
    title: string;
    expectedPrice: number;
    carpetAreaSqFt: number;
    status?: "draft" | "submitted" | undefined;
    description?: string | undefined;
    purpose?: "rent" | "sale" | undefined;
    landmark?: string | undefined;
    contactWhatsapp?: string | undefined;
    amenities?: string[] | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    preferredContactHours?: string | undefined;
    listedBy?: "owner" | "property_manager" | "agent" | "builder" | undefined;
    securityDeposit?: number | undefined;
    bookingAmount?: number | undefined;
    maintenanceCharges?: number | undefined;
    pricingNegotiable?: boolean | undefined;
    photos?: {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }[] | undefined;
    consentToPublish?: boolean | undefined;
    floorNumber?: number | undefined;
    totalFloors?: number | undefined;
    fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    coveredParkingSlots?: number | undefined;
}>]>, {
    status: "draft" | "submitted";
    description: string;
    purpose: "rent";
    category: "pg";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    landmark: string;
    gender: "male" | "female" | "any";
    amenities: string[];
    foodIncluded: boolean;
    requestId: string;
    title: string;
    preferredContactHours: string;
    listedBy: "owner" | "property_manager" | "agent" | "builder";
    expectedPrice: number;
    securityDeposit: number;
    bookingAmount: number;
    maintenanceCharges: number;
    pricingNegotiable: boolean;
    photos: {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }[];
    consentToPublish: boolean;
    propertySubtype: "PG" | "Co-living" | "Hostel" | "Working Men PG" | "Working Women PG" | "Student Accommodation";
    preferredTenants: ("family" | "any" | "student" | "working_professional")[];
    food: "none" | "veg" | "both" | "nonveg";
    noticePeriod: number;
    minStay: number;
    contactWhatsapp?: string | undefined;
    shareType?: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other" | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    roomConfigs?: {
        rent: number;
        shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
        totalBeds: number;
        availableBeds: number;
        bathroomType: "attached" | "shared" | "common-floor";
        acIncluded: boolean;
        depositAmount?: number | undefined;
    }[] | undefined;
    mealTimings?: {
        breakfast?: {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        } | undefined;
        lunch?: {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        } | undefined;
        dinner?: {
            provided: boolean;
            to?: string | undefined;
            from?: string | undefined;
        } | undefined;
    } | undefined;
    rules?: {
        smokingAllowed: boolean;
        alcoholAllowed: boolean;
        petsAllowed: boolean;
        guestsAllowed: boolean;
        visitorPolicy: "not_allowed" | "lobby_only" | "room_allowed";
        cookingAllowed: boolean;
        nonVegAllowed: boolean;
        curfewTime?: string | undefined;
    } | undefined;
    floors?: number | undefined;
    totalRooms?: number | undefined;
} | {
    status: "draft" | "submitted";
    description: string;
    purpose: "rent" | "sale";
    category: "residential_rental";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    landmark: string;
    amenities: string[];
    bhk: "1RK" | "1BHK" | "2BHK" | "2.5BHK" | "3BHK" | "3.5BHK" | "4BHK" | "5BHK+";
    furnishingStatus: "unfurnished" | "semi_furnished" | "fully_furnished";
    requestId: string;
    title: string;
    preferredContactHours: string;
    listedBy: "owner" | "property_manager" | "agent" | "builder";
    expectedPrice: number;
    securityDeposit: number;
    bookingAmount: number;
    maintenanceCharges: number;
    pricingNegotiable: boolean;
    photos: {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }[];
    consentToPublish: boolean;
    propertySubtype: "apartment_flat" | "independent_house" | "villa" | "builder_floor" | "studio_apartment" | "penthouse" | "duplex";
    preferredTenants: ("family" | "any" | "bachelors_male" | "bachelors_female" | "company_lease")[];
    carpetAreaSqFt: number;
    bathrooms: number;
    balconies: number;
    contactWhatsapp?: string | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    bedrooms?: number | undefined;
    floorNumber?: number | undefined;
    totalFloors?: number | undefined;
    facing?: string | undefined;
} | {
    status: "draft" | "submitted";
    description: string;
    purpose: "rent" | "sale";
    category: "commercial";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    landmark: string;
    amenities: string[];
    commercialSubtype: "office_space" | "retail_shop" | "showroom" | "warehouse_godown" | "co_working" | "industrial_shed_factory" | "commercial_plot_land" | "commercial_building_floor";
    requestId: string;
    title: string;
    preferredContactHours: string;
    listedBy: "owner" | "property_manager" | "agent" | "builder";
    expectedPrice: number;
    securityDeposit: number;
    bookingAmount: number;
    maintenanceCharges: number;
    pricingNegotiable: boolean;
    photos: {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }[];
    consentToPublish: boolean;
    carpetAreaSqFt: number;
    fitoutStatus: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play";
    coveredParkingSlots: number;
    contactWhatsapp?: string | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    floorNumber?: number | undefined;
    totalFloors?: number | undefined;
}, {
    purpose: "rent";
    category: "pg";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    requestId: string;
    title: string;
    expectedPrice: number;
    status?: "draft" | "submitted" | undefined;
    description?: string | undefined;
    landmark?: string | undefined;
    contactWhatsapp?: string | undefined;
    gender?: "male" | "female" | "any" | undefined;
    amenities?: string[] | undefined;
    foodIncluded?: boolean | undefined;
    shareType?: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other" | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    preferredContactHours?: string | undefined;
    listedBy?: "owner" | "property_manager" | "agent" | "builder" | undefined;
    securityDeposit?: number | undefined;
    bookingAmount?: number | undefined;
    maintenanceCharges?: number | undefined;
    pricingNegotiable?: boolean | undefined;
    photos?: {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }[] | undefined;
    consentToPublish?: boolean | undefined;
    propertySubtype?: "PG" | "Co-living" | "Hostel" | "Working Men PG" | "Working Women PG" | "Student Accommodation" | undefined;
    preferredTenants?: ("family" | "any" | "student" | "working_professional")[] | undefined;
    roomConfigs?: {
        rent: number;
        shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
        depositAmount?: number | undefined;
        totalBeds?: number | undefined;
        availableBeds?: number | undefined;
        bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        acIncluded?: boolean | undefined;
    }[] | undefined;
    food?: "none" | "veg" | "both" | "nonveg" | undefined;
    mealTimings?: {
        breakfast?: {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        } | undefined;
        lunch?: {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        } | undefined;
        dinner?: {
            to?: string | undefined;
            provided?: boolean | undefined;
            from?: string | undefined;
        } | undefined;
    } | undefined;
    rules?: {
        smokingAllowed?: boolean | undefined;
        alcoholAllowed?: boolean | undefined;
        petsAllowed?: boolean | undefined;
        guestsAllowed?: boolean | undefined;
        visitorPolicy?: "not_allowed" | "lobby_only" | "room_allowed" | undefined;
        curfewTime?: string | undefined;
        cookingAllowed?: boolean | undefined;
        nonVegAllowed?: boolean | undefined;
    } | undefined;
    noticePeriod?: number | undefined;
    minStay?: number | undefined;
    floors?: number | undefined;
    totalRooms?: number | undefined;
} | {
    category: "residential_rental";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    bhk: "1RK" | "1BHK" | "2BHK" | "2.5BHK" | "3BHK" | "3.5BHK" | "4BHK" | "5BHK+";
    requestId: string;
    title: string;
    expectedPrice: number;
    carpetAreaSqFt: number;
    bathrooms: number;
    status?: "draft" | "submitted" | undefined;
    description?: string | undefined;
    purpose?: "rent" | "sale" | undefined;
    landmark?: string | undefined;
    contactWhatsapp?: string | undefined;
    amenities?: string[] | undefined;
    furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    preferredContactHours?: string | undefined;
    listedBy?: "owner" | "property_manager" | "agent" | "builder" | undefined;
    securityDeposit?: number | undefined;
    bookingAmount?: number | undefined;
    maintenanceCharges?: number | undefined;
    pricingNegotiable?: boolean | undefined;
    photos?: {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }[] | undefined;
    consentToPublish?: boolean | undefined;
    propertySubtype?: "apartment_flat" | "independent_house" | "villa" | "builder_floor" | "studio_apartment" | "penthouse" | "duplex" | undefined;
    preferredTenants?: ("family" | "any" | "bachelors_male" | "bachelors_female" | "company_lease")[] | undefined;
    bedrooms?: number | undefined;
    balconies?: number | undefined;
    floorNumber?: number | undefined;
    totalFloors?: number | undefined;
    facing?: string | undefined;
} | {
    category: "commercial";
    cityId: string;
    areaId: string;
    address: string;
    contactPhone: string;
    commercialSubtype: "office_space" | "retail_shop" | "showroom" | "warehouse_godown" | "co_working" | "industrial_shed_factory" | "commercial_plot_land" | "commercial_building_floor";
    requestId: string;
    title: string;
    expectedPrice: number;
    carpetAreaSqFt: number;
    status?: "draft" | "submitted" | undefined;
    description?: string | undefined;
    purpose?: "rent" | "sale" | undefined;
    landmark?: string | undefined;
    contactWhatsapp?: string | undefined;
    amenities?: string[] | undefined;
    pincode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    preferredContactHours?: string | undefined;
    listedBy?: "owner" | "property_manager" | "agent" | "builder" | undefined;
    securityDeposit?: number | undefined;
    bookingAmount?: number | undefined;
    maintenanceCharges?: number | undefined;
    pricingNegotiable?: boolean | undefined;
    photos?: {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }[] | undefined;
    consentToPublish?: boolean | undefined;
    floorNumber?: number | undefined;
    totalFloors?: number | undefined;
    fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    coveredParkingSlots?: number | undefined;
}>;
export type SubmissionInput = z.infer<typeof submissionSchema>;
export declare const updateSubmissionSchema: z.ZodObject<{
    title: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    address: z.ZodOptional<z.ZodString>;
    landmark: z.ZodOptional<z.ZodString>;
    contactPhone: z.ZodOptional<z.ZodString>;
    expectedPrice: z.ZodOptional<z.ZodNumber>;
    securityDeposit: z.ZodOptional<z.ZodNumber>;
    bookingAmount: z.ZodOptional<z.ZodNumber>;
    photos: z.ZodOptional<z.ZodArray<z.ZodObject<{
        url: z.ZodString;
        publicId: z.ZodDefault<z.ZodOptional<z.ZodString>>;
        caption: z.ZodOptional<z.ZodString>;
        isMain: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        order: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strict", z.ZodTypeAny, {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }, {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }>, "many">>;
    amenities: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    status: z.ZodOptional<z.ZodEnum<["draft", "submitted"]>>;
}, "strict", z.ZodTypeAny, {
    status?: "draft" | "submitted" | undefined;
    description?: string | undefined;
    address?: string | undefined;
    contactPhone?: string | undefined;
    landmark?: string | undefined;
    amenities?: string[] | undefined;
    title?: string | undefined;
    expectedPrice?: number | undefined;
    securityDeposit?: number | undefined;
    bookingAmount?: number | undefined;
    photos?: {
        url: string;
        order: number;
        publicId: string;
        isMain: boolean;
        caption?: string | undefined;
    }[] | undefined;
}, {
    status?: "draft" | "submitted" | undefined;
    description?: string | undefined;
    address?: string | undefined;
    contactPhone?: string | undefined;
    landmark?: string | undefined;
    amenities?: string[] | undefined;
    title?: string | undefined;
    expectedPrice?: number | undefined;
    securityDeposit?: number | undefined;
    bookingAmount?: number | undefined;
    photos?: {
        url: string;
        order?: number | undefined;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }[] | undefined;
}>;
export declare const enquirySchema: z.ZodObject<{
    message: z.ZodString;
}, "strict", z.ZodTypeAny, {
    message: string;
}, {
    message: string;
}>;
export declare const visitRequestSchema: z.ZodObject<{
    scheduledDate: z.ZodUnion<[z.ZodString, z.ZodString]>;
    scheduledTime: z.ZodString;
    message: z.ZodDefault<z.ZodOptional<z.ZodString>>;
}, "strict", z.ZodTypeAny, {
    message: string;
    scheduledDate: string;
    scheduledTime: string;
}, {
    scheduledDate: string;
    scheduledTime: string;
    message?: string | undefined;
}>;
export declare const moderationReviewSchema: z.ZodEffects<z.ZodObject<{
    expectedStatus: z.ZodEnum<["submitted", "pending", "pending_review", "approved"]>;
    decision: z.ZodEnum<["approved", "rejected", "correction_required", "suspended"]>;
    reason: z.ZodString;
}, "strict", z.ZodTypeAny, {
    expectedStatus: "submitted" | "approved" | "pending" | "pending_review";
    decision: "rejected" | "approved" | "correction_required" | "suspended";
    reason: string;
}, {
    expectedStatus: "submitted" | "approved" | "pending" | "pending_review";
    decision: "rejected" | "approved" | "correction_required" | "suspended";
    reason: string;
}>, {
    expectedStatus: "submitted" | "approved" | "pending" | "pending_review";
    decision: "rejected" | "approved" | "correction_required" | "suspended";
    reason: string;
}, {
    expectedStatus: "submitted" | "approved" | "pending" | "pending_review";
    decision: "rejected" | "approved" | "correction_required" | "suspended";
    reason: string;
}>;
