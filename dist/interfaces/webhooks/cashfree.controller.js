var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { BadRequestException, Controller, Headers, HttpCode, Post, Req, } from '@nestjs/common';
import { CashfreeRentService } from '../../modules/finance/application/cashfree-rent.service.js';
let CashfreeWebhookController = class CashfreeWebhookController {
    rent;
    constructor(rent) {
        this.rent = rent;
    }
    handle(request, timestamp, signature) {
        if (!request.rawBody || !timestamp || !signature)
            throw new BadRequestException('Missing Cashfree webhook body or signature');
        return this.rent.handleWebhook(request.rawBody, timestamp, signature);
    }
};
__decorate([
    Post('cashfree'),
    HttpCode(200),
    __param(0, Req()),
    __param(1, Headers('x-webhook-timestamp')),
    __param(2, Headers('x-webhook-signature')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], CashfreeWebhookController.prototype, "handle", null);
CashfreeWebhookController = __decorate([
    Controller('webhooks'),
    __metadata("design:paramtypes", [CashfreeRentService])
], CashfreeWebhookController);
export { CashfreeWebhookController };
//# sourceMappingURL=cashfree.controller.js.map