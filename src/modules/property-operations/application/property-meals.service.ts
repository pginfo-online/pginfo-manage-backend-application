import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ConcurrencyError,
  NotFoundError,
} from '../../../common/errors/index.js';
import { PrismaService } from '../../../platform/database/index.js';
import type { MealScheduleInput } from '../api/property-meals.controller.js';

@Injectable()
export class PropertyMealsService {
  constructor(private readonly prisma: PrismaService) {}

  private async findProperty(
    db: Prisma.TransactionClient,
    propertyId: string,
    orgId: string,
  ) {
    const property = await db.property.findFirst({
      where: {
        id: propertyId,
        organizationId: orgId,
        status: { not: 'ARCHIVED' },
      },
      select: { mealSchedule: { select: { days: true, version: true } } },
    });
    if (!property) throw new NotFoundError('Property', propertyId);
    return property.mealSchedule;
  }

  async get(propertyId: string, orgId: string) {
    return (
      (await this.findProperty(this.prisma, propertyId, orgId)) ?? {
        version: 0,
        days: Array.from({ length: 7 }, () => ({
          breakfast: '',
          lunch: '',
          dinner: '',
        })),
      }
    );
  }

  async save(
    propertyId: string,
    orgId: string,
    userId: string,
    input: MealScheduleInput,
  ) {
    const { days, version } = input;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await this.findProperty(tx, propertyId, orgId);
        if ((current?.version ?? 0) !== version)
          throw new ConcurrencyError('Meal schedule');

        if (version === 0) {
          await tx.propertyMealSchedule.create({ data: { propertyId, days } });
        } else {
          const saved = await tx.propertyMealSchedule.updateMany({
            where: { propertyId, version },
            data: { days, version: { increment: 1 } },
          });
          if (saved.count !== 1) throw new ConcurrencyError('Meal schedule');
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
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConcurrencyError('Meal schedule');
      }
      throw error;
    }
  }
}
