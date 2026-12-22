import { z } from 'zod';
export declare const PROPERTY_GENDER_VALUES: readonly ["MALE", "FEMALE", "CO_ED"];
export declare const propertyRulesSchema: z.ZodObject<{
    noticePeriodDays: z.ZodDefault<z.ZodNumber>;
    lockInMonths: z.ZodDefault<z.ZodNumber>;
    gateCurfew: z.ZodOptional<z.ZodString>;
    visitorsAllowed: z.ZodDefault<z.ZodBoolean>;
    smokingAllowed: z.ZodDefault<z.ZodBoolean>;
    drinkingAllowed: z.ZodDefault<z.ZodBoolean>;
    petsAllowed: z.ZodDefault<z.ZodBoolean>;
    cookingAllowed: z.ZodDefault<z.ZodBoolean>;
    nonVegAllowed: z.ZodDefault<z.ZodBoolean>;
    securityDepositMonths: z.ZodDefault<z.ZodNumber>;
    customRules: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    smokingAllowed: boolean;
    petsAllowed: boolean;
    cookingAllowed: boolean;
    nonVegAllowed: boolean;
    noticePeriodDays: number;
    lockInMonths: number;
    visitorsAllowed: boolean;
    drinkingAllowed: boolean;
    securityDepositMonths: number;
    customRules: string[];
    gateCurfew?: string | undefined;
}, {
    smokingAllowed?: boolean | undefined;
    petsAllowed?: boolean | undefined;
    cookingAllowed?: boolean | undefined;
    nonVegAllowed?: boolean | undefined;
    noticePeriodDays?: number | undefined;
    lockInMonths?: number | undefined;
    gateCurfew?: string | undefined;
    visitorsAllowed?: boolean | undefined;
    drinkingAllowed?: boolean | undefined;
    securityDepositMonths?: number | undefined;
    customRules?: string[] | undefined;
}>;
export type PropertyRulesDto = z.infer<typeof propertyRulesSchema>;
export declare const foodSettingsSchema: z.ZodObject<{
    included: z.ZodDefault<z.ZodBoolean>;
    type: z.ZodDefault<z.ZodEnum<["VEG", "NON_VEG", "BOTH", "NONE"]>>;
    monthlyChargePaise: z.ZodDefault<z.ZodNumber>;
    notes: z.ZodOptional<z.ZodString>;
    timings: z.ZodDefault<z.ZodObject<{
        breakfast: z.ZodDefault<z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            start: z.ZodDefault<z.ZodString>;
            end: z.ZodDefault<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            end: string;
            enabled: boolean;
            start: string;
        }, {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        }>>;
        lunch: z.ZodDefault<z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            start: z.ZodDefault<z.ZodString>;
            end: z.ZodDefault<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            end: string;
            enabled: boolean;
            start: string;
        }, {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        }>>;
        snacks: z.ZodDefault<z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            start: z.ZodDefault<z.ZodString>;
            end: z.ZodDefault<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            end: string;
            enabled: boolean;
            start: string;
        }, {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        }>>;
        dinner: z.ZodDefault<z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            start: z.ZodDefault<z.ZodString>;
            end: z.ZodDefault<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            end: string;
            enabled: boolean;
            start: string;
        }, {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        breakfast: {
            end: string;
            enabled: boolean;
            start: string;
        };
        lunch: {
            end: string;
            enabled: boolean;
            start: string;
        };
        dinner: {
            end: string;
            enabled: boolean;
            start: string;
        };
        snacks: {
            end: string;
            enabled: boolean;
            start: string;
        };
    }, {
        breakfast?: {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        } | undefined;
        lunch?: {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        } | undefined;
        dinner?: {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        } | undefined;
        snacks?: {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        } | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    type: "VEG" | "NON_VEG" | "BOTH" | "NONE";
    included: boolean;
    monthlyChargePaise: number;
    timings: {
        breakfast: {
            end: string;
            enabled: boolean;
            start: string;
        };
        lunch: {
            end: string;
            enabled: boolean;
            start: string;
        };
        dinner: {
            end: string;
            enabled: boolean;
            start: string;
        };
        snacks: {
            end: string;
            enabled: boolean;
            start: string;
        };
    };
    notes?: string | undefined;
}, {
    type?: "VEG" | "NON_VEG" | "BOTH" | "NONE" | undefined;
    included?: boolean | undefined;
    monthlyChargePaise?: number | undefined;
    notes?: string | undefined;
    timings?: {
        breakfast?: {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        } | undefined;
        lunch?: {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        } | undefined;
        dinner?: {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        } | undefined;
        snacks?: {
            end?: string | undefined;
            enabled?: boolean | undefined;
            start?: string | undefined;
        } | undefined;
    } | undefined;
}>;
export type FoodSettingsDto = z.infer<typeof foodSettingsSchema>;
export declare const listingSlugSchema: z.ZodString;
export declare const websiteSchema: z.ZodObject<{
    displayName: z.ZodOptional<z.ZodString>;
    logo: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    location: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    operatingYears: z.ZodOptional<z.ZodNumber>;
    ownerBio: z.ZodOptional<z.ZodString>;
    services: z.ZodOptional<z.ZodString>;
    furnishing: z.ZodOptional<z.ZodEnum<["Furnished", "Semi Furnished", "Unfurnished", ""]>>;
    area: z.ZodOptional<z.ZodNumber>;
    showGender: z.ZodOptional<z.ZodBoolean>;
    parking: z.ZodOptional<z.ZodBoolean>;
    foodAvailable: z.ZodOptional<z.ZodBoolean>;
    foodIncluded: z.ZodOptional<z.ZodBoolean>;
    electricityIncluded: z.ZodOptional<z.ZodBoolean>;
    curfew: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    rules: z.ZodOptional<z.ZodString>;
    depositDays: z.ZodOptional<z.ZodNumber>;
    noticeDays: z.ZodOptional<z.ZodNumber>;
    lockInMonths: z.ZodOptional<z.ZodNumber>;
    token: z.ZodOptional<z.ZodNumber>;
    maintenance: z.ZodOptional<z.ZodNumber>;
    frequency: z.ZodOptional<z.ZodEnum<["Monthly", "Quarterly", "Half-yearly", "Yearly"]>>;
    plans: z.ZodOptional<z.ZodArray<z.ZodObject<{
        months: z.ZodNumber;
        rent: z.ZodNumber;
        deposit: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        rent: number;
        months: number;
        deposit?: number | undefined;
    }, {
        rent: number;
        months: number;
        deposit?: number | undefined;
    }>, "many">>;
    facebook: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    instagram: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    twitter: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    google: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    youtube: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    email: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    metaTitle: z.ZodOptional<z.ZodString>;
    metaDescription: z.ZodOptional<z.ZodString>;
    keywords: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    email?: string | undefined;
    facebook?: string | undefined;
    twitter?: string | undefined;
    instagram?: string | undefined;
    youtube?: string | undefined;
    parking?: boolean | undefined;
    foodIncluded?: boolean | undefined;
    area?: number | undefined;
    location?: string | undefined;
    logo?: string | undefined;
    rules?: string | undefined;
    lockInMonths?: number | undefined;
    displayName?: string | undefined;
    operatingYears?: number | undefined;
    ownerBio?: string | undefined;
    services?: string | undefined;
    furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
    showGender?: boolean | undefined;
    foodAvailable?: boolean | undefined;
    electricityIncluded?: boolean | undefined;
    curfew?: string | undefined;
    depositDays?: number | undefined;
    noticeDays?: number | undefined;
    token?: number | undefined;
    maintenance?: number | undefined;
    frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
    plans?: {
        rent: number;
        months: number;
        deposit?: number | undefined;
    }[] | undefined;
    google?: string | undefined;
    metaTitle?: string | undefined;
    metaDescription?: string | undefined;
    keywords?: string | undefined;
}, {
    email?: string | undefined;
    facebook?: string | undefined;
    twitter?: string | undefined;
    instagram?: string | undefined;
    youtube?: string | undefined;
    parking?: boolean | undefined;
    foodIncluded?: boolean | undefined;
    area?: number | undefined;
    location?: string | undefined;
    logo?: string | undefined;
    rules?: string | undefined;
    lockInMonths?: number | undefined;
    displayName?: string | undefined;
    operatingYears?: number | undefined;
    ownerBio?: string | undefined;
    services?: string | undefined;
    furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
    showGender?: boolean | undefined;
    foodAvailable?: boolean | undefined;
    electricityIncluded?: boolean | undefined;
    curfew?: string | undefined;
    depositDays?: number | undefined;
    noticeDays?: number | undefined;
    token?: number | undefined;
    maintenance?: number | undefined;
    frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
    plans?: {
        rent: number;
        months: number;
        deposit?: number | undefined;
    }[] | undefined;
    google?: string | undefined;
    metaTitle?: string | undefined;
    metaDescription?: string | undefined;
    keywords?: string | undefined;
}>;
export declare const listingConfigSchema: z.ZodObject<{
    website: z.ZodOptional<z.ZodObject<{
        displayName: z.ZodOptional<z.ZodString>;
        logo: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        location: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        operatingYears: z.ZodOptional<z.ZodNumber>;
        ownerBio: z.ZodOptional<z.ZodString>;
        services: z.ZodOptional<z.ZodString>;
        furnishing: z.ZodOptional<z.ZodEnum<["Furnished", "Semi Furnished", "Unfurnished", ""]>>;
        area: z.ZodOptional<z.ZodNumber>;
        showGender: z.ZodOptional<z.ZodBoolean>;
        parking: z.ZodOptional<z.ZodBoolean>;
        foodAvailable: z.ZodOptional<z.ZodBoolean>;
        foodIncluded: z.ZodOptional<z.ZodBoolean>;
        electricityIncluded: z.ZodOptional<z.ZodBoolean>;
        curfew: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        rules: z.ZodOptional<z.ZodString>;
        depositDays: z.ZodOptional<z.ZodNumber>;
        noticeDays: z.ZodOptional<z.ZodNumber>;
        lockInMonths: z.ZodOptional<z.ZodNumber>;
        token: z.ZodOptional<z.ZodNumber>;
        maintenance: z.ZodOptional<z.ZodNumber>;
        frequency: z.ZodOptional<z.ZodEnum<["Monthly", "Quarterly", "Half-yearly", "Yearly"]>>;
        plans: z.ZodOptional<z.ZodArray<z.ZodObject<{
            months: z.ZodNumber;
            rent: z.ZodNumber;
            deposit: z.ZodOptional<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            rent: number;
            months: number;
            deposit?: number | undefined;
        }, {
            rent: number;
            months: number;
            deposit?: number | undefined;
        }>, "many">>;
        facebook: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        instagram: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        twitter: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        google: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        youtube: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        email: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        metaTitle: z.ZodOptional<z.ZodString>;
        metaDescription: z.ZodOptional<z.ZodString>;
        keywords: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        email?: string | undefined;
        facebook?: string | undefined;
        twitter?: string | undefined;
        instagram?: string | undefined;
        youtube?: string | undefined;
        parking?: boolean | undefined;
        foodIncluded?: boolean | undefined;
        area?: number | undefined;
        location?: string | undefined;
        logo?: string | undefined;
        rules?: string | undefined;
        lockInMonths?: number | undefined;
        displayName?: string | undefined;
        operatingYears?: number | undefined;
        ownerBio?: string | undefined;
        services?: string | undefined;
        furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
        showGender?: boolean | undefined;
        foodAvailable?: boolean | undefined;
        electricityIncluded?: boolean | undefined;
        curfew?: string | undefined;
        depositDays?: number | undefined;
        noticeDays?: number | undefined;
        token?: number | undefined;
        maintenance?: number | undefined;
        frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
        plans?: {
            rent: number;
            months: number;
            deposit?: number | undefined;
        }[] | undefined;
        google?: string | undefined;
        metaTitle?: string | undefined;
        metaDescription?: string | undefined;
        keywords?: string | undefined;
    }, {
        email?: string | undefined;
        facebook?: string | undefined;
        twitter?: string | undefined;
        instagram?: string | undefined;
        youtube?: string | undefined;
        parking?: boolean | undefined;
        foodIncluded?: boolean | undefined;
        area?: number | undefined;
        location?: string | undefined;
        logo?: string | undefined;
        rules?: string | undefined;
        lockInMonths?: number | undefined;
        displayName?: string | undefined;
        operatingYears?: number | undefined;
        ownerBio?: string | undefined;
        services?: string | undefined;
        furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
        showGender?: boolean | undefined;
        foodAvailable?: boolean | undefined;
        electricityIncluded?: boolean | undefined;
        curfew?: string | undefined;
        depositDays?: number | undefined;
        noticeDays?: number | undefined;
        token?: number | undefined;
        maintenance?: number | undefined;
        frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
        plans?: {
            rent: number;
            months: number;
            deposit?: number | undefined;
        }[] | undefined;
        google?: string | undefined;
        metaTitle?: string | undefined;
        metaDescription?: string | undefined;
        keywords?: string | undefined;
    }>>;
    headline: z.ZodOptional<z.ZodString>;
    highlights: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    preferredTenants: z.ZodDefault<z.ZodArray<z.ZodEnum<["STUDENTS", "WORKING_PROFESSIONALS", "FAMILIES", "ANY"]>, "many">>;
    sharingLabels: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    startingRentPaise: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    showContactPhone: z.ZodDefault<z.ZodBoolean>;
    whatsappNumber: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    physicalToursEnabled: z.ZodDefault<z.ZodBoolean>;
    videoToursEnabled: z.ZodDefault<z.ZodBoolean>;
    videoTourUrl: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
    nearbyLandmarks: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    wishlistsCount: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    preferredTenants: ("STUDENTS" | "WORKING_PROFESSIONALS" | "FAMILIES" | "ANY")[];
    highlights: string[];
    sharingLabels: string[];
    showContactPhone: boolean;
    physicalToursEnabled: boolean;
    videoToursEnabled: boolean;
    nearbyLandmarks: string[];
    wishlistsCount: number;
    website?: {
        email?: string | undefined;
        facebook?: string | undefined;
        twitter?: string | undefined;
        instagram?: string | undefined;
        youtube?: string | undefined;
        parking?: boolean | undefined;
        foodIncluded?: boolean | undefined;
        area?: number | undefined;
        location?: string | undefined;
        logo?: string | undefined;
        rules?: string | undefined;
        lockInMonths?: number | undefined;
        displayName?: string | undefined;
        operatingYears?: number | undefined;
        ownerBio?: string | undefined;
        services?: string | undefined;
        furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
        showGender?: boolean | undefined;
        foodAvailable?: boolean | undefined;
        electricityIncluded?: boolean | undefined;
        curfew?: string | undefined;
        depositDays?: number | undefined;
        noticeDays?: number | undefined;
        token?: number | undefined;
        maintenance?: number | undefined;
        frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
        plans?: {
            rent: number;
            months: number;
            deposit?: number | undefined;
        }[] | undefined;
        google?: string | undefined;
        metaTitle?: string | undefined;
        metaDescription?: string | undefined;
        keywords?: string | undefined;
    } | undefined;
    headline?: string | undefined;
    startingRentPaise?: number | null | undefined;
    whatsappNumber?: string | undefined;
    videoTourUrl?: string | undefined;
}, {
    website?: {
        email?: string | undefined;
        facebook?: string | undefined;
        twitter?: string | undefined;
        instagram?: string | undefined;
        youtube?: string | undefined;
        parking?: boolean | undefined;
        foodIncluded?: boolean | undefined;
        area?: number | undefined;
        location?: string | undefined;
        logo?: string | undefined;
        rules?: string | undefined;
        lockInMonths?: number | undefined;
        displayName?: string | undefined;
        operatingYears?: number | undefined;
        ownerBio?: string | undefined;
        services?: string | undefined;
        furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
        showGender?: boolean | undefined;
        foodAvailable?: boolean | undefined;
        electricityIncluded?: boolean | undefined;
        curfew?: string | undefined;
        depositDays?: number | undefined;
        noticeDays?: number | undefined;
        token?: number | undefined;
        maintenance?: number | undefined;
        frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
        plans?: {
            rent: number;
            months: number;
            deposit?: number | undefined;
        }[] | undefined;
        google?: string | undefined;
        metaTitle?: string | undefined;
        metaDescription?: string | undefined;
        keywords?: string | undefined;
    } | undefined;
    preferredTenants?: ("STUDENTS" | "WORKING_PROFESSIONALS" | "FAMILIES" | "ANY")[] | undefined;
    headline?: string | undefined;
    highlights?: string[] | undefined;
    sharingLabels?: string[] | undefined;
    startingRentPaise?: number | null | undefined;
    showContactPhone?: boolean | undefined;
    whatsappNumber?: string | undefined;
    physicalToursEnabled?: boolean | undefined;
    videoToursEnabled?: boolean | undefined;
    videoTourUrl?: string | undefined;
    nearbyLandmarks?: string[] | undefined;
    wishlistsCount?: number | undefined;
}>;
export type ListingConfigDto = z.infer<typeof listingConfigSchema>;
export declare const savePropertyListingSchema: z.ZodObject<{
    isListedPublicly: z.ZodBoolean;
    listingSlug: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    description: z.ZodOptional<z.ZodString>;
    gender: z.ZodOptional<z.ZodEnum<["MALE", "FEMALE", "CO_ED"]>>;
    amenities: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    images: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    coverImage: z.ZodUnion<[z.ZodOptional<z.ZodNullable<z.ZodString>>, z.ZodLiteral<"">]>;
    contactPhone: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    rules: z.ZodOptional<z.ZodObject<{
        noticePeriodDays: z.ZodDefault<z.ZodNumber>;
        lockInMonths: z.ZodDefault<z.ZodNumber>;
        gateCurfew: z.ZodOptional<z.ZodString>;
        visitorsAllowed: z.ZodDefault<z.ZodBoolean>;
        smokingAllowed: z.ZodDefault<z.ZodBoolean>;
        drinkingAllowed: z.ZodDefault<z.ZodBoolean>;
        petsAllowed: z.ZodDefault<z.ZodBoolean>;
        cookingAllowed: z.ZodDefault<z.ZodBoolean>;
        nonVegAllowed: z.ZodDefault<z.ZodBoolean>;
        securityDepositMonths: z.ZodDefault<z.ZodNumber>;
        customRules: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        smokingAllowed: boolean;
        petsAllowed: boolean;
        cookingAllowed: boolean;
        nonVegAllowed: boolean;
        noticePeriodDays: number;
        lockInMonths: number;
        visitorsAllowed: boolean;
        drinkingAllowed: boolean;
        securityDepositMonths: number;
        customRules: string[];
        gateCurfew?: string | undefined;
    }, {
        smokingAllowed?: boolean | undefined;
        petsAllowed?: boolean | undefined;
        cookingAllowed?: boolean | undefined;
        nonVegAllowed?: boolean | undefined;
        noticePeriodDays?: number | undefined;
        lockInMonths?: number | undefined;
        gateCurfew?: string | undefined;
        visitorsAllowed?: boolean | undefined;
        drinkingAllowed?: boolean | undefined;
        securityDepositMonths?: number | undefined;
        customRules?: string[] | undefined;
    }>>;
    listingConfig: z.ZodObject<{
        website: z.ZodOptional<z.ZodObject<{
            displayName: z.ZodOptional<z.ZodString>;
            logo: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
            location: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
            operatingYears: z.ZodOptional<z.ZodNumber>;
            ownerBio: z.ZodOptional<z.ZodString>;
            services: z.ZodOptional<z.ZodString>;
            furnishing: z.ZodOptional<z.ZodEnum<["Furnished", "Semi Furnished", "Unfurnished", ""]>>;
            area: z.ZodOptional<z.ZodNumber>;
            showGender: z.ZodOptional<z.ZodBoolean>;
            parking: z.ZodOptional<z.ZodBoolean>;
            foodAvailable: z.ZodOptional<z.ZodBoolean>;
            foodIncluded: z.ZodOptional<z.ZodBoolean>;
            electricityIncluded: z.ZodOptional<z.ZodBoolean>;
            curfew: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
            rules: z.ZodOptional<z.ZodString>;
            depositDays: z.ZodOptional<z.ZodNumber>;
            noticeDays: z.ZodOptional<z.ZodNumber>;
            lockInMonths: z.ZodOptional<z.ZodNumber>;
            token: z.ZodOptional<z.ZodNumber>;
            maintenance: z.ZodOptional<z.ZodNumber>;
            frequency: z.ZodOptional<z.ZodEnum<["Monthly", "Quarterly", "Half-yearly", "Yearly"]>>;
            plans: z.ZodOptional<z.ZodArray<z.ZodObject<{
                months: z.ZodNumber;
                rent: z.ZodNumber;
                deposit: z.ZodOptional<z.ZodNumber>;
            }, "strip", z.ZodTypeAny, {
                rent: number;
                months: number;
                deposit?: number | undefined;
            }, {
                rent: number;
                months: number;
                deposit?: number | undefined;
            }>, "many">>;
            facebook: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
            instagram: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
            twitter: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
            google: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
            youtube: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
            email: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
            metaTitle: z.ZodOptional<z.ZodString>;
            metaDescription: z.ZodOptional<z.ZodString>;
            keywords: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            email?: string | undefined;
            facebook?: string | undefined;
            twitter?: string | undefined;
            instagram?: string | undefined;
            youtube?: string | undefined;
            parking?: boolean | undefined;
            foodIncluded?: boolean | undefined;
            area?: number | undefined;
            location?: string | undefined;
            logo?: string | undefined;
            rules?: string | undefined;
            lockInMonths?: number | undefined;
            displayName?: string | undefined;
            operatingYears?: number | undefined;
            ownerBio?: string | undefined;
            services?: string | undefined;
            furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
            showGender?: boolean | undefined;
            foodAvailable?: boolean | undefined;
            electricityIncluded?: boolean | undefined;
            curfew?: string | undefined;
            depositDays?: number | undefined;
            noticeDays?: number | undefined;
            token?: number | undefined;
            maintenance?: number | undefined;
            frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
            plans?: {
                rent: number;
                months: number;
                deposit?: number | undefined;
            }[] | undefined;
            google?: string | undefined;
            metaTitle?: string | undefined;
            metaDescription?: string | undefined;
            keywords?: string | undefined;
        }, {
            email?: string | undefined;
            facebook?: string | undefined;
            twitter?: string | undefined;
            instagram?: string | undefined;
            youtube?: string | undefined;
            parking?: boolean | undefined;
            foodIncluded?: boolean | undefined;
            area?: number | undefined;
            location?: string | undefined;
            logo?: string | undefined;
            rules?: string | undefined;
            lockInMonths?: number | undefined;
            displayName?: string | undefined;
            operatingYears?: number | undefined;
            ownerBio?: string | undefined;
            services?: string | undefined;
            furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
            showGender?: boolean | undefined;
            foodAvailable?: boolean | undefined;
            electricityIncluded?: boolean | undefined;
            curfew?: string | undefined;
            depositDays?: number | undefined;
            noticeDays?: number | undefined;
            token?: number | undefined;
            maintenance?: number | undefined;
            frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
            plans?: {
                rent: number;
                months: number;
                deposit?: number | undefined;
            }[] | undefined;
            google?: string | undefined;
            metaTitle?: string | undefined;
            metaDescription?: string | undefined;
            keywords?: string | undefined;
        }>>;
        headline: z.ZodOptional<z.ZodString>;
        highlights: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        preferredTenants: z.ZodDefault<z.ZodArray<z.ZodEnum<["STUDENTS", "WORKING_PROFESSIONALS", "FAMILIES", "ANY"]>, "many">>;
        sharingLabels: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        startingRentPaise: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
        showContactPhone: z.ZodDefault<z.ZodBoolean>;
        whatsappNumber: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        physicalToursEnabled: z.ZodDefault<z.ZodBoolean>;
        videoToursEnabled: z.ZodDefault<z.ZodBoolean>;
        videoTourUrl: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>>;
        nearbyLandmarks: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        wishlistsCount: z.ZodDefault<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        preferredTenants: ("STUDENTS" | "WORKING_PROFESSIONALS" | "FAMILIES" | "ANY")[];
        highlights: string[];
        sharingLabels: string[];
        showContactPhone: boolean;
        physicalToursEnabled: boolean;
        videoToursEnabled: boolean;
        nearbyLandmarks: string[];
        wishlistsCount: number;
        website?: {
            email?: string | undefined;
            facebook?: string | undefined;
            twitter?: string | undefined;
            instagram?: string | undefined;
            youtube?: string | undefined;
            parking?: boolean | undefined;
            foodIncluded?: boolean | undefined;
            area?: number | undefined;
            location?: string | undefined;
            logo?: string | undefined;
            rules?: string | undefined;
            lockInMonths?: number | undefined;
            displayName?: string | undefined;
            operatingYears?: number | undefined;
            ownerBio?: string | undefined;
            services?: string | undefined;
            furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
            showGender?: boolean | undefined;
            foodAvailable?: boolean | undefined;
            electricityIncluded?: boolean | undefined;
            curfew?: string | undefined;
            depositDays?: number | undefined;
            noticeDays?: number | undefined;
            token?: number | undefined;
            maintenance?: number | undefined;
            frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
            plans?: {
                rent: number;
                months: number;
                deposit?: number | undefined;
            }[] | undefined;
            google?: string | undefined;
            metaTitle?: string | undefined;
            metaDescription?: string | undefined;
            keywords?: string | undefined;
        } | undefined;
        headline?: string | undefined;
        startingRentPaise?: number | null | undefined;
        whatsappNumber?: string | undefined;
        videoTourUrl?: string | undefined;
    }, {
        website?: {
            email?: string | undefined;
            facebook?: string | undefined;
            twitter?: string | undefined;
            instagram?: string | undefined;
            youtube?: string | undefined;
            parking?: boolean | undefined;
            foodIncluded?: boolean | undefined;
            area?: number | undefined;
            location?: string | undefined;
            logo?: string | undefined;
            rules?: string | undefined;
            lockInMonths?: number | undefined;
            displayName?: string | undefined;
            operatingYears?: number | undefined;
            ownerBio?: string | undefined;
            services?: string | undefined;
            furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
            showGender?: boolean | undefined;
            foodAvailable?: boolean | undefined;
            electricityIncluded?: boolean | undefined;
            curfew?: string | undefined;
            depositDays?: number | undefined;
            noticeDays?: number | undefined;
            token?: number | undefined;
            maintenance?: number | undefined;
            frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
            plans?: {
                rent: number;
                months: number;
                deposit?: number | undefined;
            }[] | undefined;
            google?: string | undefined;
            metaTitle?: string | undefined;
            metaDescription?: string | undefined;
            keywords?: string | undefined;
        } | undefined;
        preferredTenants?: ("STUDENTS" | "WORKING_PROFESSIONALS" | "FAMILIES" | "ANY")[] | undefined;
        headline?: string | undefined;
        highlights?: string[] | undefined;
        sharingLabels?: string[] | undefined;
        startingRentPaise?: number | null | undefined;
        showContactPhone?: boolean | undefined;
        whatsappNumber?: string | undefined;
        physicalToursEnabled?: boolean | undefined;
        videoToursEnabled?: boolean | undefined;
        videoTourUrl?: string | undefined;
        nearbyLandmarks?: string[] | undefined;
        wishlistsCount?: number | undefined;
    }>;
    roomPublishStates: z.ZodOptional<z.ZodArray<z.ZodObject<{
        roomId: z.ZodString;
        isPublished: z.ZodBoolean;
    }, "strip", z.ZodTypeAny, {
        isPublished: boolean;
        roomId: string;
    }, {
        isPublished: boolean;
        roomId: string;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    isListedPublicly: boolean;
    listingConfig: {
        preferredTenants: ("STUDENTS" | "WORKING_PROFESSIONALS" | "FAMILIES" | "ANY")[];
        highlights: string[];
        sharingLabels: string[];
        showContactPhone: boolean;
        physicalToursEnabled: boolean;
        videoToursEnabled: boolean;
        nearbyLandmarks: string[];
        wishlistsCount: number;
        website?: {
            email?: string | undefined;
            facebook?: string | undefined;
            twitter?: string | undefined;
            instagram?: string | undefined;
            youtube?: string | undefined;
            parking?: boolean | undefined;
            foodIncluded?: boolean | undefined;
            area?: number | undefined;
            location?: string | undefined;
            logo?: string | undefined;
            rules?: string | undefined;
            lockInMonths?: number | undefined;
            displayName?: string | undefined;
            operatingYears?: number | undefined;
            ownerBio?: string | undefined;
            services?: string | undefined;
            furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
            showGender?: boolean | undefined;
            foodAvailable?: boolean | undefined;
            electricityIncluded?: boolean | undefined;
            curfew?: string | undefined;
            depositDays?: number | undefined;
            noticeDays?: number | undefined;
            token?: number | undefined;
            maintenance?: number | undefined;
            frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
            plans?: {
                rent: number;
                months: number;
                deposit?: number | undefined;
            }[] | undefined;
            google?: string | undefined;
            metaTitle?: string | undefined;
            metaDescription?: string | undefined;
            keywords?: string | undefined;
        } | undefined;
        headline?: string | undefined;
        startingRentPaise?: number | null | undefined;
        whatsappNumber?: string | undefined;
        videoTourUrl?: string | undefined;
    };
    description?: string | undefined;
    gender?: "MALE" | "FEMALE" | "CO_ED" | undefined;
    contactPhone?: string | undefined;
    amenities?: string[] | undefined;
    images?: string[] | undefined;
    coverImage?: string | null | undefined;
    rules?: {
        smokingAllowed: boolean;
        petsAllowed: boolean;
        cookingAllowed: boolean;
        nonVegAllowed: boolean;
        noticePeriodDays: number;
        lockInMonths: number;
        visitorsAllowed: boolean;
        drinkingAllowed: boolean;
        securityDepositMonths: number;
        customRules: string[];
        gateCurfew?: string | undefined;
    } | undefined;
    listingSlug?: string | undefined;
    roomPublishStates?: {
        isPublished: boolean;
        roomId: string;
    }[] | undefined;
}, {
    isListedPublicly: boolean;
    listingConfig: {
        website?: {
            email?: string | undefined;
            facebook?: string | undefined;
            twitter?: string | undefined;
            instagram?: string | undefined;
            youtube?: string | undefined;
            parking?: boolean | undefined;
            foodIncluded?: boolean | undefined;
            area?: number | undefined;
            location?: string | undefined;
            logo?: string | undefined;
            rules?: string | undefined;
            lockInMonths?: number | undefined;
            displayName?: string | undefined;
            operatingYears?: number | undefined;
            ownerBio?: string | undefined;
            services?: string | undefined;
            furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
            showGender?: boolean | undefined;
            foodAvailable?: boolean | undefined;
            electricityIncluded?: boolean | undefined;
            curfew?: string | undefined;
            depositDays?: number | undefined;
            noticeDays?: number | undefined;
            token?: number | undefined;
            maintenance?: number | undefined;
            frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
            plans?: {
                rent: number;
                months: number;
                deposit?: number | undefined;
            }[] | undefined;
            google?: string | undefined;
            metaTitle?: string | undefined;
            metaDescription?: string | undefined;
            keywords?: string | undefined;
        } | undefined;
        preferredTenants?: ("STUDENTS" | "WORKING_PROFESSIONALS" | "FAMILIES" | "ANY")[] | undefined;
        headline?: string | undefined;
        highlights?: string[] | undefined;
        sharingLabels?: string[] | undefined;
        startingRentPaise?: number | null | undefined;
        showContactPhone?: boolean | undefined;
        whatsappNumber?: string | undefined;
        physicalToursEnabled?: boolean | undefined;
        videoToursEnabled?: boolean | undefined;
        videoTourUrl?: string | undefined;
        nearbyLandmarks?: string[] | undefined;
        wishlistsCount?: number | undefined;
    };
    description?: string | undefined;
    gender?: "MALE" | "FEMALE" | "CO_ED" | undefined;
    contactPhone?: string | undefined;
    amenities?: string[] | undefined;
    images?: string[] | undefined;
    coverImage?: string | null | undefined;
    rules?: {
        smokingAllowed?: boolean | undefined;
        petsAllowed?: boolean | undefined;
        cookingAllowed?: boolean | undefined;
        nonVegAllowed?: boolean | undefined;
        noticePeriodDays?: number | undefined;
        lockInMonths?: number | undefined;
        gateCurfew?: string | undefined;
        visitorsAllowed?: boolean | undefined;
        drinkingAllowed?: boolean | undefined;
        securityDepositMonths?: number | undefined;
        customRules?: string[] | undefined;
    } | undefined;
    listingSlug?: string | undefined;
    roomPublishStates?: {
        isPublished: boolean;
        roomId: string;
    }[] | undefined;
}>;
export type SavePropertyListingDto = z.infer<typeof savePropertyListingSchema>;
export declare const createPropertySchema: z.ZodObject<{
    name: z.ZodString;
    type: z.ZodNativeEnum<{
        PG: "PG";
        HOSTEL: "HOSTEL";
        CO_LIVING: "CO_LIVING";
        FLAT: "FLAT";
        APARTMENT: "APARTMENT";
        RK: "RK";
        OTHER: "OTHER";
    }>;
    addressLine1: z.ZodString;
    addressLine2: z.ZodOptional<z.ZodString>;
    city: z.ZodString;
    state: z.ZodString;
    pincode: z.ZodString;
    country: z.ZodDefault<z.ZodString>;
    ownerName: z.ZodOptional<z.ZodString>;
    contactPhone: z.ZodOptional<z.ZodString>;
    contactEmail: z.ZodOptional<z.ZodString>;
    timezone: z.ZodDefault<z.ZodEffects<z.ZodString, string, string>>;
    rentDueDay: z.ZodDefault<z.ZodNumber>;
    description: z.ZodOptional<z.ZodString>;
    amenities: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    totalFloors: z.ZodOptional<z.ZodNumber>;
    images: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    coverImage: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    gender: z.ZodOptional<z.ZodEnum<["MALE", "FEMALE", "CO_ED"]>>;
    rules: z.ZodOptional<z.ZodObject<{
        noticePeriodDays: z.ZodDefault<z.ZodNumber>;
        lockInMonths: z.ZodDefault<z.ZodNumber>;
        gateCurfew: z.ZodOptional<z.ZodString>;
        visitorsAllowed: z.ZodDefault<z.ZodBoolean>;
        smokingAllowed: z.ZodDefault<z.ZodBoolean>;
        drinkingAllowed: z.ZodDefault<z.ZodBoolean>;
        petsAllowed: z.ZodDefault<z.ZodBoolean>;
        cookingAllowed: z.ZodDefault<z.ZodBoolean>;
        nonVegAllowed: z.ZodDefault<z.ZodBoolean>;
        securityDepositMonths: z.ZodDefault<z.ZodNumber>;
        customRules: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        smokingAllowed: boolean;
        petsAllowed: boolean;
        cookingAllowed: boolean;
        nonVegAllowed: boolean;
        noticePeriodDays: number;
        lockInMonths: number;
        visitorsAllowed: boolean;
        drinkingAllowed: boolean;
        securityDepositMonths: number;
        customRules: string[];
        gateCurfew?: string | undefined;
    }, {
        smokingAllowed?: boolean | undefined;
        petsAllowed?: boolean | undefined;
        cookingAllowed?: boolean | undefined;
        nonVegAllowed?: boolean | undefined;
        noticePeriodDays?: number | undefined;
        lockInMonths?: number | undefined;
        gateCurfew?: string | undefined;
        visitorsAllowed?: boolean | undefined;
        drinkingAllowed?: boolean | undefined;
        securityDepositMonths?: number | undefined;
        customRules?: string[] | undefined;
    }>>;
    foodSettings: z.ZodOptional<z.ZodObject<{
        included: z.ZodDefault<z.ZodBoolean>;
        type: z.ZodDefault<z.ZodEnum<["VEG", "NON_VEG", "BOTH", "NONE"]>>;
        monthlyChargePaise: z.ZodDefault<z.ZodNumber>;
        notes: z.ZodOptional<z.ZodString>;
        timings: z.ZodDefault<z.ZodObject<{
            breakfast: z.ZodDefault<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                start: z.ZodDefault<z.ZodString>;
                end: z.ZodDefault<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                end: string;
                enabled: boolean;
                start: string;
            }, {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            }>>;
            lunch: z.ZodDefault<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                start: z.ZodDefault<z.ZodString>;
                end: z.ZodDefault<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                end: string;
                enabled: boolean;
                start: string;
            }, {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            }>>;
            snacks: z.ZodDefault<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                start: z.ZodDefault<z.ZodString>;
                end: z.ZodDefault<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                end: string;
                enabled: boolean;
                start: string;
            }, {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            }>>;
            dinner: z.ZodDefault<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                start: z.ZodDefault<z.ZodString>;
                end: z.ZodDefault<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                end: string;
                enabled: boolean;
                start: string;
            }, {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            }>>;
        }, "strip", z.ZodTypeAny, {
            breakfast: {
                end: string;
                enabled: boolean;
                start: string;
            };
            lunch: {
                end: string;
                enabled: boolean;
                start: string;
            };
            dinner: {
                end: string;
                enabled: boolean;
                start: string;
            };
            snacks: {
                end: string;
                enabled: boolean;
                start: string;
            };
        }, {
            breakfast?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            lunch?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            dinner?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            snacks?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        type: "VEG" | "NON_VEG" | "BOTH" | "NONE";
        included: boolean;
        monthlyChargePaise: number;
        timings: {
            breakfast: {
                end: string;
                enabled: boolean;
                start: string;
            };
            lunch: {
                end: string;
                enabled: boolean;
                start: string;
            };
            dinner: {
                end: string;
                enabled: boolean;
                start: string;
            };
            snacks: {
                end: string;
                enabled: boolean;
                start: string;
            };
        };
        notes?: string | undefined;
    }, {
        type?: "VEG" | "NON_VEG" | "BOTH" | "NONE" | undefined;
        included?: boolean | undefined;
        monthlyChargePaise?: number | undefined;
        notes?: string | undefined;
        timings?: {
            breakfast?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            lunch?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            dinner?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            snacks?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
        } | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    type: "PG" | "HOSTEL" | "CO_LIVING" | "FLAT" | "APARTMENT" | "RK" | "OTHER";
    name: string;
    amenities: string[];
    state: string;
    city: string;
    country: string;
    pincode: string;
    addressLine1: string;
    timezone: string;
    rentDueDay: number;
    description?: string | undefined;
    gender?: "MALE" | "FEMALE" | "CO_ED" | undefined;
    contactPhone?: string | undefined;
    contactEmail?: string | undefined;
    images?: string[] | undefined;
    coverImage?: string | null | undefined;
    rules?: {
        smokingAllowed: boolean;
        petsAllowed: boolean;
        cookingAllowed: boolean;
        nonVegAllowed: boolean;
        noticePeriodDays: number;
        lockInMonths: number;
        visitorsAllowed: boolean;
        drinkingAllowed: boolean;
        securityDepositMonths: number;
        customRules: string[];
        gateCurfew?: string | undefined;
    } | undefined;
    totalFloors?: number | undefined;
    addressLine2?: string | undefined;
    ownerName?: string | undefined;
    foodSettings?: {
        type: "VEG" | "NON_VEG" | "BOTH" | "NONE";
        included: boolean;
        monthlyChargePaise: number;
        timings: {
            breakfast: {
                end: string;
                enabled: boolean;
                start: string;
            };
            lunch: {
                end: string;
                enabled: boolean;
                start: string;
            };
            dinner: {
                end: string;
                enabled: boolean;
                start: string;
            };
            snacks: {
                end: string;
                enabled: boolean;
                start: string;
            };
        };
        notes?: string | undefined;
    } | undefined;
}, {
    type: "PG" | "HOSTEL" | "CO_LIVING" | "FLAT" | "APARTMENT" | "RK" | "OTHER";
    name: string;
    state: string;
    city: string;
    pincode: string;
    addressLine1: string;
    description?: string | undefined;
    gender?: "MALE" | "FEMALE" | "CO_ED" | undefined;
    contactPhone?: string | undefined;
    contactEmail?: string | undefined;
    amenities?: string[] | undefined;
    country?: string | undefined;
    images?: string[] | undefined;
    coverImage?: string | null | undefined;
    rules?: {
        smokingAllowed?: boolean | undefined;
        petsAllowed?: boolean | undefined;
        cookingAllowed?: boolean | undefined;
        nonVegAllowed?: boolean | undefined;
        noticePeriodDays?: number | undefined;
        lockInMonths?: number | undefined;
        gateCurfew?: string | undefined;
        visitorsAllowed?: boolean | undefined;
        drinkingAllowed?: boolean | undefined;
        securityDepositMonths?: number | undefined;
        customRules?: string[] | undefined;
    } | undefined;
    totalFloors?: number | undefined;
    addressLine2?: string | undefined;
    ownerName?: string | undefined;
    timezone?: string | undefined;
    rentDueDay?: number | undefined;
    foodSettings?: {
        type?: "VEG" | "NON_VEG" | "BOTH" | "NONE" | undefined;
        included?: boolean | undefined;
        monthlyChargePaise?: number | undefined;
        notes?: string | undefined;
        timings?: {
            breakfast?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            lunch?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            dinner?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            snacks?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
        } | undefined;
    } | undefined;
}>;
export type CreatePropertyDto = z.infer<typeof createPropertySchema>;
export declare const updatePropertySchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    type: z.ZodOptional<z.ZodNativeEnum<{
        PG: "PG";
        HOSTEL: "HOSTEL";
        CO_LIVING: "CO_LIVING";
        FLAT: "FLAT";
        APARTMENT: "APARTMENT";
        RK: "RK";
        OTHER: "OTHER";
    }>>;
    addressLine1: z.ZodOptional<z.ZodString>;
    addressLine2: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    city: z.ZodOptional<z.ZodString>;
    state: z.ZodOptional<z.ZodString>;
    pincode: z.ZodOptional<z.ZodString>;
    country: z.ZodOptional<z.ZodDefault<z.ZodString>>;
    ownerName: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    contactPhone: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    contactEmail: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    timezone: z.ZodOptional<z.ZodDefault<z.ZodEffects<z.ZodString, string, string>>>;
    rentDueDay: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    description: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    amenities: z.ZodOptional<z.ZodDefault<z.ZodArray<z.ZodString, "many">>>;
    totalFloors: z.ZodOptional<z.ZodOptional<z.ZodNumber>>;
    images: z.ZodOptional<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
    coverImage: z.ZodOptional<z.ZodOptional<z.ZodNullable<z.ZodString>>>;
    gender: z.ZodOptional<z.ZodOptional<z.ZodEnum<["MALE", "FEMALE", "CO_ED"]>>>;
    rules: z.ZodOptional<z.ZodOptional<z.ZodObject<{
        noticePeriodDays: z.ZodDefault<z.ZodNumber>;
        lockInMonths: z.ZodDefault<z.ZodNumber>;
        gateCurfew: z.ZodOptional<z.ZodString>;
        visitorsAllowed: z.ZodDefault<z.ZodBoolean>;
        smokingAllowed: z.ZodDefault<z.ZodBoolean>;
        drinkingAllowed: z.ZodDefault<z.ZodBoolean>;
        petsAllowed: z.ZodDefault<z.ZodBoolean>;
        cookingAllowed: z.ZodDefault<z.ZodBoolean>;
        nonVegAllowed: z.ZodDefault<z.ZodBoolean>;
        securityDepositMonths: z.ZodDefault<z.ZodNumber>;
        customRules: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        smokingAllowed: boolean;
        petsAllowed: boolean;
        cookingAllowed: boolean;
        nonVegAllowed: boolean;
        noticePeriodDays: number;
        lockInMonths: number;
        visitorsAllowed: boolean;
        drinkingAllowed: boolean;
        securityDepositMonths: number;
        customRules: string[];
        gateCurfew?: string | undefined;
    }, {
        smokingAllowed?: boolean | undefined;
        petsAllowed?: boolean | undefined;
        cookingAllowed?: boolean | undefined;
        nonVegAllowed?: boolean | undefined;
        noticePeriodDays?: number | undefined;
        lockInMonths?: number | undefined;
        gateCurfew?: string | undefined;
        visitorsAllowed?: boolean | undefined;
        drinkingAllowed?: boolean | undefined;
        securityDepositMonths?: number | undefined;
        customRules?: string[] | undefined;
    }>>>;
    foodSettings: z.ZodOptional<z.ZodOptional<z.ZodObject<{
        included: z.ZodDefault<z.ZodBoolean>;
        type: z.ZodDefault<z.ZodEnum<["VEG", "NON_VEG", "BOTH", "NONE"]>>;
        monthlyChargePaise: z.ZodDefault<z.ZodNumber>;
        notes: z.ZodOptional<z.ZodString>;
        timings: z.ZodDefault<z.ZodObject<{
            breakfast: z.ZodDefault<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                start: z.ZodDefault<z.ZodString>;
                end: z.ZodDefault<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                end: string;
                enabled: boolean;
                start: string;
            }, {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            }>>;
            lunch: z.ZodDefault<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                start: z.ZodDefault<z.ZodString>;
                end: z.ZodDefault<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                end: string;
                enabled: boolean;
                start: string;
            }, {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            }>>;
            snacks: z.ZodDefault<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                start: z.ZodDefault<z.ZodString>;
                end: z.ZodDefault<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                end: string;
                enabled: boolean;
                start: string;
            }, {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            }>>;
            dinner: z.ZodDefault<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                start: z.ZodDefault<z.ZodString>;
                end: z.ZodDefault<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                end: string;
                enabled: boolean;
                start: string;
            }, {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            }>>;
        }, "strip", z.ZodTypeAny, {
            breakfast: {
                end: string;
                enabled: boolean;
                start: string;
            };
            lunch: {
                end: string;
                enabled: boolean;
                start: string;
            };
            dinner: {
                end: string;
                enabled: boolean;
                start: string;
            };
            snacks: {
                end: string;
                enabled: boolean;
                start: string;
            };
        }, {
            breakfast?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            lunch?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            dinner?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            snacks?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        type: "VEG" | "NON_VEG" | "BOTH" | "NONE";
        included: boolean;
        monthlyChargePaise: number;
        timings: {
            breakfast: {
                end: string;
                enabled: boolean;
                start: string;
            };
            lunch: {
                end: string;
                enabled: boolean;
                start: string;
            };
            dinner: {
                end: string;
                enabled: boolean;
                start: string;
            };
            snacks: {
                end: string;
                enabled: boolean;
                start: string;
            };
        };
        notes?: string | undefined;
    }, {
        type?: "VEG" | "NON_VEG" | "BOTH" | "NONE" | undefined;
        included?: boolean | undefined;
        monthlyChargePaise?: number | undefined;
        notes?: string | undefined;
        timings?: {
            breakfast?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            lunch?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            dinner?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            snacks?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
        } | undefined;
    }>>>;
} & {
    status: z.ZodOptional<z.ZodNativeEnum<{
        ACTIVE: "ACTIVE";
        INACTIVE: "INACTIVE";
        ARCHIVED: "ARCHIVED";
        UNDER_MAINTENANCE: "UNDER_MAINTENANCE";
    }>>;
}, "strip", z.ZodTypeAny, {
    type?: "PG" | "HOSTEL" | "CO_LIVING" | "FLAT" | "APARTMENT" | "RK" | "OTHER" | undefined;
    status?: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "UNDER_MAINTENANCE" | undefined;
    name?: string | undefined;
    description?: string | undefined;
    gender?: "MALE" | "FEMALE" | "CO_ED" | undefined;
    contactPhone?: string | undefined;
    contactEmail?: string | undefined;
    amenities?: string[] | undefined;
    state?: string | undefined;
    city?: string | undefined;
    country?: string | undefined;
    images?: string[] | undefined;
    coverImage?: string | null | undefined;
    pincode?: string | undefined;
    rules?: {
        smokingAllowed: boolean;
        petsAllowed: boolean;
        cookingAllowed: boolean;
        nonVegAllowed: boolean;
        noticePeriodDays: number;
        lockInMonths: number;
        visitorsAllowed: boolean;
        drinkingAllowed: boolean;
        securityDepositMonths: number;
        customRules: string[];
        gateCurfew?: string | undefined;
    } | undefined;
    totalFloors?: number | undefined;
    addressLine1?: string | undefined;
    addressLine2?: string | undefined;
    ownerName?: string | undefined;
    timezone?: string | undefined;
    rentDueDay?: number | undefined;
    foodSettings?: {
        type: "VEG" | "NON_VEG" | "BOTH" | "NONE";
        included: boolean;
        monthlyChargePaise: number;
        timings: {
            breakfast: {
                end: string;
                enabled: boolean;
                start: string;
            };
            lunch: {
                end: string;
                enabled: boolean;
                start: string;
            };
            dinner: {
                end: string;
                enabled: boolean;
                start: string;
            };
            snacks: {
                end: string;
                enabled: boolean;
                start: string;
            };
        };
        notes?: string | undefined;
    } | undefined;
}, {
    type?: "PG" | "HOSTEL" | "CO_LIVING" | "FLAT" | "APARTMENT" | "RK" | "OTHER" | undefined;
    status?: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "UNDER_MAINTENANCE" | undefined;
    name?: string | undefined;
    description?: string | undefined;
    gender?: "MALE" | "FEMALE" | "CO_ED" | undefined;
    contactPhone?: string | undefined;
    contactEmail?: string | undefined;
    amenities?: string[] | undefined;
    state?: string | undefined;
    city?: string | undefined;
    country?: string | undefined;
    images?: string[] | undefined;
    coverImage?: string | null | undefined;
    pincode?: string | undefined;
    rules?: {
        smokingAllowed?: boolean | undefined;
        petsAllowed?: boolean | undefined;
        cookingAllowed?: boolean | undefined;
        nonVegAllowed?: boolean | undefined;
        noticePeriodDays?: number | undefined;
        lockInMonths?: number | undefined;
        gateCurfew?: string | undefined;
        visitorsAllowed?: boolean | undefined;
        drinkingAllowed?: boolean | undefined;
        securityDepositMonths?: number | undefined;
        customRules?: string[] | undefined;
    } | undefined;
    totalFloors?: number | undefined;
    addressLine1?: string | undefined;
    addressLine2?: string | undefined;
    ownerName?: string | undefined;
    timezone?: string | undefined;
    rentDueDay?: number | undefined;
    foodSettings?: {
        type?: "VEG" | "NON_VEG" | "BOTH" | "NONE" | undefined;
        included?: boolean | undefined;
        monthlyChargePaise?: number | undefined;
        notes?: string | undefined;
        timings?: {
            breakfast?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            lunch?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            dinner?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
            snacks?: {
                end?: string | undefined;
                enabled?: boolean | undefined;
                start?: string | undefined;
            } | undefined;
        } | undefined;
    } | undefined;
}>;
export type UpdatePropertyDto = z.infer<typeof updatePropertySchema>;
export declare const queryPropertiesSchema: z.ZodObject<{
    view: z.ZodOptional<z.ZodLiteral<"selector">>;
    search: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodNativeEnum<{
        ACTIVE: "ACTIVE";
        INACTIVE: "INACTIVE";
        ARCHIVED: "ARCHIVED";
        UNDER_MAINTENANCE: "UNDER_MAINTENANCE";
    }>>;
    type: z.ZodOptional<z.ZodNativeEnum<{
        PG: "PG";
        HOSTEL: "HOSTEL";
        CO_LIVING: "CO_LIVING";
        FLAT: "FLAT";
        APARTMENT: "APARTMENT";
        RK: "RK";
        OTHER: "OTHER";
    }>>;
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    limit: number;
    search?: string | undefined;
    type?: "PG" | "HOSTEL" | "CO_LIVING" | "FLAT" | "APARTMENT" | "RK" | "OTHER" | undefined;
    status?: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "UNDER_MAINTENANCE" | undefined;
    view?: "selector" | undefined;
}, {
    search?: string | undefined;
    type?: "PG" | "HOSTEL" | "CO_LIVING" | "FLAT" | "APARTMENT" | "RK" | "OTHER" | undefined;
    status?: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "UNDER_MAINTENANCE" | undefined;
    page?: number | undefined;
    limit?: number | undefined;
    view?: "selector" | undefined;
}>;
export type QueryPropertiesDto = z.infer<typeof queryPropertiesSchema>;
export declare const occupancyTimelineQuerySchema: z.ZodObject<{
    startDate: z.ZodString;
    endDate: z.ZodString;
    floor: z.ZodOptional<z.ZodString>;
    search: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    startDate: string;
    endDate: string;
    search?: string | undefined;
    floor?: string | undefined;
}, {
    startDate: string;
    endDate: string;
    search?: string | undefined;
    floor?: string | undefined;
}>;
export type OccupancyTimelineQueryDto = z.infer<typeof occupancyTimelineQuerySchema>;
export declare const timelineQuerySchema: z.ZodEffects<z.ZodObject<{
    category: z.ZodDefault<z.ZodEnum<["ALL", "INVENTORY", "TENANT", "BOOKING", "LEAD", "FINANCE", "FOOD", "COMPLAINT", "LISTING", "SETTINGS", "CLEANING"]>>;
    search: z.ZodOptional<z.ZodString>;
    from: z.ZodOptional<z.ZodString>;
    to: z.ZodOptional<z.ZodString>;
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    category: "ALL" | "INVENTORY" | "TENANT" | "BOOKING" | "LEAD" | "FINANCE" | "FOOD" | "COMPLAINT" | "LISTING" | "SETTINGS" | "CLEANING";
    page: number;
    limit: number;
    search?: string | undefined;
    from?: string | undefined;
    to?: string | undefined;
}, {
    search?: string | undefined;
    category?: "ALL" | "INVENTORY" | "TENANT" | "BOOKING" | "LEAD" | "FINANCE" | "FOOD" | "COMPLAINT" | "LISTING" | "SETTINGS" | "CLEANING" | undefined;
    from?: string | undefined;
    to?: string | undefined;
    page?: number | undefined;
    limit?: number | undefined;
}>, {
    category: "ALL" | "INVENTORY" | "TENANT" | "BOOKING" | "LEAD" | "FINANCE" | "FOOD" | "COMPLAINT" | "LISTING" | "SETTINGS" | "CLEANING";
    page: number;
    limit: number;
    search?: string | undefined;
    from?: string | undefined;
    to?: string | undefined;
}, {
    search?: string | undefined;
    category?: "ALL" | "INVENTORY" | "TENANT" | "BOOKING" | "LEAD" | "FINANCE" | "FOOD" | "COMPLAINT" | "LISTING" | "SETTINGS" | "CLEANING" | undefined;
    from?: string | undefined;
    to?: string | undefined;
    page?: number | undefined;
    limit?: number | undefined;
}>;
export type TimelineQueryDto = z.infer<typeof timelineQuerySchema>;
export declare const updateCleaningLogSchema: z.ZodObject<{
    status: z.ZodNativeEnum<{
        CLEAN: "CLEAN";
        NEEDS_CLEANING: "NEEDS_CLEANING";
        IN_PROGRESS: "IN_PROGRESS";
    }>;
    cleanedBy: z.ZodOptional<z.ZodString>;
    notes: z.ZodOptional<z.ZodString>;
    tasks: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
        done: z.ZodBoolean;
    }, "strip", z.ZodTypeAny, {
        id: string;
        label: string;
        done: boolean;
    }, {
        id: string;
        label: string;
        done: boolean;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    status: "CLEAN" | "NEEDS_CLEANING" | "IN_PROGRESS";
    notes?: string | undefined;
    cleanedBy?: string | undefined;
    tasks?: {
        id: string;
        label: string;
        done: boolean;
    }[] | undefined;
}, {
    status: "CLEAN" | "NEEDS_CLEANING" | "IN_PROGRESS";
    notes?: string | undefined;
    cleanedBy?: string | undefined;
    tasks?: {
        id: string;
        label: string;
        done: boolean;
    }[] | undefined;
}>;
export type UpdateCleaningLogDto = z.infer<typeof updateCleaningLogSchema>;
export declare const bulkCleanSchema: z.ZodObject<{
    floor: z.ZodOptional<z.ZodString>;
    cleanedBy: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    floor?: string | undefined;
    cleanedBy?: string | undefined;
}, {
    floor?: string | undefined;
    cleanedBy?: string | undefined;
}>;
export type BulkCleanDto = z.infer<typeof bulkCleanSchema>;
export declare const listingsOverviewQuerySchema: z.ZodObject<{
    search: z.ZodOptional<z.ZodString>;
    status: z.ZodDefault<z.ZodEnum<["ALL", "LISTED", "UNLISTED"]>>;
    city: z.ZodOptional<z.ZodString>;
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    status: "ALL" | "LISTED" | "UNLISTED";
    page: number;
    limit: number;
    search?: string | undefined;
    city?: string | undefined;
}, {
    search?: string | undefined;
    status?: "ALL" | "LISTED" | "UNLISTED" | undefined;
    city?: string | undefined;
    page?: number | undefined;
    limit?: number | undefined;
}>;
export type ListingsOverviewQueryDto = z.infer<typeof listingsOverviewQuerySchema>;
export declare const publicListingEnquirySchema: z.ZodObject<{
    name: z.ZodString;
    mobile: z.ZodString;
    email: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    enquiryType: z.ZodDefault<z.ZodEnum<["ENQUIRY", "PHYSICAL_TOUR", "VIDEO_TOUR", "CALL_SCHEDULED"]>>;
    sharingPreference: z.ZodOptional<z.ZodString>;
    preferredDate: z.ZodOptional<z.ZodString>;
    message: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    mobile: string;
    enquiryType: "ENQUIRY" | "PHYSICAL_TOUR" | "VIDEO_TOUR" | "CALL_SCHEDULED";
    message?: string | undefined;
    email?: string | undefined;
    sharingPreference?: string | undefined;
    preferredDate?: string | undefined;
}, {
    name: string;
    mobile: string;
    message?: string | undefined;
    email?: string | undefined;
    enquiryType?: "ENQUIRY" | "PHYSICAL_TOUR" | "VIDEO_TOUR" | "CALL_SCHEDULED" | undefined;
    sharingPreference?: string | undefined;
    preferredDate?: string | undefined;
}>;
export type PublicListingEnquiryDto = z.infer<typeof publicListingEnquirySchema>;
