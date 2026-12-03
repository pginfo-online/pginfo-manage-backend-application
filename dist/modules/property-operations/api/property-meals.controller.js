var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { Body, Controller, Get, Param, ParseUUIDPipe, Put, UseGuards, } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { CurrentOrgId, CurrentUserId, JwtAuthGuard, } from '../../../platform/authentication/index.js';
import { OrgRolesGuard, RequireOrgGuard, RequireOrgRoles, } from '../../../platform/authorization/index.js';
import { PropertyMealsService } from '../application/property-meals.service.js';
const meal = z.string().trim().max(240);
const mealScheduleSchema = z
    .object({
    version: z.number().int().min(0),
    days: z
        .array(z
        .object({
        breakfast: meal,
        lunch: meal,
        dinner: meal,
    })
        .strict())
        .length(7),
})
    .strict();
let PropertyMealsController = class PropertyMealsController {
    meals;
    constructor(meals) {
        this.meals = meals;
    }
    get(propertyId, orgId) {
        return this.meals.get(propertyId, orgId);
    }
    save(propertyId, input, orgId, userId) {
        return this.meals.save(propertyId, orgId, userId, input);
    }
};
__decorate([
    Get(),
    __param(0, Param('propertyId', ParseUUIDPipe)),
    __param(1, CurrentOrgId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], PropertyMealsController.prototype, "get", null);
__decorate([
    Put(),
    RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER'),
    __param(0, Param('propertyId', ParseUUIDPipe)),
    __param(1, Body(new ZodValidationPipe(mealScheduleSchema))),
    __param(2, CurrentOrgId()),
    __param(3, CurrentUserId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, String]),
    __metadata("design:returntype", void 0)
], PropertyMealsController.prototype, "save", null);
PropertyMealsController = __decorate([
    Controller('properties/:propertyId/meal-schedule'),
    UseGuards(JwtAuthGuard, RequireOrgGuard, OrgRolesGuard),
    __metadata("design:paramtypes", [PropertyMealsService])
], PropertyMealsController);
export { PropertyMealsController };
//# sourceMappingURL=property-meals.controller.js.map