import { Module } from '@nestjs/common';
import { LeadsController } from './api/leads.controller.js';
import { PublicJoinController } from './api/public-join.controller.js';
import { LeadsService } from './application/leads.service.js';

@Module({
  controllers: [LeadsController, PublicJoinController],
  providers: [LeadsService],
  exports: [LeadsService],
})
export class LeadsModule {}
