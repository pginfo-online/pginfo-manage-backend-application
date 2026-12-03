import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../platform/database/index.js';
import type { MealScheduleInput } from '../api/property-meals.controller.js';
export declare class PropertyMealsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private findProperty;
    get(propertyId: string, orgId: string): Promise<{
        days: Prisma.JsonValue;
        version: number;
    } | {
        version: number;
        days: {
            breakfast: string;
            lunch: string;
            dinner: string;
        }[];
    }>;
    save(propertyId: string, orgId: string, userId: string, input: MealScheduleInput): Promise<{
        days: {
            breakfast: string;
            lunch: string;
            dinner: string;
        }[];
        version: number;
    }>;
}
