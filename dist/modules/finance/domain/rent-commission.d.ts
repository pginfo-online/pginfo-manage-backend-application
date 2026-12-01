import type { RentCommissionType } from '@prisma/client';
import { z } from 'zod';
export declare const rentCommissionSchema: z.ZodDiscriminatedUnion<"type", [z.ZodObject<{
    type: z.ZodLiteral<"PERCENTAGE">;
    value: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    type: "PERCENTAGE";
    value: number;
}, {
    type: "PERCENTAGE";
    value: number;
}>, z.ZodObject<{
    type: z.ZodLiteral<"FIXED">;
    value: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    type: "FIXED";
    value: number;
}, {
    type: "FIXED";
    value: number;
}>, z.ZodObject<{
    type: z.ZodLiteral<"EXEMPT">;
    value: z.ZodLiteral<0>;
}, "strip", z.ZodTypeAny, {
    type: "EXEMPT";
    value: 0;
}, {
    type: "EXEMPT";
    value: 0;
}>]>;
export type RentCommissionPolicy = {
    type: RentCommissionType;
    value: number;
};
export declare function calculateRentSplit(amount: number, policy: RentCommissionPolicy): {
    commissionAmount: number;
    ownerAmount: number;
};
