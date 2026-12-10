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

@Module({
  imports: [AuthenticationModule, StorageModule, AdminModule],
  controllers: [SupportController, AdminSupportController],
  providers: [
    SupportMediaService,
    SupportQueriesService,
    SupportRequestsService,
    SupportResourcesService,
  ],
})
export class SupportModule {}
