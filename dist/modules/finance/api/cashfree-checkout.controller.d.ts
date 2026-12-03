import type { Response } from 'express';
import { MoneyLinksService } from '../application/money-links.service.js';
import { CashfreeAutopayService } from '../application/cashfree-autopay.service.js';
export declare class CashfreeCheckoutController {
    private readonly autopay;
    private readonly links;
    constructor(autopay: CashfreeAutopayService, links: MoneyLinksService);
    autopayPage(response: Response): void;
    paymentPage(response: Response): void;
    reminderPage(response: Response): void;
    reminderCheckout(input: {
        token: string;
    }): Promise<{
        paymentLink: string;
    }>;
    private page;
    returnFromCheckout(response: Response): void;
    returnFromPayment(response: Response): void;
    paymentCheckout(input: {
        token: string;
    }): Promise<{
        status: string;
        session: string | null;
        mode: any;
        rentAmount: number;
    }>;
    checkout(input: {
        token: string;
    }): Promise<{
        mode: any;
        status: string;
        session: string | null;
        rentAmount: number;
        billingDay: number;
        mandateChannel: import("@prisma/client").$Enums.MandateChannel;
        tenureMonths: number;
        mandateEndsAt: Date | null;
        property: string;
    }>;
}
