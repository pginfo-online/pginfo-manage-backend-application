import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../platform/database/index.js';
import type { EnvConfig } from '../../../config/index.js';
import { type WhatsAppAdapter } from '../../communications/domain/notification.interfaces.js';
export declare class RentNotificationsService {
    private readonly prisma;
    private readonly config;
    private readonly whatsapp;
    constructor(prisma: PrismaService, config: ConfigService<EnvConfig, true>, whatsapp: WhatsAppAdapter);
    sendLink(input: {
        paymentId: string;
        paymentLink: string;
        amount: number;
    }, orgId: string, actor: string): Promise<import("../../communications/domain/notification.interfaces.js").NotificationResult>;
    sendPaymentStage(input: {
        paymentId: string;
        templateName: 'rent_autopay_failed_fallback' | 'rent_refund_confirmation';
        key: string;
        values: string[] | (() => Promise<string[]>);
    }): Promise<void>;
    confirm(id: string): Promise<void>;
}
