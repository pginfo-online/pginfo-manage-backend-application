import { CashfreeAutopayService } from '../application/cashfree-autopay.service.js';
export declare class CashfreeCheckoutController {
    private readonly autopay;
    constructor(autopay: CashfreeAutopayService);
    checkout(input: {
        token: string;
    }): Promise<{
        mode: any;
        status: string;
        session: string | null | undefined;
        rentAmount: number;
        billingDay: number;
        property: string;
    }>;
}
