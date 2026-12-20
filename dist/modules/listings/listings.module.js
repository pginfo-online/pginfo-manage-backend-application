var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { CatalogueWrite } from './admin/catalogue.write.js';
import { CatalogueRead } from './admin/catalogue.read.js';
import { CatalogueController } from './admin/catalogue.controller.js';
import { DiningAdminController } from './api/dining-admin.controller.js';
import { BuffetsController } from './api/buffets.controller.js';
import { Module } from '@nestjs/common';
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
let ListingsModule = class ListingsModule {
    mongo;
    constructor(mongo) {
        this.mongo = mongo;
    }
    onModuleInit() {
        void this.mongo.ensureIndexesOnce();
    }
};
ListingsModule = __decorate([
    Module({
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
    }),
    __metadata("design:paramtypes", [ListingsMongoService])
], ListingsModule);
export { ListingsModule };
//# sourceMappingURL=listings.module.js.map