import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Header,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { renderReceipt } from '../infrastructure/receipt-pdf.js';
import { PaymentsService } from '../application/payments.service.js';
import {
  recordPaymentSchema,
  queryPaymentsSchema,
  type RecordPaymentDto,
  type QueryPaymentsDto,
} from './dto/payment.dto.js';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import {
  JwtAuthGuard,
  CurrentOrgId,
  CurrentUserId,
} from '../../../platform/authentication/index.js';
import {
  RequireOrgGuard,
  RequireOrgRoles,
  OrgRolesGuard,
} from '../../../platform/authorization/index.js';

@ApiTags('Finance: Payments & Collections')
@Controller('payments')
@UseGuards(JwtAuthGuard, RequireOrgGuard, OrgRolesGuard)
@ApiBearerAuth('JWT')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('record')
  @HttpCode(HttpStatus.CREATED)
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER', 'STAFF')
  @ApiOperation({
    summary: 'Record manual/offline payment (Cash, UPI, Cheque, Bank Transfer)',
  })
  @ApiResponse({ status: 201, description: 'Payment recorded and allocated' })
  async recordPayment(
    @Body(new ZodValidationPipe(recordPaymentSchema)) dto: RecordPaymentDto,
    @CurrentOrgId() orgId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.paymentsService.recordPayment(dto, orgId, userId);
  }

  @Get()
  @ApiOperation({ summary: 'List payments with filters and pagination' })
  @ApiResponse({ status: 200, description: 'Paginated payments list' })
  async findAll(
    @Query(new ZodValidationPipe(queryPaymentsSchema)) query: QueryPaymentsDto,
    @CurrentOrgId() orgId: string,
  ) {
    return this.paymentsService.findAll(orgId, query);
  }

  @Get(':id/receipt.pdf')
  @Header('Cache-Control', 'private, no-store')
  async getReceiptPdf(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentOrgId() orgId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const receipt = await this.paymentsService.getReceipt(id, orgId);
    const pdf = await renderReceipt(receipt);
    response.setHeader(
      'Content-Disposition',
      `inline; filename="${receipt.receiptNumber}.pdf"`,
    );
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      length: pdf.length,
    });
  }

  @Get(':id/receipt')
  @ApiOperation({ summary: 'Download or view official payment receipt' })
  @ApiResponse({ status: 200, description: 'Payment receipt data' })
  async getReceipt(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentOrgId() orgId: string,
  ) {
    return this.paymentsService.getReceipt(id, orgId);
  }
}
