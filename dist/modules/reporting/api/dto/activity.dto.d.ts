import { z } from 'zod';
export declare const activityQuerySchema: z.ZodObject<{
    entityType: z.ZodEnum<["Resident", "Room", "Property", "Payment", "Expense"]>;
    entityId: z.ZodString;
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    limit: number;
    entityType: "Property" | "Room" | "Resident" | "Payment" | "Expense";
    entityId: string;
}, {
    entityType: "Property" | "Room" | "Resident" | "Payment" | "Expense";
    entityId: string;
    page?: number | undefined;
    limit?: number | undefined;
}>;
export type ActivityQueryDto = z.infer<typeof activityQuerySchema>;
export declare const notificationsQuerySchema: z.ZodObject<{
    entityType: z.ZodDefault<z.ZodEnum<["ALL", "Resident", "Room", "Property", "Payment", "Expense", "Booking", "Lead"]>>;
    search: z.ZodOptional<z.ZodString>;
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    limit: number;
    entityType: "Property" | "ALL" | "Room" | "Resident" | "Booking" | "Lead" | "Payment" | "Expense";
    search?: string | undefined;
}, {
    search?: string | undefined;
    page?: number | undefined;
    limit?: number | undefined;
    entityType?: "Property" | "ALL" | "Room" | "Resident" | "Booking" | "Lead" | "Payment" | "Expense" | undefined;
}>;
export type NotificationsQueryDto = z.infer<typeof notificationsQuerySchema>;
