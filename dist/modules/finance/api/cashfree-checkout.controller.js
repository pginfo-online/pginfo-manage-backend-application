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
import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { CashfreeAutopayService } from '../application/cashfree-autopay.service.js';
let CashfreeCheckoutController = class CashfreeCheckoutController {
    autopay;
    constructor(autopay) {
        this.autopay = autopay;
    }
    checkout(input) {
        return this.autopay.checkout(input.token);
    }
};
__decorate([
    Post('checkout'),
    HttpCode(200),
    Header('Cache-Control', 'no-store, private'),
    __param(0, Body(new ZodValidationPipe(z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) })))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CashfreeCheckoutController.prototype, "checkout", null);
CashfreeCheckoutController = __decorate([
    Controller('rent/autopay'),
    __metadata("design:paramtypes", [CashfreeAutopayService])
], CashfreeCheckoutController);
export { CashfreeCheckoutController };
//# sourceMappingURL=cashfree-checkout.controller.js.map