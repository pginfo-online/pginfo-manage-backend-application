import { z } from 'zod';
export declare const createAnnouncementSchema: z.ZodObject<{
    propertyId: z.ZodOptional<z.ZodString>;
    scope: z.ZodDefault<z.ZodNativeEnum<{
        ORGANIZATION: "ORGANIZATION";
        PROPERTY: "PROPERTY";
    }>>;
    title: z.ZodString;
    body: z.ZodString;
    scheduledAt: z.ZodEffects<z.ZodOptional<z.ZodString>, Date | undefined, string | undefined>;
}, "strip", z.ZodTypeAny, {
    title: string;
    scope: "ORGANIZATION" | "PROPERTY";
    body: string;
    propertyId?: string | undefined;
    scheduledAt?: Date | undefined;
}, {
    title: string;
    body: string;
    propertyId?: string | undefined;
    scope?: "ORGANIZATION" | "PROPERTY" | undefined;
    scheduledAt?: string | undefined;
}>;
export type CreateAnnouncementDto = z.infer<typeof createAnnouncementSchema>;
export declare const sendRentReminderSchema: z.ZodObject<{
    residentIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    residentId: z.ZodOptional<z.ZodString>;
    propertyId: z.ZodOptional<z.ZodString>;
    channel: z.ZodDefault<z.ZodEnum<["WHATSAPP", "EMAIL", "BOTH"]>>;
    kind: z.ZodOptional<z.ZodEnum<["rent", "autopay"]>>;
}, "strip", z.ZodTypeAny, {
    channel: "BOTH" | "WHATSAPP" | "EMAIL";
    propertyId?: string | undefined;
    kind?: "rent" | "autopay" | undefined;
    residentId?: string | undefined;
    residentIds?: string[] | undefined;
}, {
    propertyId?: string | undefined;
    kind?: "rent" | "autopay" | undefined;
    residentId?: string | undefined;
    residentIds?: string[] | undefined;
    channel?: "BOTH" | "WHATSAPP" | "EMAIL" | undefined;
}>;
export type SendRentReminderDto = z.infer<typeof sendRentReminderSchema>;
export declare const queueRentReminderSchema: z.ZodObject<Omit<{
    residentIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    residentId: z.ZodOptional<z.ZodString>;
    propertyId: z.ZodOptional<z.ZodString>;
    channel: z.ZodDefault<z.ZodEnum<["WHATSAPP", "EMAIL", "BOTH"]>>;
    kind: z.ZodOptional<z.ZodEnum<["rent", "autopay"]>>;
}, "residentId"> & {
    requestId: z.ZodString;
}, "strict", z.ZodTypeAny, {
    requestId: string;
    channel: "BOTH" | "WHATSAPP" | "EMAIL";
    propertyId?: string | undefined;
    kind?: "rent" | "autopay" | undefined;
    residentIds?: string[] | undefined;
}, {
    requestId: string;
    propertyId?: string | undefined;
    kind?: "rent" | "autopay" | undefined;
    residentIds?: string[] | undefined;
    channel?: "BOTH" | "WHATSAPP" | "EMAIL" | undefined;
}>;
export declare const queryAnnouncementsSchema: z.ZodObject<{
    propertyId: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodNativeEnum<{
        DRAFT: "DRAFT";
        SCHEDULED: "SCHEDULED";
        SENDING: "SENDING";
        SENT: "SENT";
        FAILED: "FAILED";
    }>>;
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    limit: number;
    status?: "FAILED" | "DRAFT" | "SCHEDULED" | "SENDING" | "SENT" | undefined;
    propertyId?: string | undefined;
}, {
    status?: "FAILED" | "DRAFT" | "SCHEDULED" | "SENDING" | "SENT" | undefined;
    page?: number | undefined;
    limit?: number | undefined;
    propertyId?: string | undefined;
}>;
export type QueryAnnouncementsDto = z.infer<typeof queryAnnouncementsSchema>;
