import { z } from 'zod';
import { PropertyMealsService } from '../application/property-meals.service.js';
declare const mealScheduleSchema: z.ZodObject<{
    version: z.ZodNumber;
    days: z.ZodArray<z.ZodObject<{
        breakfast: z.ZodString;
        lunch: z.ZodString;
        dinner: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        breakfast: string;
        lunch: string;
        dinner: string;
    }, {
        breakfast: string;
        lunch: string;
        dinner: string;
    }>, "many">;
}, "strict", z.ZodTypeAny, {
    days: {
        breakfast: string;
        lunch: string;
        dinner: string;
    }[];
    version: number;
}, {
    days: {
        breakfast: string;
        lunch: string;
        dinner: string;
    }[];
    version: number;
}>;
export type MealScheduleInput = z.infer<typeof mealScheduleSchema>;
export declare class PropertyMealsController {
    private readonly meals;
    constructor(meals: PropertyMealsService);
    get(propertyId: string, orgId: string): Promise<{
        days: import("@prisma/client/runtime/library").JsonValue;
        version: number;
    } | {
        version: number;
        days: {
            breakfast: string;
            lunch: string;
            dinner: string;
        }[];
    }>;
    save(propertyId: string, input: MealScheduleInput, orgId: string, userId: string): Promise<{
        days: {
            breakfast: string;
            lunch: string;
            dinner: string;
        }[];
        version: number;
    }>;
}
export {};
