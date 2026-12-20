import { z } from 'zod';
export declare const createLeadSchema: z.ZodObject<{
    propertyId: z.ZodString;
    name: z.ZodString;
    mobile: z.ZodString;
    alternatePhone: z.ZodOptional<z.ZodString>;
    email: z.ZodOptional<z.ZodString>;
    budget: z.ZodOptional<z.ZodNumber>;
    sharingPreference: z.ZodOptional<z.ZodString>;
    source: z.ZodOptional<z.ZodString>;
    visitType: z.ZodOptional<z.ZodString>;
    notes: z.ZodOptional<z.ZodString>;
    visitScheduledAt: z.ZodEffects<z.ZodOptional<z.ZodString>, Date | undefined, string | undefined>;
}, "strip", z.ZodTypeAny, {
    name: string;
    mobile: string;
    propertyId: string;
    email?: string | undefined;
    source?: string | undefined;
    alternatePhone?: string | undefined;
    notes?: string | undefined;
    budget?: number | undefined;
    sharingPreference?: string | undefined;
    visitScheduledAt?: Date | undefined;
    visitType?: string | undefined;
}, {
    name: string;
    mobile: string;
    propertyId: string;
    email?: string | undefined;
    source?: string | undefined;
    alternatePhone?: string | undefined;
    notes?: string | undefined;
    budget?: number | undefined;
    sharingPreference?: string | undefined;
    visitScheduledAt?: string | undefined;
    visitType?: string | undefined;
}>;
export type CreateLeadDto = z.infer<typeof createLeadSchema>;
export declare const updateLeadSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    mobile: z.ZodOptional<z.ZodString>;
    alternatePhone: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    email: z.ZodOptional<z.ZodString>;
    budget: z.ZodOptional<z.ZodNumber>;
    sharingPreference: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodNativeEnum<{
        NEW: "NEW";
        CONTACTED: "CONTACTED";
        VISITED: "VISITED";
        TOKEN_PAID: "TOKEN_PAID";
        CONVERTED: "CONVERTED";
        LOST: "LOST";
    }>>;
    source: z.ZodOptional<z.ZodString>;
    visitType: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    notes: z.ZodOptional<z.ZodString>;
    visitScheduledAt: z.ZodEffects<z.ZodOptional<z.ZodNullable<z.ZodString>>, Date | null | undefined, string | null | undefined>;
}, "strip", z.ZodTypeAny, {
    status?: "NEW" | "CONTACTED" | "VISITED" | "TOKEN_PAID" | "CONVERTED" | "LOST" | undefined;
    name?: string | undefined;
    email?: string | undefined;
    mobile?: string | undefined;
    source?: string | undefined;
    alternatePhone?: string | null | undefined;
    notes?: string | undefined;
    budget?: number | undefined;
    sharingPreference?: string | undefined;
    visitScheduledAt?: Date | null | undefined;
    visitType?: string | null | undefined;
}, {
    status?: "NEW" | "CONTACTED" | "VISITED" | "TOKEN_PAID" | "CONVERTED" | "LOST" | undefined;
    name?: string | undefined;
    email?: string | undefined;
    mobile?: string | undefined;
    source?: string | undefined;
    alternatePhone?: string | null | undefined;
    notes?: string | undefined;
    budget?: number | undefined;
    sharingPreference?: string | undefined;
    visitScheduledAt?: string | null | undefined;
    visitType?: string | null | undefined;
}>;
export type UpdateLeadDto = z.infer<typeof updateLeadSchema>;
export declare const queryLeadsSchema: z.ZodObject<{
    propertyId: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodNativeEnum<{
        NEW: "NEW";
        CONTACTED: "CONTACTED";
        VISITED: "VISITED";
        TOKEN_PAID: "TOKEN_PAID";
        CONVERTED: "CONVERTED";
        LOST: "LOST";
    }>>;
    search: z.ZodOptional<z.ZodString>;
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    limit: number;
    search?: string | undefined;
    status?: "NEW" | "CONTACTED" | "VISITED" | "TOKEN_PAID" | "CONVERTED" | "LOST" | undefined;
    propertyId?: string | undefined;
}, {
    search?: string | undefined;
    status?: "NEW" | "CONTACTED" | "VISITED" | "TOKEN_PAID" | "CONVERTED" | "LOST" | undefined;
    page?: number | undefined;
    limit?: number | undefined;
    propertyId?: string | undefined;
}>;
export type QueryLeadsDto = z.infer<typeof queryLeadsSchema>;
export declare const leadStatsQuerySchema: z.ZodObject<{
    propertyId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    propertyId?: string | undefined;
}, {
    propertyId?: string | undefined;
}>;
export type LeadStatsQueryDto = z.infer<typeof leadStatsQuerySchema>;
export declare const publicJoinSchema: z.ZodObject<{
    propertyId: z.ZodString;
    roomId: z.ZodOptional<z.ZodString>;
    name: z.ZodString;
    mobile: z.ZodString;
    email: z.ZodOptional<z.ZodString>;
    tenantType: z.ZodOptional<z.ZodEnum<["STUDENT", "PROFESSIONAL", "BACHELOR", "FAMILY", "COUPLE", "STAFF", "OTHER"]>>;
    moveInDate: z.ZodOptional<z.ZodString>;
    sharingPreference: z.ZodOptional<z.ZodString>;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    mobile: string;
    propertyId: string;
    email?: string | undefined;
    roomId?: string | undefined;
    tenantType?: "STAFF" | "OTHER" | "STUDENT" | "PROFESSIONAL" | "BACHELOR" | "FAMILY" | "COUPLE" | undefined;
    moveInDate?: string | undefined;
    notes?: string | undefined;
    sharingPreference?: string | undefined;
}, {
    name: string;
    mobile: string;
    propertyId: string;
    email?: string | undefined;
    roomId?: string | undefined;
    tenantType?: "STAFF" | "OTHER" | "STUDENT" | "PROFESSIONAL" | "BACHELOR" | "FAMILY" | "COUPLE" | undefined;
    moveInDate?: string | undefined;
    notes?: string | undefined;
    sharingPreference?: string | undefined;
}>;
export type PublicJoinDto = z.infer<typeof publicJoinSchema>;
