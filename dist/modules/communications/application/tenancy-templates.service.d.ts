import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/index.js';
import { PrismaService } from '../../../platform/database/index.js';
import { type WhatsAppAdapter } from '../domain/notification.interfaces.js';
export declare class TenancyTemplatesService {
    private readonly prisma;
    private readonly config;
    private readonly whatsapp;
    constructor(prisma: PrismaService, config: ConfigService<EnvConfig, true>, whatsapp: WhatsAppAdapter);
    run(): Promise<void>;
    private candidates;
    private deliver;
}
