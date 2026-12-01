import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { CashfreeRentService } from '../../modules/finance/application/cashfree-rent.service.js';

@Controller('webhooks')
export class CashfreeWebhookController {
  constructor(private readonly rent: CashfreeRentService) {}

  @Post('cashfree')
  @HttpCode(200)
  handle(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-webhook-timestamp') timestamp?: string,
    @Headers('x-webhook-signature') signature?: string,
  ) {
    if (!request.rawBody || !timestamp || !signature)
      throw new BadRequestException(
        'Missing Cashfree webhook body or signature',
      );
    return this.rent.handleWebhook(request.rawBody, timestamp, signature);
  }
}
