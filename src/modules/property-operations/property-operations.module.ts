import { Module } from '@nestjs/common';
import { PropertiesController } from './api/properties.controller.js';
import { PropertyExtrasController } from './api/property-extras.controller.js';
import { PublicListingsController } from './api/public-listings.controller.js';
import { RoomsController } from './api/rooms.controller.js';
import { PropertiesService } from './application/properties.service.js';
import { PropertyOpsExtrasService } from './application/property-ops-extras.service.js';
import { PropertyMealsController } from './api/property-meals.controller.js';
import { PropertyMealsService } from './application/property-meals.service.js';
import { RoomsService } from './application/rooms.service.js';

@Module({
  // Keep PropertyExtrasController before PropertiesController so literal routes
  // like /properties/listings-overview resolve before /properties/:id.
  controllers: [
    PropertyExtrasController,
    PublicListingsController,
    PropertiesController,
    RoomsController,
    PropertyMealsController,
  ],
  providers: [
    PropertiesService,
    PropertyOpsExtrasService,
    RoomsService,
    PropertyMealsService,
  ],
  exports: [PropertiesService, PropertyOpsExtrasService, RoomsService],
})
export class PropertyOperationsModule {}
