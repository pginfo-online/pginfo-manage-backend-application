import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { CashfreeRentService } from '../../modules/finance/application/cashfree-rent.service.js';
export declare class CashfreeWebhookController {
    private readonly rent;
    constructor(rent: CashfreeRentService);
    handle(request: RawBodyRequest<Request>, timestamp?: string, signature?: string): Promise<{
        received: boolean;
    }>;
}
