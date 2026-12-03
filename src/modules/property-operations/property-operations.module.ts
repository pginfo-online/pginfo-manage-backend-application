import { Module } from '@nestjs/common';
import { PropertiesController } from './api/properties.controller.js';
import { RoomsController } from './api/rooms.controller.js';
import { PropertiesService } from './application/properties.service.js';
import { PropertyMealsController } from './api/property-meals.controller.js';
import { PropertyMealsService } from './application/property-meals.service.js';
import { RoomsService } from './application/rooms.service.js';

@Module({
  controllers: [PropertiesController, RoomsController, PropertyMealsController],
  providers: [PropertiesService, RoomsService, PropertyMealsService],
  exports: [PropertiesService, RoomsService],
})
export class PropertyOperationsModule {}
