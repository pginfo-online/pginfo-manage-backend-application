import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import {
  CurrentOrgId,
  CurrentUserId,
  JwtAuthGuard,
} from '../../../platform/authentication/index.js';
import {
  OrgRolesGuard,
  RequireOrgGuard,
  RequireOrgRoles,
} from '../../../platform/authorization/index.js';
import { PropertyMealsService } from '../application/property-meals.service.js';

const meal = z.string().trim().max(240);
const mealScheduleSchema = z
  .object({
    version: z.number().int().min(0),
    days: z
      .array(
        z
          .object({
            breakfast: meal,
            lunch: meal,
            dinner: meal,
          })
          .strict(),
      )
      .length(7),
  })
  .strict();

export type MealScheduleInput = z.infer<typeof mealScheduleSchema>;

@Controller('properties/:propertyId/meal-schedule')
@UseGuards(JwtAuthGuard, RequireOrgGuard, OrgRolesGuard)
export class PropertyMealsController {
  constructor(private readonly meals: PropertyMealsService) {}

  @Get()
  get(
    @Param('propertyId', ParseUUIDPipe) propertyId: string,
    @CurrentOrgId() orgId: string,
  ) {
    return this.meals.get(propertyId, orgId);
  }

  @Put()
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER')
  save(
    @Param('propertyId', ParseUUIDPipe) propertyId: string,
    @Body(new ZodValidationPipe(mealScheduleSchema)) input: MealScheduleInput,
    @CurrentOrgId() orgId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.meals.save(propertyId, orgId, userId, input);
  }
}
