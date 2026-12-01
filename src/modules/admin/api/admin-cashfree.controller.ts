import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { JwtAuthGuard } from '../../../platform/authentication/index.js';
import { PrismaService } from '../../../platform/database/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import { MandatesService } from '../../finance/application/mandates.service.js';
import { CashfreeRentService } from '../../finance/application/cashfree-rent.service.js';
import {
  GLOBAL_RENT_COMMISSION,
  RentSplitsService,
} from '../../finance/application/rent-splits.service.js';
import {
  rentCommissionSchema,
  type RentCommissionPolicy,
} from '../../finance/domain/rent-commission.js';
import {
  CurrentPlatformAdmin,
  PlatformAdminGuard,
  RequirePlatformPermissions,
} from '../authorization/admin-authorization.js';
import type { PlatformAdminContext } from '../domain/admin-permissions.js';

const paging = z.object({
  organizationId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const refundSchema = z.object({
  idempotencyKey: z.string().uuid(),
  amount: z.number().int().positive().max(2147483647),
  reason: z.string().trim().min(8).max(240),
});

@Controller('admin/finance/cashfree')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
export class AdminCashfreeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly splits: RentSplitsService,
    private readonly rent: CashfreeRentService,
    private readonly mandates: MandatesService,
  ) {}

  @Get('collections')
  @RequirePlatformPermissions('finance.read')
  collections(
    @Query(new ZodValidationPipe(paging)) query: z.infer<typeof paging>,
  ) {
    return this.rent.report(query);
  }

  @Post('collections/:id/reconcile')
  @RequirePlatformPermissions('finance.review')
  async reconcile(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
  ) {
    await this.rent.reconcilePayment(id);
    await this.prisma.auditLog.create({
      data: {
        userId: actor.userId,
        action: 'cashfree.payment.reconciled',
        entityType: 'Payment',
        entityId: id,
      },
    });
    return { reconciled: true };
  }

  @Post('collections/:id/apply-to-dues')
  @RequirePlatformPermissions('finance.review')
  applyCapture(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(
      new ZodValidationPipe(
        z.object({ reason: z.string().trim().min(8).max(240) }),
      ),
    )
    input: { reason: string },
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
  ) {
    return this.rent.applyDisputedCapture(id, actor.userId, input.reason);
  }

  @Post('collections/:id/cancel-link')
  @RequirePlatformPermissions('finance.review')
  cancelLink(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
  ) {
    return this.rent.cancelLink(id, actor.userId);
  }

  @Get('mandates')
  @RequirePlatformPermissions('finance.read')
  async listMandates(
    @Query(new ZodValidationPipe(paging)) query: z.infer<typeof paging>,
  ) {
    const where = {
      cashfreeSubscriptionId: { not: null },
      organizationId: query.organizationId,
    };
    const [data, count] = await this.prisma.$transaction([
      this.prisma.tenantMandate.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          id: true,
          status: true,
          cashfreeSubscriptionId: true,
          rentAmount: true,
          billingDay: true,
          nextChargeDate: true,
          failureReason: true,
          paidCount: true,
          tenant: { select: { firstName: true } },
          property: { select: { name: true } },
        },
      }),
      this.prisma.tenantMandate.count({ where }),
    ]);
    return buildOffsetResponse(data, count, query.page, query.limit);
  }

  @Post('mandates/:id/cancel')
  @RequirePlatformPermissions('finance.review')
  async cancelMandate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
  ) {
    const mandate = await this.prisma.tenantMandate.findFirstOrThrow({
      where: { id, cashfreeSubscriptionId: { not: null } },
      select: { organizationId: true },
    });
    const row = await this.mandates.cancelMandate(
      id,
      mandate.organizationId,
      actor.userId,
    );
    return { status: row.status };
  }

  @Post('collections/:id/refunds')
  @RequirePlatformPermissions('finance.review')
  refund(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(refundSchema))
    input: z.infer<typeof refundSchema>,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
  ) {
    return this.rent.refund(id, input, actor.userId);
  }

  @Get('commissions')
  @RequirePlatformPermissions('finance.read')
  async commissions(
    @Query(new ZodValidationPipe(paging)) query: z.infer<typeof paging>,
  ) {
    const [scope, global] = await Promise.all([
      query.organizationId
        ? this.prisma.rentCommission.findUnique({
            where: { scope: query.organizationId },
          })
        : null,
      this.splits.commission(),
    ]);
    return { override: scope, global };
  }

  @Patch('commissions/global')
  @RequirePlatformPermissions('finance.review')
  globalRule(
    @Body(new ZodValidationPipe(rentCommissionSchema))
    policy: RentCommissionPolicy,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
  ) {
    return this.splits.saveCommission(
      GLOBAL_RENT_COMMISSION,
      policy,
      actor.userId,
    );
  }

  @Patch('commissions/:organizationId')
  @RequirePlatformPermissions('finance.review')
  ownerRule(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body(
      new ZodValidationPipe(
        z.object({ policy: rentCommissionSchema.nullable() }),
      ),
    )
    body: { policy: RentCommissionPolicy | null },
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
  ) {
    return this.splits.saveCommission(
      organizationId,
      body.policy,
      actor.userId,
    );
  }

  @Get('vendors')
  @RequirePlatformPermissions('finance.read')
  async vendors(
    @Query(new ZodValidationPipe(paging)) query: z.infer<typeof paging>,
  ) {
    const where = { organizationId: query.organizationId };
    const [data, count] = await this.prisma.$transaction([
      this.prisma.landlordPayoutAccount.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          id: true,
          organizationId: true,
          businessName: true,
          accountNumberMasked: true,
          cashfreeVendorId: true,
          cashfreeVendorStatus: true,
          organization: { select: { name: true } },
          property: { select: { name: true } },
        },
      }),
      this.prisma.landlordPayoutAccount.count({ where }),
    ]);
    return buildOffsetResponse(data, count, query.page, query.limit);
  }

  @Post('vendors/:id/refresh')
  @RequirePlatformPermissions('finance.review')
  async refresh(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
  ) {
    const bank = await this.prisma.landlordPayoutAccount.findUniqueOrThrow({
      where: { id },
      select: { organizationId: true },
    });
    return this.splits.refresh(id, bank.organizationId, actor.userId);
  }

  @Get('webhooks')
  @RequirePlatformPermissions('finance.read')
  async webhooks(
    @Query(new ZodValidationPipe(paging)) query: z.infer<typeof paging>,
  ) {
    const where = { eventId: { startsWith: 'cashfree:' } };
    const [data, count] = await this.prisma.$transaction([
      this.prisma.webhookEvent.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.webhookEvent.count({ where }),
    ]);
    return buildOffsetResponse(data, count, query.page, query.limit);
  }
}
