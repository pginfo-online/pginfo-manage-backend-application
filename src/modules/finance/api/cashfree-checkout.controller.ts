import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Res,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Response } from 'express';
import { cashfreeCheckoutPage } from './cashfree-checkout.page.js';
import { z } from 'zod';
import { rentReminderTokenPattern } from '../domain/rent-reminder-link.js';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { MoneyLinksService } from '../application/money-links.service.js';
import { CashfreeAutopayService } from '../application/cashfree-autopay.service.js';

@Controller('rent')
export class CashfreeCheckoutController {
  constructor(
    private readonly autopay: CashfreeAutopayService,
    private readonly links: MoneyLinksService,
  ) {}

  @Get('autopay')
  autopayPage(@Res() response: Response) {
    this.page(response, 'autopay');
  }

  @Get('pay')
  paymentPage(@Res() response: Response) {
    this.page(response, 'payment');
  }

  @Get('reminder')
  reminderPage(@Res() response: Response) {
    this.page(response, 'reminder');
  }

  @Post('reminder/checkout')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store, private')
  reminderCheckout(
    @Body(
      new ZodValidationPipe(
        z.object({ token: z.string().regex(rentReminderTokenPattern) }),
      ),
    )
    input: {
      token: string;
    },
  ) {
    return this.links.openReminder(input.token);
  }

  private page(response: Response, kind: 'autopay' | 'payment' | 'reminder') {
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

  // Cashfree may return the customer through a form POST.
  @Post('autopay')
  returnFromCheckout(@Res() response: Response) {
    this.page(response, 'autopay');
  }

  @Post('pay')
  returnFromPayment(@Res() response: Response) {
    this.page(response, 'payment');
  }

  @Post('pay/checkout')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store, private')
  paymentCheckout(
    @Body(
      new ZodValidationPipe(
        z.object({
          token: z
            .string()
            .regex(
              /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[A-Za-z0-9_-]{43}$/,
            ),
        }),
      ),
    )
    input: {
      token: string;
    },
  ) {
    return this.links.checkout(input.token);
  }

  @Post('autopay/checkout')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store, private')
  checkout(
    @Body(
      new ZodValidationPipe(
        z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }),
      ),
    )
    input: {
      token: string;
    },
  ) {
    return this.autopay.checkout(input.token);
  }
}
