import { z } from 'zod';
export declare const dashboardQuerySchema: z.ZodEffects<z.ZodObject<{
    propertyId: z.ZodOptional<z.ZodString>;
    month: z.ZodOptional<z.ZodNumber>;
    year: z.ZodOptional<z.ZodNumber>;
    fy: z.ZodOptional<z.ZodEnum<["true"]>>;
}, "strip", z.ZodTypeAny, {
    year?: number | undefined;
    propertyId?: string | undefined;
    month?: number | undefined;
    fy?: "true" | undefined;
}, {
    year?: number | undefined;
    propertyId?: string | undefined;
    month?: number | undefined;
    fy?: "true" | undefined;
}>, {
    year?: number | undefined;
    propertyId?: string | undefined;
    month?: number | undefined;
    fy?: "true" | undefined;
}, {
    year?: number | undefined;
    propertyId?: string | undefined;
    month?: number | undefined;
    fy?: "true" | undefined;
}>;
export type DashboardQueryDto = z.infer<typeof dashboardQuerySchema>;
export declare const dashboardPropertiesQuerySchema: z.ZodObject<{
    search: z.ZodDefault<z.ZodString>;
    page: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    search: string;
    page: number;
}, {
    search?: string | undefined;
    page?: number | undefined;
}>;
export type DashboardPropertiesQueryDto = z.infer<typeof dashboardPropertiesQuerySchema>;
export declare const periodSchema: z.ZodObject<{
    propertyId: z.ZodOptional<z.ZodString>;
    range: z.ZodEnum<["today", "month", "lastMonth", "year", "lastYear"]>;
}, "strip", z.ZodTypeAny, {
    range: "year" | "month" | "today" | "lastMonth" | "lastYear";
    propertyId?: string | undefined;
}, {
    range: "year" | "month" | "today" | "lastMonth" | "lastYear";
    propertyId?: string | undefined;
}>;
export type PeriodQuery = z.infer<typeof periodSchema>;
