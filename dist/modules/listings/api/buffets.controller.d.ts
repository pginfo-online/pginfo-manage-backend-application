import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
export declare class BuffetsController {
    private readonly mongo;
    constructor(mongo: ListingsMongoService);
    buffetDetail(id: string): Promise<import("mongodb").Document>;
    hotelDetail(id: string): Promise<{
        hotel: import("mongodb").WithId<import("mongodb").Document>;
        buffets: import("mongodb").WithId<import("mongodb").Document>[];
    }>;
    menu(id: string): Promise<import("mongodb").Document>;
    browse(kind: string, after?: string, city?: string, foodType?: string, type?: string, q?: string): Promise<{
        items: import("mongodb").Document[];
        next: string | null;
    }>;
}
