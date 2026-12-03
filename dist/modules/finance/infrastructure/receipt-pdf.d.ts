import type { PaymentsService } from '../application/payments.service.js';
type Receipt = Awaited<ReturnType<PaymentsService['getReceipt']>>;
export declare function renderReceipt(receipt: Receipt): Promise<Buffer>;
export {};
