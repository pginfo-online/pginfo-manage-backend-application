var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ConcurrencyError, NotFoundError, } from '../../../common/errors/index.js';
import { PrismaService } from '../../../platform/database/index.js';
let PropertyMealsService = class PropertyMealsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findProperty(db, propertyId, orgId) {
        const property = await db.property.findFirst({
            where: {
                id: propertyId,
                organizationId: orgId,
                status: { not: 'ARCHIVED' },
            },
            select: { mealSchedule: { select: { days: true, version: true } } },
        });
        if (!property)
            throw new NotFoundError('Property', propertyId);
        return property.mealSchedule;
    }
    async get(propertyId, orgId) {
        return ((await this.findProperty(this.prisma, propertyId, orgId)) ?? {
            version: 0,
            days: Array.from({ length: 7 }, () => ({
                breakfast: '',
                lunch: '',
                dinner: '',
            })),
        });
    }
    async save(propertyId, orgId, userId, input) {
        const { days, version } = input;
        try {
            return await this.prisma.$transaction(async (tx) => {
                const current = await this.findProperty(tx, propertyId, orgId);
                if ((current?.version ?? 0) !== version)
                    throw new ConcurrencyError('Meal schedule');
                if (version === 0) {
                    await tx.propertyMealSchedule.create({ data: { propertyId, days } });
                }
                else {
                    const saved = await tx.propertyMealSchedule.updateMany({
                        where: { propertyId, version },
                        data: { days, version: { increment: 1 } },
                    });
                    if (saved.count !== 1)
                        throw new ConcurrencyError('Meal schedule');
                }
                await tx.auditLog.create({
                    data: {
                        organizationId: orgId,
                        propertyId,
                        userId,
                        entityType: 'Property',
                        entityId: propertyId,
                        action: 'property.meal_schedule.updated',
                        metadata: { version: version + 1 },
                    },
                });
                return { days, version: version + 1 };
            });
        }
        catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002') {
                throw new ConcurrencyError('Meal schedule');
            }
            throw error;
        }
    }
};
PropertyMealsService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], PropertyMealsService);
export { PropertyMealsService };
//# sourceMappingURL=property-meals.service.js.map