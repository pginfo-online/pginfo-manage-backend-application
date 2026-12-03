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
import { Body, Controller, Get, Header, HttpCode, Post, Res, } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { cashfreeCheckoutPage } from './cashfree-checkout.page.js';
import { z } from 'zod';
import { rentReminderTokenPattern } from '../domain/rent-reminder-link.js';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { MoneyLinksService } from '../application/money-links.service.js';
import { CashfreeAutopayService } from '../application/cashfree-autopay.service.js';
let CashfreeCheckoutController = class CashfreeCheckoutController {
    autopay;
    links;
    constructor(autopay, links) {
        this.autopay = autopay;
        this.links = links;
    }
    autopayPage(response) {
        this.page(response, 'autopay');
    }
    paymentPage(response) {
        this.page(response, 'payment');
    }
    reminderPage(response) {
        this.page(response, 'reminder');
    }
    reminderCheckout(input) {
        return this.links.openReminder(input.token);
    }
    page(response, kind) {
        const nonce = randomBytes(18).toString('base64');
        response
            .set({
            'Cache-Control': 'no-store, private',
            'Referrer-Policy': 'no-referrer',
            'Content-Security-Policy': [
                "default-src 'none'",
                "base-uri 'none'",
                "frame-ancestors 'none'",
                `script-src 'nonce-${nonce}' https://sdk.cashfree.com`,
                `style-src 'nonce-${nonce}'`,
                "connect-src 'self' https://*.cashfree.com",
                'frame-src https://*.cashfree.com',
                "form-action 'self' https://*.cashfree.com",
            ].join('; '),
        })
            .type('html')
            .send(cashfreeCheckoutPage(nonce, kind));
    }
    returnFromCheckout(response) {
        this.page(response, 'autopay');
    }
    returnFromPayment(response) {
        this.page(response, 'payment');
    }
    paymentCheckout(input) {
        return this.links.checkout(input.token);
    }
    checkout(input) {
        return this.autopay.checkout(input.token);
    }
};
__decorate([
    Get('autopay'),
    __param(0, Res()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CashfreeCheckoutController.prototype, "autopayPage", null);
__decorate([
    Get('pay'),
    __param(0, Res()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CashfreeCheckoutController.prototype, "paymentPage", null);
__decorate([
    Get('reminder'),
    __param(0, Res()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CashfreeCheckoutController.prototype, "reminderPage", null);
__decorate([
    Post('reminder/checkout'),
    HttpCode(200),
    Header('Cache-Control', 'no-store, private'),
    __param(0, Body(new ZodValidationPipe(z.object({ token: z.string().regex(rentReminderTokenPattern) })))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CashfreeCheckoutController.prototype, "reminderCheckout", null);
__decorate([
    Post('autopay'),
    __param(0, Res()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CashfreeCheckoutController.prototype, "returnFromCheckout", null);
__decorate([
    Post('pay'),
    __param(0, Res()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CashfreeCheckoutController.prototype, "returnFromPayment", null);
__decorate([
    Post('pay/checkout'),
    HttpCode(200),
    Header('Cache-Control', 'no-store, private'),
    __param(0, Body(new ZodValidationPipe(z.object({
        token: z
            .string()
            .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[A-Za-z0-9_-]{43}$/),
    })))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CashfreeCheckoutController.prototype, "paymentCheckout", null);
__decorate([
    Post('autopay/checkout'),
    HttpCode(200),
    Header('Cache-Control', 'no-store, private'),
    __param(0, Body(new ZodValidationPipe(z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) })))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CashfreeCheckoutController.prototype, "checkout", null);
CashfreeCheckoutController = __decorate([
    Controller('rent'),
    __metadata("design:paramtypes", [CashfreeAutopayService,
        MoneyLinksService])
], CashfreeCheckoutController);
export { CashfreeCheckoutController };
//# sourceMappingURL=cashfree-checkout.controller.js.map