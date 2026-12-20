import { type Document } from 'mongodb';
import type { z } from 'zod';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { type create, type edit, type decision, type locationInput } from './catalogue.schema.js';
type Decision = z.infer<typeof decision>;
export declare class CatalogueWrite {
    private readonly mongo;
    private readonly cache;
    constructor(mongo: ListingsMongoService, cache: ListingsCacheService);
    private run;
    create(actor: string, input: z.infer<typeof create>): Promise<Document>;
    edit(actor: string, id: string, input: z.infer<typeof edit>): Promise<Document>;
    moderate(actor: string, id: string, { version, action, reason }: Decision): Promise<Document>;
    review(actor: string, id: string, { version, action, reason }: Decision): Promise<Document>;
    location(actor: string, kind: 'cities' | 'areas', id: string | undefined, input: z.infer<typeof locationInput> | {
        version: string;
    }): Promise<Document>;
}
export {};
