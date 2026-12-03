import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/index.js';
import { PrismaService } from '../../../platform/database/index.js';
import { CashfreeAdapter } from '../infrastructure/cashfree.adapter.js';
import { MoneyService } from './money.service.js';
import { RentSplitsService } from './rent-splits.service.js';
export declare class MoneyLinksService {
    private readonly prisma;
    private readonly gateway;
    private readonly money;
    private readonly splits;
    private readonly config;
    constructor(prisma: PrismaService, gateway: CashfreeAdapter, money: MoneyService, splits: RentSplitsService, config: ConfigService<EnvConfig, true>);
    create(residentId: string, org: string, user?: string, kind?: 'link' | 'qr', reminderProperty?: string): Promise<{
        qrImageUrl?: string | undefined;
        paymentId: string;
        paymentLink: string;
        amount: number;
        expiresAt: Date;
    }>;
    private saveCheckout;
    openReminder(token: string): Promise<{
        paymentLink: string;
    }>;
    private sign;
    checkout(token: string): Promise<{
        status: string;
        session: string | null;
        mode: any;
        rentAmount: number;
    }>;
    private verifyOrder;
}
