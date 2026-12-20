import { z } from 'zod';
export declare const changes: z.ZodObject<{
    title: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    address: z.ZodOptional<z.ZodString>;
    landmark: z.ZodOptional<z.ZodString>;
    postalCode: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    cityId: z.ZodOptional<z.ZodString>;
    areaId: z.ZodOptional<z.ZodString>;
    latitude: z.ZodOptional<z.ZodNumber>;
    longitude: z.ZodOptional<z.ZodNumber>;
    contactPhone: z.ZodOptional<z.ZodString>;
    contactWhatsapp: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    contactEmail: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    preferredContactHours: z.ZodOptional<z.ZodString>;
    pricing: z.ZodOptional<z.ZodObject<{
        expectedPrice: z.ZodOptional<z.ZodNumber>;
        securityDeposit: z.ZodOptional<z.ZodNumber>;
        maintenanceCharges: z.ZodOptional<z.ZodNumber>;
        bookingAmount: z.ZodOptional<z.ZodNumber>;
        pricingNegotiable: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        expectedPrice?: number | undefined;
        securityDeposit?: number | undefined;
        maintenanceCharges?: number | undefined;
        bookingAmount?: number | undefined;
        pricingNegotiable?: boolean | undefined;
    }, {
        expectedPrice?: number | undefined;
        securityDeposit?: number | undefined;
        maintenanceCharges?: number | undefined;
        bookingAmount?: number | undefined;
        pricingNegotiable?: boolean | undefined;
    }>>;
    photos: z.ZodOptional<z.ZodArray<z.ZodObject<{
        url: z.ZodString;
        publicId: z.ZodOptional<z.ZodString>;
        caption: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }, {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }>, "many">>;
    amenities: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    pgDetails: z.ZodOptional<z.ZodObject<{
        propertySubtype: z.ZodOptional<z.ZodString>;
        gender: z.ZodOptional<z.ZodEnum<["male", "female", "any"]>>;
        food: z.ZodOptional<z.ZodEnum<["veg", "nonveg", "both", "none"]>>;
        foodIncluded: z.ZodOptional<z.ZodBoolean>;
        isAvailable: z.ZodOptional<z.ZodBoolean>;
        noticePeriod: z.ZodOptional<z.ZodNumber>;
        minStay: z.ZodOptional<z.ZodNumber>;
        roomConfigs: z.ZodOptional<z.ZodArray<z.ZodEffects<z.ZodObject<{
            _id: z.ZodOptional<z.ZodString>;
            shareType: z.ZodEnum<["single", "double", "triple", "four", "dormitory", "studio", "other"]>;
            rent: z.ZodNumber;
            depositAmount: z.ZodOptional<z.ZodNumber>;
            totalBeds: z.ZodNumber;
            availableBeds: z.ZodNumber;
            acIncluded: z.ZodOptional<z.ZodBoolean>;
            bathroomType: z.ZodOptional<z.ZodEnum<["attached", "shared", "common-floor"]>>;
        }, "strip", z.ZodTypeAny, {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }, {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }>, {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }, {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
        propertySubtype?: string | undefined;
        gender?: "male" | "female" | "any" | undefined;
        food?: "none" | "veg" | "nonveg" | "both" | undefined;
        foodIncluded?: boolean | undefined;
        isAvailable?: boolean | undefined;
        noticePeriod?: number | undefined;
        minStay?: number | undefined;
        roomConfigs?: {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }[] | undefined;
    }, {
        propertySubtype?: string | undefined;
        gender?: "male" | "female" | "any" | undefined;
        food?: "none" | "veg" | "nonveg" | "both" | undefined;
        foodIncluded?: boolean | undefined;
        isAvailable?: boolean | undefined;
        noticePeriod?: number | undefined;
        minStay?: number | undefined;
        roomConfigs?: {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }[] | undefined;
    }>>;
    residentialDetails: z.ZodOptional<z.ZodObject<{
        carpetAreaSqFt: z.ZodOptional<z.ZodNumber>;
        floorNumber: z.ZodOptional<z.ZodNumber>;
        propertySubtype: z.ZodOptional<z.ZodString>;
        bhk: z.ZodOptional<z.ZodString>;
        bathrooms: z.ZodOptional<z.ZodNumber>;
        furnishingStatus: z.ZodOptional<z.ZodEnum<["unfurnished", "semi_furnished", "fully_furnished"]>>;
    }, "strip", z.ZodTypeAny, {
        propertySubtype?: string | undefined;
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        bhk?: string | undefined;
        bathrooms?: number | undefined;
        furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    }, {
        propertySubtype?: string | undefined;
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        bhk?: string | undefined;
        bathrooms?: number | undefined;
        furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    }>>;
    commercialDetails: z.ZodOptional<z.ZodObject<{
        carpetAreaSqFt: z.ZodOptional<z.ZodNumber>;
        floorNumber: z.ZodOptional<z.ZodNumber>;
        commercialSubtype: z.ZodOptional<z.ZodString>;
        fitoutStatus: z.ZodOptional<z.ZodEnum<["bare_shell", "warm_shell", "fully_furnished_plug_and_play"]>>;
    }, "strip", z.ZodTypeAny, {
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        commercialSubtype?: string | undefined;
        fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    }, {
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        commercialSubtype?: string | undefined;
        fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    description?: string | undefined;
    cityId?: string | undefined;
    areaId?: string | undefined;
    title?: string | undefined;
    address?: string | undefined;
    landmark?: string | undefined;
    postalCode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    contactPhone?: string | undefined;
    contactWhatsapp?: string | undefined;
    contactEmail?: string | undefined;
    preferredContactHours?: string | undefined;
    pricing?: {
        expectedPrice?: number | undefined;
        securityDeposit?: number | undefined;
        maintenanceCharges?: number | undefined;
        bookingAmount?: number | undefined;
        pricingNegotiable?: boolean | undefined;
    } | undefined;
    photos?: {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }[] | undefined;
    amenities?: string[] | undefined;
    pgDetails?: {
        propertySubtype?: string | undefined;
        gender?: "male" | "female" | "any" | undefined;
        food?: "none" | "veg" | "nonveg" | "both" | undefined;
        foodIncluded?: boolean | undefined;
        isAvailable?: boolean | undefined;
        noticePeriod?: number | undefined;
        minStay?: number | undefined;
        roomConfigs?: {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }[] | undefined;
    } | undefined;
    residentialDetails?: {
        propertySubtype?: string | undefined;
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        bhk?: string | undefined;
        bathrooms?: number | undefined;
        furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    } | undefined;
    commercialDetails?: {
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        commercialSubtype?: string | undefined;
        fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    } | undefined;
}, {
    description?: string | undefined;
    cityId?: string | undefined;
    areaId?: string | undefined;
    title?: string | undefined;
    address?: string | undefined;
    landmark?: string | undefined;
    postalCode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    contactPhone?: string | undefined;
    contactWhatsapp?: string | undefined;
    contactEmail?: string | undefined;
    preferredContactHours?: string | undefined;
    pricing?: {
        expectedPrice?: number | undefined;
        securityDeposit?: number | undefined;
        maintenanceCharges?: number | undefined;
        bookingAmount?: number | undefined;
        pricingNegotiable?: boolean | undefined;
    } | undefined;
    photos?: {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }[] | undefined;
    amenities?: string[] | undefined;
    pgDetails?: {
        propertySubtype?: string | undefined;
        gender?: "male" | "female" | "any" | undefined;
        food?: "none" | "veg" | "nonveg" | "both" | undefined;
        foodIncluded?: boolean | undefined;
        isAvailable?: boolean | undefined;
        noticePeriod?: number | undefined;
        minStay?: number | undefined;
        roomConfigs?: {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }[] | undefined;
    } | undefined;
    residentialDetails?: {
        propertySubtype?: string | undefined;
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        bhk?: string | undefined;
        bathrooms?: number | undefined;
        furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    } | undefined;
    commercialDetails?: {
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        commercialSubtype?: string | undefined;
        fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    } | undefined;
}>;
export declare const create: z.ZodEffects<z.ZodObject<{
    description: z.ZodOptional<z.ZodString>;
    purpose: z.ZodEnum<["rent", "sale"]>;
    category: z.ZodEnum<["pg", "residential_rental", "commercial"]>;
    cityId: z.ZodString;
    areaId: z.ZodString;
    title: z.ZodString;
    address: z.ZodString;
    landmark: z.ZodOptional<z.ZodString>;
    postalCode: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    latitude: z.ZodOptional<z.ZodNumber>;
    longitude: z.ZodOptional<z.ZodNumber>;
    contactPhone: z.ZodString;
    contactWhatsapp: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    contactEmail: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    preferredContactHours: z.ZodOptional<z.ZodString>;
    pricing: z.ZodObject<{
        expectedPrice: z.ZodNumber;
        securityDeposit: z.ZodOptional<z.ZodNumber>;
        maintenanceCharges: z.ZodOptional<z.ZodNumber>;
        bookingAmount: z.ZodOptional<z.ZodNumber>;
        pricingNegotiable: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        expectedPrice: number;
        securityDeposit?: number | undefined;
        maintenanceCharges?: number | undefined;
        bookingAmount?: number | undefined;
        pricingNegotiable?: boolean | undefined;
    }, {
        expectedPrice: number;
        securityDeposit?: number | undefined;
        maintenanceCharges?: number | undefined;
        bookingAmount?: number | undefined;
        pricingNegotiable?: boolean | undefined;
    }>;
    photos: z.ZodOptional<z.ZodArray<z.ZodObject<{
        url: z.ZodString;
        publicId: z.ZodOptional<z.ZodString>;
        caption: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }, {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }>, "many">>;
    amenities: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    pgDetails: z.ZodOptional<z.ZodObject<{
        propertySubtype: z.ZodOptional<z.ZodString>;
        gender: z.ZodOptional<z.ZodEnum<["male", "female", "any"]>>;
        food: z.ZodOptional<z.ZodEnum<["veg", "nonveg", "both", "none"]>>;
        foodIncluded: z.ZodOptional<z.ZodBoolean>;
        isAvailable: z.ZodOptional<z.ZodBoolean>;
        noticePeriod: z.ZodOptional<z.ZodNumber>;
        minStay: z.ZodOptional<z.ZodNumber>;
        roomConfigs: z.ZodOptional<z.ZodArray<z.ZodEffects<z.ZodObject<{
            _id: z.ZodOptional<z.ZodString>;
            shareType: z.ZodEnum<["single", "double", "triple", "four", "dormitory", "studio", "other"]>;
            rent: z.ZodNumber;
            depositAmount: z.ZodOptional<z.ZodNumber>;
            totalBeds: z.ZodNumber;
            availableBeds: z.ZodNumber;
            acIncluded: z.ZodOptional<z.ZodBoolean>;
            bathroomType: z.ZodOptional<z.ZodEnum<["attached", "shared", "common-floor"]>>;
        }, "strip", z.ZodTypeAny, {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }, {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }>, {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }, {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
        propertySubtype?: string | undefined;
        gender?: "male" | "female" | "any" | undefined;
        food?: "none" | "veg" | "nonveg" | "both" | undefined;
        foodIncluded?: boolean | undefined;
        isAvailable?: boolean | undefined;
        noticePeriod?: number | undefined;
        minStay?: number | undefined;
        roomConfigs?: {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }[] | undefined;
    }, {
        propertySubtype?: string | undefined;
        gender?: "male" | "female" | "any" | undefined;
        food?: "none" | "veg" | "nonveg" | "both" | undefined;
        foodIncluded?: boolean | undefined;
        isAvailable?: boolean | undefined;
        noticePeriod?: number | undefined;
        minStay?: number | undefined;
        roomConfigs?: {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }[] | undefined;
    }>>;
    residentialDetails: z.ZodOptional<z.ZodObject<{
        carpetAreaSqFt: z.ZodOptional<z.ZodNumber>;
        floorNumber: z.ZodOptional<z.ZodNumber>;
        propertySubtype: z.ZodOptional<z.ZodString>;
        bhk: z.ZodOptional<z.ZodString>;
        bathrooms: z.ZodOptional<z.ZodNumber>;
        furnishingStatus: z.ZodOptional<z.ZodEnum<["unfurnished", "semi_furnished", "fully_furnished"]>>;
    }, "strip", z.ZodTypeAny, {
        propertySubtype?: string | undefined;
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        bhk?: string | undefined;
        bathrooms?: number | undefined;
        furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    }, {
        propertySubtype?: string | undefined;
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        bhk?: string | undefined;
        bathrooms?: number | undefined;
        furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    }>>;
    commercialDetails: z.ZodOptional<z.ZodObject<{
        carpetAreaSqFt: z.ZodOptional<z.ZodNumber>;
        floorNumber: z.ZodOptional<z.ZodNumber>;
        commercialSubtype: z.ZodOptional<z.ZodString>;
        fitoutStatus: z.ZodOptional<z.ZodEnum<["bare_shell", "warm_shell", "fully_furnished_plug_and_play"]>>;
    }, "strip", z.ZodTypeAny, {
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        commercialSubtype?: string | undefined;
        fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    }, {
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        commercialSubtype?: string | undefined;
        fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    }>>;
    owner: z.ZodString;
}, "strict", z.ZodTypeAny, {
    purpose: "rent" | "sale";
    category: "pg" | "residential_rental" | "commercial";
    cityId: string;
    areaId: string;
    title: string;
    address: string;
    contactPhone: string;
    pricing: {
        expectedPrice: number;
        securityDeposit?: number | undefined;
        maintenanceCharges?: number | undefined;
        bookingAmount?: number | undefined;
        pricingNegotiable?: boolean | undefined;
    };
    owner: string;
    description?: string | undefined;
    landmark?: string | undefined;
    postalCode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    contactWhatsapp?: string | undefined;
    contactEmail?: string | undefined;
    preferredContactHours?: string | undefined;
    photos?: {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }[] | undefined;
    amenities?: string[] | undefined;
    pgDetails?: {
        propertySubtype?: string | undefined;
        gender?: "male" | "female" | "any" | undefined;
        food?: "none" | "veg" | "nonveg" | "both" | undefined;
        foodIncluded?: boolean | undefined;
        isAvailable?: boolean | undefined;
        noticePeriod?: number | undefined;
        minStay?: number | undefined;
        roomConfigs?: {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }[] | undefined;
    } | undefined;
    residentialDetails?: {
        propertySubtype?: string | undefined;
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        bhk?: string | undefined;
        bathrooms?: number | undefined;
        furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    } | undefined;
    commercialDetails?: {
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        commercialSubtype?: string | undefined;
        fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    } | undefined;
}, {
    purpose: "rent" | "sale";
    category: "pg" | "residential_rental" | "commercial";
    cityId: string;
    areaId: string;
    title: string;
    address: string;
    contactPhone: string;
    pricing: {
        expectedPrice: number;
        securityDeposit?: number | undefined;
        maintenanceCharges?: number | undefined;
        bookingAmount?: number | undefined;
        pricingNegotiable?: boolean | undefined;
    };
    owner: string;
    description?: string | undefined;
    landmark?: string | undefined;
    postalCode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    contactWhatsapp?: string | undefined;
    contactEmail?: string | undefined;
    preferredContactHours?: string | undefined;
    photos?: {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }[] | undefined;
    amenities?: string[] | undefined;
    pgDetails?: {
        propertySubtype?: string | undefined;
        gender?: "male" | "female" | "any" | undefined;
        food?: "none" | "veg" | "nonveg" | "both" | undefined;
        foodIncluded?: boolean | undefined;
        isAvailable?: boolean | undefined;
        noticePeriod?: number | undefined;
        minStay?: number | undefined;
        roomConfigs?: {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }[] | undefined;
    } | undefined;
    residentialDetails?: {
        propertySubtype?: string | undefined;
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        bhk?: string | undefined;
        bathrooms?: number | undefined;
        furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    } | undefined;
    commercialDetails?: {
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        commercialSubtype?: string | undefined;
        fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    } | undefined;
}>, {
    purpose: "rent" | "sale";
    category: "pg" | "residential_rental" | "commercial";
    cityId: string;
    areaId: string;
    title: string;
    address: string;
    contactPhone: string;
    pricing: {
        expectedPrice: number;
        securityDeposit?: number | undefined;
        maintenanceCharges?: number | undefined;
        bookingAmount?: number | undefined;
        pricingNegotiable?: boolean | undefined;
    };
    owner: string;
    description?: string | undefined;
    landmark?: string | undefined;
    postalCode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    contactWhatsapp?: string | undefined;
    contactEmail?: string | undefined;
    preferredContactHours?: string | undefined;
    photos?: {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }[] | undefined;
    amenities?: string[] | undefined;
    pgDetails?: {
        propertySubtype?: string | undefined;
        gender?: "male" | "female" | "any" | undefined;
        food?: "none" | "veg" | "nonveg" | "both" | undefined;
        foodIncluded?: boolean | undefined;
        isAvailable?: boolean | undefined;
        noticePeriod?: number | undefined;
        minStay?: number | undefined;
        roomConfigs?: {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }[] | undefined;
    } | undefined;
    residentialDetails?: {
        propertySubtype?: string | undefined;
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        bhk?: string | undefined;
        bathrooms?: number | undefined;
        furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    } | undefined;
    commercialDetails?: {
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        commercialSubtype?: string | undefined;
        fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    } | undefined;
}, {
    purpose: "rent" | "sale";
    category: "pg" | "residential_rental" | "commercial";
    cityId: string;
    areaId: string;
    title: string;
    address: string;
    contactPhone: string;
    pricing: {
        expectedPrice: number;
        securityDeposit?: number | undefined;
        maintenanceCharges?: number | undefined;
        bookingAmount?: number | undefined;
        pricingNegotiable?: boolean | undefined;
    };
    owner: string;
    description?: string | undefined;
    landmark?: string | undefined;
    postalCode?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
    contactWhatsapp?: string | undefined;
    contactEmail?: string | undefined;
    preferredContactHours?: string | undefined;
    photos?: {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }[] | undefined;
    amenities?: string[] | undefined;
    pgDetails?: {
        propertySubtype?: string | undefined;
        gender?: "male" | "female" | "any" | undefined;
        food?: "none" | "veg" | "nonveg" | "both" | undefined;
        foodIncluded?: boolean | undefined;
        isAvailable?: boolean | undefined;
        noticePeriod?: number | undefined;
        minStay?: number | undefined;
        roomConfigs?: {
            shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
            rent: number;
            totalBeds: number;
            availableBeds: number;
            _id?: string | undefined;
            depositAmount?: number | undefined;
            acIncluded?: boolean | undefined;
            bathroomType?: "attached" | "shared" | "common-floor" | undefined;
        }[] | undefined;
    } | undefined;
    residentialDetails?: {
        propertySubtype?: string | undefined;
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        bhk?: string | undefined;
        bathrooms?: number | undefined;
        furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
    } | undefined;
    commercialDetails?: {
        carpetAreaSqFt?: number | undefined;
        floorNumber?: number | undefined;
        commercialSubtype?: string | undefined;
        fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
    } | undefined;
}>;
export declare const locationInput: z.ZodObject<{
    name: z.ZodString;
    state: z.ZodOptional<z.ZodString>;
    city: z.ZodOptional<z.ZodString>;
    order: z.ZodNumber;
    isActive: z.ZodBoolean;
    image: z.ZodNullable<z.ZodObject<{
        url: z.ZodString;
        publicId: z.ZodOptional<z.ZodString>;
        caption: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }, {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    }>>;
    version: z.ZodOptional<z.ZodString>;
}, "strict", z.ZodTypeAny, {
    order: number;
    name: string;
    isActive: boolean;
    image: {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    } | null;
    state?: string | undefined;
    city?: string | undefined;
    version?: string | undefined;
}, {
    order: number;
    name: string;
    isActive: boolean;
    image: {
        url: string;
        publicId?: string | undefined;
        caption?: string | undefined;
    } | null;
    state?: string | undefined;
    city?: string | undefined;
    version?: string | undefined;
}>;
export declare const edit: z.ZodObject<{
    version: z.ZodString;
    changes: z.ZodObject<{
        title: z.ZodOptional<z.ZodString>;
        description: z.ZodOptional<z.ZodString>;
        address: z.ZodOptional<z.ZodString>;
        landmark: z.ZodOptional<z.ZodString>;
        postalCode: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        cityId: z.ZodOptional<z.ZodString>;
        areaId: z.ZodOptional<z.ZodString>;
        latitude: z.ZodOptional<z.ZodNumber>;
        longitude: z.ZodOptional<z.ZodNumber>;
        contactPhone: z.ZodOptional<z.ZodString>;
        contactWhatsapp: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        contactEmail: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        preferredContactHours: z.ZodOptional<z.ZodString>;
        pricing: z.ZodOptional<z.ZodObject<{
            expectedPrice: z.ZodOptional<z.ZodNumber>;
            securityDeposit: z.ZodOptional<z.ZodNumber>;
            maintenanceCharges: z.ZodOptional<z.ZodNumber>;
            bookingAmount: z.ZodOptional<z.ZodNumber>;
            pricingNegotiable: z.ZodOptional<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            expectedPrice?: number | undefined;
            securityDeposit?: number | undefined;
            maintenanceCharges?: number | undefined;
            bookingAmount?: number | undefined;
            pricingNegotiable?: boolean | undefined;
        }, {
            expectedPrice?: number | undefined;
            securityDeposit?: number | undefined;
            maintenanceCharges?: number | undefined;
            bookingAmount?: number | undefined;
            pricingNegotiable?: boolean | undefined;
        }>>;
        photos: z.ZodOptional<z.ZodArray<z.ZodObject<{
            url: z.ZodString;
            publicId: z.ZodOptional<z.ZodString>;
            caption: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            url: string;
            publicId?: string | undefined;
            caption?: string | undefined;
        }, {
            url: string;
            publicId?: string | undefined;
            caption?: string | undefined;
        }>, "many">>;
        amenities: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        pgDetails: z.ZodOptional<z.ZodObject<{
            propertySubtype: z.ZodOptional<z.ZodString>;
            gender: z.ZodOptional<z.ZodEnum<["male", "female", "any"]>>;
            food: z.ZodOptional<z.ZodEnum<["veg", "nonveg", "both", "none"]>>;
            foodIncluded: z.ZodOptional<z.ZodBoolean>;
            isAvailable: z.ZodOptional<z.ZodBoolean>;
            noticePeriod: z.ZodOptional<z.ZodNumber>;
            minStay: z.ZodOptional<z.ZodNumber>;
            roomConfigs: z.ZodOptional<z.ZodArray<z.ZodEffects<z.ZodObject<{
                _id: z.ZodOptional<z.ZodString>;
                shareType: z.ZodEnum<["single", "double", "triple", "four", "dormitory", "studio", "other"]>;
                rent: z.ZodNumber;
                depositAmount: z.ZodOptional<z.ZodNumber>;
                totalBeds: z.ZodNumber;
                availableBeds: z.ZodNumber;
                acIncluded: z.ZodOptional<z.ZodBoolean>;
                bathroomType: z.ZodOptional<z.ZodEnum<["attached", "shared", "common-floor"]>>;
            }, "strip", z.ZodTypeAny, {
                shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
                rent: number;
                totalBeds: number;
                availableBeds: number;
                _id?: string | undefined;
                depositAmount?: number | undefined;
                acIncluded?: boolean | undefined;
                bathroomType?: "attached" | "shared" | "common-floor" | undefined;
            }, {
                shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
                rent: number;
                totalBeds: number;
                availableBeds: number;
                _id?: string | undefined;
                depositAmount?: number | undefined;
                acIncluded?: boolean | undefined;
                bathroomType?: "attached" | "shared" | "common-floor" | undefined;
            }>, {
                shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
                rent: number;
                totalBeds: number;
                availableBeds: number;
                _id?: string | undefined;
                depositAmount?: number | undefined;
                acIncluded?: boolean | undefined;
                bathroomType?: "attached" | "shared" | "common-floor" | undefined;
            }, {
                shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
                rent: number;
                totalBeds: number;
                availableBeds: number;
                _id?: string | undefined;
                depositAmount?: number | undefined;
                acIncluded?: boolean | undefined;
                bathroomType?: "attached" | "shared" | "common-floor" | undefined;
            }>, "many">>;
        }, "strip", z.ZodTypeAny, {
            propertySubtype?: string | undefined;
            gender?: "male" | "female" | "any" | undefined;
            food?: "none" | "veg" | "nonveg" | "both" | undefined;
            foodIncluded?: boolean | undefined;
            isAvailable?: boolean | undefined;
            noticePeriod?: number | undefined;
            minStay?: number | undefined;
            roomConfigs?: {
                shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
                rent: number;
                totalBeds: number;
                availableBeds: number;
                _id?: string | undefined;
                depositAmount?: number | undefined;
                acIncluded?: boolean | undefined;
                bathroomType?: "attached" | "shared" | "common-floor" | undefined;
            }[] | undefined;
        }, {
            propertySubtype?: string | undefined;
            gender?: "male" | "female" | "any" | undefined;
            food?: "none" | "veg" | "nonveg" | "both" | undefined;
            foodIncluded?: boolean | undefined;
            isAvailable?: boolean | undefined;
            noticePeriod?: number | undefined;
            minStay?: number | undefined;
            roomConfigs?: {
                shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
                rent: number;
                totalBeds: number;
                availableBeds: number;
                _id?: string | undefined;
                depositAmount?: number | undefined;
                acIncluded?: boolean | undefined;
                bathroomType?: "attached" | "shared" | "common-floor" | undefined;
            }[] | undefined;
        }>>;
        residentialDetails: z.ZodOptional<z.ZodObject<{
            carpetAreaSqFt: z.ZodOptional<z.ZodNumber>;
            floorNumber: z.ZodOptional<z.ZodNumber>;
            propertySubtype: z.ZodOptional<z.ZodString>;
            bhk: z.ZodOptional<z.ZodString>;
            bathrooms: z.ZodOptional<z.ZodNumber>;
            furnishingStatus: z.ZodOptional<z.ZodEnum<["unfurnished", "semi_furnished", "fully_furnished"]>>;
        }, "strip", z.ZodTypeAny, {
            propertySubtype?: string | undefined;
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            bhk?: string | undefined;
            bathrooms?: number | undefined;
            furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
        }, {
            propertySubtype?: string | undefined;
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            bhk?: string | undefined;
            bathrooms?: number | undefined;
            furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
        }>>;
        commercialDetails: z.ZodOptional<z.ZodObject<{
            carpetAreaSqFt: z.ZodOptional<z.ZodNumber>;
            floorNumber: z.ZodOptional<z.ZodNumber>;
            commercialSubtype: z.ZodOptional<z.ZodString>;
            fitoutStatus: z.ZodOptional<z.ZodEnum<["bare_shell", "warm_shell", "fully_furnished_plug_and_play"]>>;
        }, "strip", z.ZodTypeAny, {
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            commercialSubtype?: string | undefined;
            fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
        }, {
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            commercialSubtype?: string | undefined;
            fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
        }>>;
    }, "strict", z.ZodTypeAny, {
        description?: string | undefined;
        cityId?: string | undefined;
        areaId?: string | undefined;
        title?: string | undefined;
        address?: string | undefined;
        landmark?: string | undefined;
        postalCode?: string | undefined;
        latitude?: number | undefined;
        longitude?: number | undefined;
        contactPhone?: string | undefined;
        contactWhatsapp?: string | undefined;
        contactEmail?: string | undefined;
        preferredContactHours?: string | undefined;
        pricing?: {
            expectedPrice?: number | undefined;
            securityDeposit?: number | undefined;
            maintenanceCharges?: number | undefined;
            bookingAmount?: number | undefined;
            pricingNegotiable?: boolean | undefined;
        } | undefined;
        photos?: {
            url: string;
            publicId?: string | undefined;
            caption?: string | undefined;
        }[] | undefined;
        amenities?: string[] | undefined;
        pgDetails?: {
            propertySubtype?: string | undefined;
            gender?: "male" | "female" | "any" | undefined;
            food?: "none" | "veg" | "nonveg" | "both" | undefined;
            foodIncluded?: boolean | undefined;
            isAvailable?: boolean | undefined;
            noticePeriod?: number | undefined;
            minStay?: number | undefined;
            roomConfigs?: {
                shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
                rent: number;
                totalBeds: number;
                availableBeds: number;
                _id?: string | undefined;
                depositAmount?: number | undefined;
                acIncluded?: boolean | undefined;
                bathroomType?: "attached" | "shared" | "common-floor" | undefined;
            }[] | undefined;
        } | undefined;
        residentialDetails?: {
            propertySubtype?: string | undefined;
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            bhk?: string | undefined;
            bathrooms?: number | undefined;
            furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
        } | undefined;
        commercialDetails?: {
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            commercialSubtype?: string | undefined;
            fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
        } | undefined;
    }, {
        description?: string | undefined;
        cityId?: string | undefined;
        areaId?: string | undefined;
        title?: string | undefined;
        address?: string | undefined;
        landmark?: string | undefined;
        postalCode?: string | undefined;
        latitude?: number | undefined;
        longitude?: number | undefined;
        contactPhone?: string | undefined;
        contactWhatsapp?: string | undefined;
        contactEmail?: string | undefined;
        preferredContactHours?: string | undefined;
        pricing?: {
            expectedPrice?: number | undefined;
            securityDeposit?: number | undefined;
            maintenanceCharges?: number | undefined;
            bookingAmount?: number | undefined;
            pricingNegotiable?: boolean | undefined;
        } | undefined;
        photos?: {
            url: string;
            publicId?: string | undefined;
            caption?: string | undefined;
        }[] | undefined;
        amenities?: string[] | undefined;
        pgDetails?: {
            propertySubtype?: string | undefined;
            gender?: "male" | "female" | "any" | undefined;
            food?: "none" | "veg" | "nonveg" | "both" | undefined;
            foodIncluded?: boolean | undefined;
            isAvailable?: boolean | undefined;
            noticePeriod?: number | undefined;
            minStay?: number | undefined;
            roomConfigs?: {
                shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
                rent: number;
                totalBeds: number;
                availableBeds: number;
                _id?: string | undefined;
                depositAmount?: number | undefined;
                acIncluded?: boolean | undefined;
                bathroomType?: "attached" | "shared" | "common-floor" | undefined;
            }[] | undefined;
        } | undefined;
        residentialDetails?: {
            propertySubtype?: string | undefined;
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            bhk?: string | undefined;
            bathrooms?: number | undefined;
            furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
        } | undefined;
        commercialDetails?: {
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            commercialSubtype?: string | undefined;
            fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
        } | undefined;
    }>;
    mode: z.ZodEnum<["save", "propose", "resubmit"]>;
    requestId: z.ZodOptional<z.ZodString>;
    requestVersion: z.ZodOptional<z.ZodString>;
}, "strict", z.ZodTypeAny, {
    version: string;
    changes: {
        description?: string | undefined;
        cityId?: string | undefined;
        areaId?: string | undefined;
        title?: string | undefined;
        address?: string | undefined;
        landmark?: string | undefined;
        postalCode?: string | undefined;
        latitude?: number | undefined;
        longitude?: number | undefined;
        contactPhone?: string | undefined;
        contactWhatsapp?: string | undefined;
        contactEmail?: string | undefined;
        preferredContactHours?: string | undefined;
        pricing?: {
            expectedPrice?: number | undefined;
            securityDeposit?: number | undefined;
            maintenanceCharges?: number | undefined;
            bookingAmount?: number | undefined;
            pricingNegotiable?: boolean | undefined;
        } | undefined;
        photos?: {
            url: string;
            publicId?: string | undefined;
            caption?: string | undefined;
        }[] | undefined;
        amenities?: string[] | undefined;
        pgDetails?: {
            propertySubtype?: string | undefined;
            gender?: "male" | "female" | "any" | undefined;
            food?: "none" | "veg" | "nonveg" | "both" | undefined;
            foodIncluded?: boolean | undefined;
            isAvailable?: boolean | undefined;
            noticePeriod?: number | undefined;
            minStay?: number | undefined;
            roomConfigs?: {
                shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
                rent: number;
                totalBeds: number;
                availableBeds: number;
                _id?: string | undefined;
                depositAmount?: number | undefined;
                acIncluded?: boolean | undefined;
                bathroomType?: "attached" | "shared" | "common-floor" | undefined;
            }[] | undefined;
        } | undefined;
        residentialDetails?: {
            propertySubtype?: string | undefined;
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            bhk?: string | undefined;
            bathrooms?: number | undefined;
            furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
        } | undefined;
        commercialDetails?: {
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            commercialSubtype?: string | undefined;
            fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
        } | undefined;
    };
    mode: "save" | "propose" | "resubmit";
    requestId?: string | undefined;
    requestVersion?: string | undefined;
}, {
    version: string;
    changes: {
        description?: string | undefined;
        cityId?: string | undefined;
        areaId?: string | undefined;
        title?: string | undefined;
        address?: string | undefined;
        landmark?: string | undefined;
        postalCode?: string | undefined;
        latitude?: number | undefined;
        longitude?: number | undefined;
        contactPhone?: string | undefined;
        contactWhatsapp?: string | undefined;
        contactEmail?: string | undefined;
        preferredContactHours?: string | undefined;
        pricing?: {
            expectedPrice?: number | undefined;
            securityDeposit?: number | undefined;
            maintenanceCharges?: number | undefined;
            bookingAmount?: number | undefined;
            pricingNegotiable?: boolean | undefined;
        } | undefined;
        photos?: {
            url: string;
            publicId?: string | undefined;
            caption?: string | undefined;
        }[] | undefined;
        amenities?: string[] | undefined;
        pgDetails?: {
            propertySubtype?: string | undefined;
            gender?: "male" | "female" | "any" | undefined;
            food?: "none" | "veg" | "nonveg" | "both" | undefined;
            foodIncluded?: boolean | undefined;
            isAvailable?: boolean | undefined;
            noticePeriod?: number | undefined;
            minStay?: number | undefined;
            roomConfigs?: {
                shareType: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other";
                rent: number;
                totalBeds: number;
                availableBeds: number;
                _id?: string | undefined;
                depositAmount?: number | undefined;
                acIncluded?: boolean | undefined;
                bathroomType?: "attached" | "shared" | "common-floor" | undefined;
            }[] | undefined;
        } | undefined;
        residentialDetails?: {
            propertySubtype?: string | undefined;
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            bhk?: string | undefined;
            bathrooms?: number | undefined;
            furnishingStatus?: "unfurnished" | "semi_furnished" | "fully_furnished" | undefined;
        } | undefined;
        commercialDetails?: {
            carpetAreaSqFt?: number | undefined;
            floorNumber?: number | undefined;
            commercialSubtype?: string | undefined;
            fitoutStatus?: "bare_shell" | "warm_shell" | "fully_furnished_plug_and_play" | undefined;
        } | undefined;
    };
    mode: "save" | "propose" | "resubmit";
    requestId?: string | undefined;
    requestVersion?: string | undefined;
}>;
export declare const decision: z.ZodEffects<z.ZodObject<{
    version: z.ZodString;
    action: z.ZodEnum<["approved", "rejected", "correction_required", "verify", "unverify", "delete"]>;
    reason: z.ZodDefault<z.ZodString>;
}, "strict", z.ZodTypeAny, {
    version: string;
    action: "delete" | "approved" | "rejected" | "correction_required" | "verify" | "unverify";
    reason: string;
}, {
    version: string;
    action: "delete" | "approved" | "rejected" | "correction_required" | "verify" | "unverify";
    reason?: string | undefined;
}>, {
    version: string;
    action: "delete" | "approved" | "rejected" | "correction_required" | "verify" | "unverify";
    reason: string;
}, {
    version: string;
    action: "delete" | "approved" | "rejected" | "correction_required" | "verify" | "unverify";
    reason?: string | undefined;
}>;
export declare const dataset: z.ZodEnum<["properties", "requests", "cities", "areas", "users"]>;
export type Dataset = z.infer<typeof dataset>;
export declare const filters: z.ZodEffects<z.ZodObject<{
    q: z.ZodOptional<z.ZodString>;
    cityId: z.ZodOptional<z.ZodString>;
    areaId: z.ZodOptional<z.ZodString>;
    owner: z.ZodOptional<z.ZodString>;
    category: z.ZodOptional<z.ZodEnum<["pg", "residential_rental", "commercial"]>>;
    status: z.ZodOptional<z.ZodString>;
    gender: z.ZodOptional<z.ZodEnum<["male", "female", "any"]>>;
    verified: z.ZodOptional<z.ZodEnum<["true", "false"]>>;
    active: z.ZodOptional<z.ZodEnum<["true", "false"]>>;
    role: z.ZodOptional<z.ZodString>;
    sharing: z.ZodOptional<z.ZodEnum<["single", "double", "triple", "four", "dormitory", "studio", "other"]>>;
    amenity: z.ZodOptional<z.ZodString>;
    available: z.ZodOptional<z.ZodEnum<["true", "false"]>>;
    hasPhotos: z.ZodOptional<z.ZodEnum<["true", "false"]>>;
    purpose: z.ZodOptional<z.ZodEnum<["rent", "sale"]>>;
    min: z.ZodOptional<z.ZodNumber>;
    max: z.ZodOptional<z.ZodNumber>;
    from: z.ZodOptional<z.ZodString>;
    to: z.ZodOptional<z.ZodString>;
    sort: z.ZodDefault<z.ZodEnum<["newest", "oldest", "price", "views", "name"]>>;
    page: z.ZodDefault<z.ZodNumber>;
}, "strict", z.ZodTypeAny, {
    sort: "name" | "newest" | "oldest" | "price" | "views";
    page: number;
    status?: string | undefined;
    role?: string | undefined;
    min?: number | undefined;
    purpose?: "rent" | "sale" | undefined;
    category?: "pg" | "residential_rental" | "commercial" | undefined;
    cityId?: string | undefined;
    areaId?: string | undefined;
    gender?: "male" | "female" | "any" | undefined;
    owner?: string | undefined;
    q?: string | undefined;
    verified?: "true" | "false" | undefined;
    active?: "true" | "false" | undefined;
    sharing?: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other" | undefined;
    amenity?: string | undefined;
    available?: "true" | "false" | undefined;
    hasPhotos?: "true" | "false" | undefined;
    max?: number | undefined;
    from?: string | undefined;
    to?: string | undefined;
}, {
    sort?: "name" | "newest" | "oldest" | "price" | "views" | undefined;
    status?: string | undefined;
    role?: string | undefined;
    min?: number | undefined;
    purpose?: "rent" | "sale" | undefined;
    category?: "pg" | "residential_rental" | "commercial" | undefined;
    cityId?: string | undefined;
    areaId?: string | undefined;
    gender?: "male" | "female" | "any" | undefined;
    owner?: string | undefined;
    q?: string | undefined;
    verified?: "true" | "false" | undefined;
    active?: "true" | "false" | undefined;
    sharing?: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other" | undefined;
    amenity?: string | undefined;
    available?: "true" | "false" | undefined;
    hasPhotos?: "true" | "false" | undefined;
    max?: number | undefined;
    from?: string | undefined;
    to?: string | undefined;
    page?: number | undefined;
}>, {
    sort: "name" | "newest" | "oldest" | "price" | "views";
    page: number;
    status?: string | undefined;
    role?: string | undefined;
    min?: number | undefined;
    purpose?: "rent" | "sale" | undefined;
    category?: "pg" | "residential_rental" | "commercial" | undefined;
    cityId?: string | undefined;
    areaId?: string | undefined;
    gender?: "male" | "female" | "any" | undefined;
    owner?: string | undefined;
    q?: string | undefined;
    verified?: "true" | "false" | undefined;
    active?: "true" | "false" | undefined;
    sharing?: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other" | undefined;
    amenity?: string | undefined;
    available?: "true" | "false" | undefined;
    hasPhotos?: "true" | "false" | undefined;
    max?: number | undefined;
    from?: string | undefined;
    to?: string | undefined;
}, {
    sort?: "name" | "newest" | "oldest" | "price" | "views" | undefined;
    status?: string | undefined;
    role?: string | undefined;
    min?: number | undefined;
    purpose?: "rent" | "sale" | undefined;
    category?: "pg" | "residential_rental" | "commercial" | undefined;
    cityId?: string | undefined;
    areaId?: string | undefined;
    gender?: "male" | "female" | "any" | undefined;
    owner?: string | undefined;
    q?: string | undefined;
    verified?: "true" | "false" | undefined;
    active?: "true" | "false" | undefined;
    sharing?: "single" | "double" | "triple" | "four" | "dormitory" | "studio" | "other" | undefined;
    amenity?: string | undefined;
    available?: "true" | "false" | undefined;
    hasPhotos?: "true" | "false" | undefined;
    max?: number | undefined;
    from?: string | undefined;
    to?: string | undefined;
    page?: number | undefined;
}>;
export type Filters = z.infer<typeof filters>;
