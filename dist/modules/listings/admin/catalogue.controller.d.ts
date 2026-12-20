import type { Response } from 'express';
import { z } from 'zod';
import type { PlatformAdminContext } from '../../admin/domain/admin-permissions.js';
import { CatalogueRead } from './catalogue.read.js';
import { CatalogueWrite } from './catalogue.write.js';
import { create, edit, decision, locationInput, type Dataset, type Filters } from './catalogue.schema.js';
declare const version: z.ZodObject<{
    version: z.ZodString;
}, "strict", z.ZodTypeAny, {
    version: string;
}, {
    version: string;
}>;
export declare class CatalogueController {
    private readonly read;
    private readonly writer;
    constructor(read: CatalogueRead, writer: CatalogueWrite);
    dashboard(): Promise<{
        cities: import("mongodb").Document[];
        requests: number;
    }>;
    options(cityId?: string): Promise<import("mongodb").WithId<import("mongodb").Document>[]>;
    cityWorkbook(id: string, res: Response): Promise<void>;
    download(admin: PlatformAdminContext, kind: Dataset, f: Filters, res: Response): Promise<void>;
    private sendWorkbook;
    list(admin: PlatformAdminContext, kind: Dataset, f: Filters): Promise<{
        items: import("mongodb").WithId<import("mongodb").Document>[];
        total: number;
    }>;
    detail(kind: 'properties' | 'requests', id: string): Promise<import("mongodb").WithId<import("mongodb").Document>>;
    create(actor: string, input: z.infer<typeof create>): Promise<import("mongodb").Document>;
    edit(actor: string, id: string, input: z.infer<typeof edit>): Promise<import("mongodb").Document>;
    moderate(admin: PlatformAdminContext, actor: string, id: string, input: z.infer<typeof decision>): Promise<import("mongodb").Document>;
    review(actor: string, id: string, input: z.infer<typeof decision>): Promise<import("mongodb").Document>;
    addLocation(actor: string, kind: 'cities' | 'areas', input: z.infer<typeof locationInput>): Promise<import("mongodb").Document>;
    updateLocation(actor: string, kind: 'cities' | 'areas', id: string, input: z.infer<typeof locationInput>): Promise<import("mongodb").Document>;
    deleteLocation(actor: string, kind: 'cities' | 'areas', id: string, input: z.infer<typeof version>): Promise<import("mongodb").Document>;
}
export {};
