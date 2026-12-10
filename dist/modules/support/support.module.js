var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module } from '@nestjs/common';
import { AuthenticationModule } from '../../platform/authentication/index.js';
import { StorageModule } from '../../platform/storage/index.js';
import { AdminModule } from '../admin/admin.module.js';
import { AdminSupportController } from './api/admin-support.controller.js';
import { SupportController } from './api/support.controller.js';
import { SupportMediaService } from './application/support-media.service.js';
import { SupportQueriesService } from './application/support-queries.service.js';
import { SupportRequestsService } from './application/support-requests.service.js';
import { SupportResourcesService } from './application/support-resources.service.js';
let SupportModule = class SupportModule {
};
SupportModule = __decorate([
    Module({
        imports: [AuthenticationModule, StorageModule, AdminModule],
        controllers: [SupportController, AdminSupportController],
        providers: [
            SupportMediaService,
            SupportQueriesService,
            SupportRequestsService,
            SupportResourcesService,
        ],
    })
], SupportModule);
export { SupportModule };
//# sourceMappingURL=support.module.js.map