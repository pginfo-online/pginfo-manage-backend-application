import { PrismaService } from '../../../platform/database/index.js';
import { CashfreeAdapter } from '../infrastructure/cashfree.adapter.js';
import { MoneyService } from './money.service.js';
import { RentSplitsService } from './rent-splits.service.js';
export declare class MoneyLinksService {
    private readonly prisma;
    private readonly gateway;
    private readonly money;
    private readonly splits;
    constructor(prisma: PrismaService, gateway: CashfreeAdapter, money: MoneyService, splits: RentSplitsService);
    create(residentId: string, org: string, user?: string, kind?: 'link' | 'qr'): Promise<{
        qrImageUrl?: string | undefined;
        paymentId: string;
        paymentLink: string;
        amount: number;
        expiresAt: Date;
    }>;
}
