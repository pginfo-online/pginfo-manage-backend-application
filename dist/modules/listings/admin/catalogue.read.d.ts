import { type Document } from 'mongodb';
import type { Writable } from 'node:stream';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
import { type Dataset, type Filters } from './catalogue.schema.js';
import type { PlatformAdminContext } from '../../admin/domain/admin-permissions.js';
export declare const collections: {
    properties: string;
    requests: string;
    cities: string;
    areas: string;
    users: string;
};
export declare const projection: (fields: string) => {
    [k: string]: number;
};
export declare const listingFields: {
    [k: string]: number;
};
export declare function checkAccess(kind: Dataset, admin: PlatformAdminContext): void;
export declare function match(kind: Dataset, f: Filters): Document;
export declare class CatalogueRead {
    private readonly mongo;
    constructor(mongo: ListingsMongoService);
    dashboard(): Promise<{
        cities: Document[];
        requests: number;
    }>;
    options(cityId?: string): Promise<import("mongodb").WithId<Document>[]>;
    list(kind: Dataset, f: Filters): Promise<{
        items: import("mongodb").WithId<Document>[];
        total: number;
    }>;
    detail(kind: 'properties' | 'requests', id: string): Promise<import("mongodb").WithId<Document>>;
    export(kind: Dataset, f: Filters, stream: Writable): Promise<void>;
    exportCity(id: string, stream: Writable): Promise<void>;
    private makeSheet;
    private writeCollection;
}
