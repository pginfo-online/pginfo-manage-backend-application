import { z } from 'zod';
export declare const paginationSchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    limit: number;
    page: number;
}, {
    limit?: number | undefined;
    page?: number | undefined;
}>;
export declare const ticketQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
} & {
    search: z.ZodOptional<z.ZodString>;
    priority: z.ZodOptional<z.ZodNativeEnum<{
        LOW: "LOW";
        NORMAL: "NORMAL";
        HIGH: "HIGH";
        URGENT: "URGENT";
    }>>;
    status: z.ZodOptional<z.ZodNativeEnum<{
        OPEN: "OPEN";
        IN_PROGRESS: "IN_PROGRESS";
        WAITING_FOR_CUSTOMER: "WAITING_FOR_CUSTOMER";
        RESOLVED: "RESOLVED";
        CLOSED: "CLOSED";
    }>>;
    group: z.ZodOptional<z.ZodEnum<["ACTIVE", "RESOLVED"]>>;
    assigneeId: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<"unassigned">]>>;
}, "strip", z.ZodTypeAny, {
    limit: number;
    page: number;
    search?: string | undefined;
    status?: "RESOLVED" | "OPEN" | "IN_PROGRESS" | "WAITING_FOR_CUSTOMER" | "CLOSED" | undefined;
    priority?: "LOW" | "HIGH" | "NORMAL" | "URGENT" | undefined;
    group?: "ACTIVE" | "RESOLVED" | undefined;
    assigneeId?: string | undefined;
}, {
    search?: string | undefined;
    status?: "RESOLVED" | "OPEN" | "IN_PROGRESS" | "WAITING_FOR_CUSTOMER" | "CLOSED" | undefined;
    limit?: number | undefined;
    page?: number | undefined;
    priority?: "LOW" | "HIGH" | "NORMAL" | "URGENT" | undefined;
    group?: "ACTIVE" | "RESOLVED" | undefined;
    assigneeId?: string | undefined;
}>;
export declare const demoQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
} & {
    search: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodNativeEnum<{
        REQUESTED: "REQUESTED";
        CONFIRMED: "CONFIRMED";
        COMPLETED: "COMPLETED";
        CANCELLED: "CANCELLED";
    }>>;
}, "strip", z.ZodTypeAny, {
    limit: number;
    page: number;
    search?: string | undefined;
    status?: "CONFIRMED" | "CANCELLED" | "COMPLETED" | "REQUESTED" | undefined;
}, {
    search?: string | undefined;
    status?: "CONFIRMED" | "CANCELLED" | "COMPLETED" | "REQUESTED" | undefined;
    limit?: number | undefined;
    page?: number | undefined;
}>;
export declare const resourceQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
} & {
    kind: z.ZodNativeEnum<{
        FAQ: "FAQ";
        TUTORIAL: "TUTORIAL";
    }>;
    search: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    limit: number;
    kind: "FAQ" | "TUTORIAL";
    page: number;
    search?: string | undefined;
}, {
    kind: "FAQ" | "TUTORIAL";
    search?: string | undefined;
    limit?: number | undefined;
    page?: number | undefined;
}>;
export declare const createTicketSchema: z.ZodObject<{
    requestKey: z.ZodString;
    description: z.ZodString;
    urgent: z.ZodDefault<z.ZodEffects<z.ZodUnion<[z.ZodBoolean, z.ZodEnum<["true", "false"]>]>, boolean, boolean | "true" | "false">>;
}, "strict", z.ZodTypeAny, {
    description: string;
    requestKey: string;
    urgent: boolean;
}, {
    description: string;
    requestKey: string;
    urgent?: boolean | "true" | "false" | undefined;
}>;
export declare const updateTicketSchema: z.ZodObject<{
    version: z.ZodNumber;
    status: z.ZodOptional<z.ZodNativeEnum<{
        OPEN: "OPEN";
        IN_PROGRESS: "IN_PROGRESS";
        WAITING_FOR_CUSTOMER: "WAITING_FOR_CUSTOMER";
        RESOLVED: "RESOLVED";
        CLOSED: "CLOSED";
    }>>;
    priority: z.ZodOptional<z.ZodNativeEnum<{
        LOW: "LOW";
        NORMAL: "NORMAL";
        HIGH: "HIGH";
        URGENT: "URGENT";
    }>>;
    assigneeId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    resolution: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    message: z.ZodOptional<z.ZodString>;
}, "strict", z.ZodTypeAny, {
    version: number;
    message?: string | undefined;
    status?: "RESOLVED" | "OPEN" | "IN_PROGRESS" | "WAITING_FOR_CUSTOMER" | "CLOSED" | undefined;
    resolution?: string | null | undefined;
    priority?: "LOW" | "HIGH" | "NORMAL" | "URGENT" | undefined;
    assigneeId?: string | null | undefined;
}, {
    version: number;
    message?: string | undefined;
    status?: "RESOLVED" | "OPEN" | "IN_PROGRESS" | "WAITING_FOR_CUSTOMER" | "CLOSED" | undefined;
    resolution?: string | null | undefined;
    priority?: "LOW" | "HIGH" | "NORMAL" | "URGENT" | undefined;
    assigneeId?: string | null | undefined;
}>;
export declare const createDemoSchema: z.ZodObject<{
    requestKey: z.ZodString;
    fullName: z.ZodString;
    contact: z.ZodPipeline<z.ZodEffects<z.ZodString, string, string>, z.ZodString>;
    capacity: z.ZodNumber;
    scheduledAt: z.ZodEffects<z.ZodString, string, string>;
}, "strict", z.ZodTypeAny, {
    contact: string;
    scheduledAt: string;
    requestKey: string;
    fullName: string;
    capacity: number;
}, {
    contact: string;
    scheduledAt: string;
    requestKey: string;
    fullName: string;
    capacity: number;
}>;
export declare const updateDemoSchema: z.ZodObject<{
    version: z.ZodNumber;
    status: z.ZodNativeEnum<{
        REQUESTED: "REQUESTED";
        CONFIRMED: "CONFIRMED";
        COMPLETED: "COMPLETED";
        CANCELLED: "CANCELLED";
    }>;
    message: z.ZodOptional<z.ZodNullable<z.ZodString>>;
}, "strict", z.ZodTypeAny, {
    status: "CONFIRMED" | "CANCELLED" | "COMPLETED" | "REQUESTED";
    version: number;
    message?: string | null | undefined;
}, {
    status: "CONFIRMED" | "CANCELLED" | "COMPLETED" | "REQUESTED";
    version: number;
    message?: string | null | undefined;
}>;
export declare const createResourceSchema: z.ZodObject<{
    kind: z.ZodNativeEnum<{
        FAQ: "FAQ";
        TUTORIAL: "TUTORIAL";
    }>;
    title: z.ZodString;
    body: z.ZodOptional<z.ZodString>;
    videoUrl: z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>;
    published: z.ZodDefault<z.ZodEffects<z.ZodUnion<[z.ZodBoolean, z.ZodEnum<["true", "false"]>]>, boolean, boolean | "true" | "false">>;
    sortOrder: z.ZodDefault<z.ZodNumber>;
}, "strict", z.ZodTypeAny, {
    kind: "FAQ" | "TUTORIAL";
    title: string;
    sortOrder: number;
    published: boolean;
    body?: string | undefined;
    videoUrl?: string | undefined;
}, {
    kind: "FAQ" | "TUTORIAL";
    title: string;
    sortOrder?: number | undefined;
    published?: boolean | "true" | "false" | undefined;
    body?: string | undefined;
    videoUrl?: string | undefined;
}>;
export declare const updateResourceSchema: z.ZodObject<{
    version: z.ZodNumber;
    title: z.ZodString;
    body: z.ZodOptional<z.ZodString>;
    videoUrl: z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>;
    published: z.ZodDefault<z.ZodEffects<z.ZodUnion<[z.ZodBoolean, z.ZodEnum<["true", "false"]>]>, boolean, boolean | "true" | "false">>;
    sortOrder: z.ZodDefault<z.ZodNumber>;
}, "strict", z.ZodTypeAny, {
    title: string;
    sortOrder: number;
    version: number;
    published: boolean;
    body?: string | undefined;
    videoUrl?: string | undefined;
}, {
    title: string;
    version: number;
    sortOrder?: number | undefined;
    published?: boolean | "true" | "false" | undefined;
    body?: string | undefined;
    videoUrl?: string | undefined;
}>;
export type Pagination = z.infer<typeof paginationSchema>;
export type TicketQuery = z.infer<typeof ticketQuerySchema>;
export type DemoQuery = z.infer<typeof demoQuerySchema>;
export type ResourceQuery = z.infer<typeof resourceQuerySchema>;
export type CreateTicket = z.infer<typeof createTicketSchema>;
export type UpdateTicket = z.infer<typeof updateTicketSchema>;
export type CreateDemo = z.infer<typeof createDemoSchema>;
export type UpdateDemo = z.infer<typeof updateDemoSchema>;
export type ResourceFields = z.infer<typeof createResourceSchema>;
export type UpdateResource = z.infer<typeof updateResourceSchema>;
export declare const resourceVersionSchema: z.ZodObject<Pick<{
    version: z.ZodNumber;
    title: z.ZodString;
    body: z.ZodOptional<z.ZodString>;
    videoUrl: z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>;
    published: z.ZodDefault<z.ZodEffects<z.ZodUnion<[z.ZodBoolean, z.ZodEnum<["true", "false"]>]>, boolean, boolean | "true" | "false">>;
    sortOrder: z.ZodDefault<z.ZodNumber>;
}, "version">, "strict", z.ZodTypeAny, {
    version: number;
}, {
    version: number;
}>;
