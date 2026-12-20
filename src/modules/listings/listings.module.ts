import { CatalogueWrite } from './admin/catalogue.write.js';
import { CatalogueRead } from './admin/catalogue.read.js';
import { CatalogueController } from './admin/catalogue.controller.js';
import { DiningAdminController } from './api/dining-admin.controller.js';
import { BuffetsController } from './api/buffets.controller.js';
import { Module, type OnModuleInit } from '@nestjs/common';
import { AuthenticationModule } from '../../platform/authentication/index.js';
import { StorageModule } from '../../platform/storage/index.js';
import { IdentityModule } from '../identity/identity.module.js';
import { PlatformAdminGuard } from '../admin/authorization/admin-authorization.js';
import { ListingsAccountController } from './api/listings-account.controller.js';
import { ListingsMediaController } from './api/listings-media.controller.js';
import { ListingsModerationController } from './api/listings-moderation.controller.js';
import { ListingsPublicController } from './api/listings-public.controller.js';
import { ListingsAccountService } from './application/listings-account.service.js';
import { ListingsDirectoryService } from './application/listings-directory.service.js';
import { ListingsMediaService } from './application/listings-media.service.js';
import { ListingsModerationService } from './application/listings-moderation.service.js';
import { ListingsSearchService } from './application/listings-search.service.js';
import { GoogleMapsService } from './infrastructure/google-maps.service.js';
import { ListingsCacheService } from './infrastructure/listings-cache.service.js';
import { ListingsMongoService } from './infrastructure/listings-mongo.service.js';

@Module({
  imports: [AuthenticationModule, StorageModule, IdentityModule],
  controllers: [
    CatalogueController,
    BuffetsController,
    DiningAdminController,
    ListingsPublicController,
    ListingsAccountController,
    ListingsMediaController,
    ListingsModerationController,
  ],
  providers: [
    CatalogueWrite,
    CatalogueRead,
    ListingsMongoService,
    ListingsCacheService,
    GoogleMapsService,
    ListingsDirectoryService,
    ListingsSearchService,
    ListingsMediaService,
    ListingsAccountService,
    ListingsModerationService,
    PlatformAdminGuard,
  ],
  exports: [
    ListingsMongoService,
    ListingsDirectoryService,
    ListingsSearchService,
    ListingsAccountService,
  ],
})
export class ListingsModule implements OnModuleInit {
  constructor(private readonly mongo: ListingsMongoService) {}

  onModuleInit() {
    // Non-blocking background index verification when MongoDB is configured
    void this.mongo.ensureIndexesOnce();
  }
}
