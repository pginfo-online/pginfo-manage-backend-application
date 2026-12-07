import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { ListingsMediaService, type UploadedImageAsset } from '../application/listings-media.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
declare const create: z.ZodObject<{
    name: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    pricePerPerson: z.ZodNumber;
    originalPrice: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    maxCapacity: z.ZodNumber;
    cuisine: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    images: z.ZodOptional<z.ZodArray<z.ZodObject<{
        url: z.ZodString;
        publicId: z.ZodDefault<z.ZodOptional<z.ZodString>>;
        isMain: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        caption: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    }, "strip", z.ZodTypeAny, {
        url: string;
        publicId: string;
        isMain: boolean;
        caption: string;
    }, {
        url: string;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }>, "many">>;
    status: z.ZodEnum<["scheduled", "live", "draft", "paused", "submitted", "completed", "rejected"]>;
} & {
    date: z.ZodString;
    type: z.ZodEnum<["breakfast", "lunch", "dinner"]>;
    foodType: z.ZodEnum<["veg", "non-veg", "both"]>;
    startTime: z.ZodString;
    endTime: z.ZodString;
} & {
    hotel: z.ZodString;
}, "strip", z.ZodTypeAny, {
    type: "breakfast" | "lunch" | "dinner";
    status: "live" | "scheduled" | "draft" | "paused" | "submitted" | "completed" | "rejected";
    date: string;
    name: string;
    pricePerPerson: number;
    maxCapacity: number;
    foodType: "veg" | "non-veg" | "both";
    startTime: string;
    endTime: string;
    hotel: string;
    description?: string | undefined;
    originalPrice?: number | null | undefined;
    cuisine?: string[] | undefined;
    images?: {
        url: string;
        publicId: string;
        isMain: boolean;
        caption: string;
    }[] | undefined;
}, {
    type: "breakfast" | "lunch" | "dinner";
    status: "live" | "scheduled" | "draft" | "paused" | "submitted" | "completed" | "rejected";
    date: string;
    name: string;
    pricePerPerson: number;
    maxCapacity: number;
    foodType: "veg" | "non-veg" | "both";
    startTime: string;
    endTime: string;
    hotel: string;
    description?: string | undefined;
    originalPrice?: number | null | undefined;
    cuisine?: string[] | undefined;
    images?: {
        url: string;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }[] | undefined;
}>;
declare const edit: z.ZodObject<{
    name: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    pricePerPerson: z.ZodNumber;
    originalPrice: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    maxCapacity: z.ZodNumber;
    cuisine: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    images: z.ZodOptional<z.ZodArray<z.ZodObject<{
        url: z.ZodString;
        publicId: z.ZodDefault<z.ZodOptional<z.ZodString>>;
        isMain: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        caption: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    }, "strip", z.ZodTypeAny, {
        url: string;
        publicId: string;
        isMain: boolean;
        caption: string;
    }, {
        url: string;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }>, "many">>;
    status: z.ZodEnum<["scheduled", "live", "draft", "paused", "submitted", "completed", "rejected"]>;
} & {
    date: z.ZodString;
    type: z.ZodEnum<["breakfast", "lunch", "dinner"]>;
    foodType: z.ZodEnum<["veg", "non-veg", "both"]>;
    startTime: z.ZodString;
    endTime: z.ZodString;
} & {
    updatedAt: z.ZodString;
}, "strip", z.ZodTypeAny, {
    type: "breakfast" | "lunch" | "dinner";
    status: "live" | "scheduled" | "draft" | "paused" | "submitted" | "completed" | "rejected";
    date: string;
    name: string;
    updatedAt: string;
    pricePerPerson: number;
    maxCapacity: number;
    foodType: "veg" | "non-veg" | "both";
    startTime: string;
    endTime: string;
    description?: string | undefined;
    originalPrice?: number | null | undefined;
    cuisine?: string[] | undefined;
    images?: {
        url: string;
        publicId: string;
        isMain: boolean;
        caption: string;
    }[] | undefined;
}, {
    type: "breakfast" | "lunch" | "dinner";
    status: "live" | "scheduled" | "draft" | "paused" | "submitted" | "completed" | "rejected";
    date: string;
    name: string;
    updatedAt: string;
    pricePerPerson: number;
    maxCapacity: number;
    foodType: "veg" | "non-veg" | "both";
    startTime: string;
    endTime: string;
    description?: string | undefined;
    originalPrice?: number | null | undefined;
    cuisine?: string[] | undefined;
    images?: {
        url: string;
        publicId?: string | undefined;
        isMain?: boolean | undefined;
        caption?: string | undefined;
    }[] | undefined;
}>;
declare const upsertMenuSchema: z.ZodObject<{
    isPublished: z.ZodDefault<z.ZodBoolean>;
    sections: z.ZodArray<z.ZodObject<{
        sectionName: z.ZodString;
        icon: z.ZodDefault<z.ZodOptional<z.ZodString>>;
        order: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
        items: z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            description: z.ZodDefault<z.ZodOptional<z.ZodString>>;
            isVeg: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
            isSpicy: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
            isSignature: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
            isAvailable: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
            order: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
            image: z.ZodOptional<z.ZodNullable<z.ZodObject<{
                url: z.ZodString;
                publicId: z.ZodDefault<z.ZodOptional<z.ZodString>>;
            }, "strip", z.ZodTypeAny, {
                url: string;
                publicId: string;
            }, {
                url: string;
                publicId?: string | undefined;
            }>>>;
        }, "strip", z.ZodTypeAny, {
            order: number;
            name: string;
            description: string;
            isVeg: boolean;
            isSpicy: boolean;
            isSignature: boolean;
            isAvailable: boolean;
            image?: {
                url: string;
                publicId: string;
            } | null | undefined;
        }, {
            name: string;
            order?: number | undefined;
            description?: string | undefined;
            image?: {
                url: string;
                publicId?: string | undefined;
            } | null | undefined;
            isVeg?: boolean | undefined;
            isSpicy?: boolean | undefined;
            isSignature?: boolean | undefined;
            isAvailable?: boolean | undefined;
        }>, "many">;
    }, "strip", z.ZodTypeAny, {
        order: number;
        sectionName: string;
        icon: string;
        items: {
            order: number;
            name: string;
            description: string;
            isVeg: boolean;
            isSpicy: boolean;
            isSignature: boolean;
            isAvailable: boolean;
            image?: {
                url: string;
                publicId: string;
            } | null | undefined;
        }[];
    }, {
        sectionName: string;
        items: {
            name: string;
            order?: number | undefined;
            description?: string | undefined;
            image?: {
                url: string;
                publicId?: string | undefined;
            } | null | undefined;
            isVeg?: boolean | undefined;
            isSpicy?: boolean | undefined;
            isSignature?: boolean | undefined;
            isAvailable?: boolean | undefined;
        }[];
        order?: number | undefined;
        icon?: string | undefined;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    isPublished: boolean;
    sections: {
        order: number;
        sectionName: string;
        icon: string;
        items: {
            order: number;
            name: string;
            description: string;
            isVeg: boolean;
            isSpicy: boolean;
            isSignature: boolean;
            isAvailable: boolean;
            image?: {
                url: string;
                publicId: string;
            } | null | undefined;
        }[];
    }[];
}, {
    sections: {
        sectionName: string;
        items: {
            name: string;
            order?: number | undefined;
            description?: string | undefined;
            image?: {
                url: string;
                publicId?: string | undefined;
            } | null | undefined;
            isVeg?: boolean | undefined;
            isSpicy?: boolean | undefined;
            isSignature?: boolean | undefined;
            isAvailable?: boolean | undefined;
        }[];
        order?: number | undefined;
        icon?: string | undefined;
    }[];
    isPublished?: boolean | undefined;
}>;
export declare class DiningAdminController {
    private readonly mongo;
    private readonly media;
    constructor(mongo: ListingsMongoService, media: ListingsMediaService);
    uploadImage(actor: string, file: UploadedImageAsset | undefined): Promise<{
        url: string;
        thumbnailUrl: string;
        publicId: string;
        bytes: number;
        format: string;
    }>;
    listHotels(all?: string): Promise<{
        items: import("mongodb").WithId<import("mongodb").Document>[];
    }>;
    list(after?: string, status?: string, type?: string, foodType?: string, hotelId?: string, search?: string): Promise<{
        items: {
            menuSectionCount: number;
            menuItemCount: any;
            menuSections: undefined;
        }[];
        next: string | null;
    }>;
    detail(id: string): Promise<{
        buffet: import("mongodb").WithId<import("mongodb").Document>;
        hotel: import("mongodb").WithId<import("mongodb").Document> | null;
        menu: {
            _id: ObjectId;
            isPublished: boolean;
            lastPublishedAt: any;
            sections: any[];
        } | {
            isPublished: boolean;
            lastPublishedAt: null;
            sections: never[];
            _id?: undefined;
        };
    }>;
    create(input: z.infer<typeof create>, actor: string): Promise<{
        id: string;
    }>;
    edit(id: string, input: z.infer<typeof edit>, actor: string): Promise<{
        id: string;
    }>;
    upsertMenu(id: string, input: z.infer<typeof upsertMenuSchema>): Promise<{
        buffetId: string;
        isPublished: boolean;
        sectionCount: number;
        itemCount: number;
    }>;
}
export {};
