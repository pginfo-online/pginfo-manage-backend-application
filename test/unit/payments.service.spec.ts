import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PaymentsService } from '../../src/modules/finance/application/payments.service.js';
import { ConflictError } from '../../src/common/errors/index.js';

describe('PaymentsService Offline Actions & Filters', () => {
  let service: PaymentsService;
  let txMock: any;
  let mockPrisma: any;

  beforeEach(() => {
    txMock = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      payment: {
        findFirst: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      billingRecord: {
        findUniqueOrThrow: vi.fn(),
        update: vi.fn(),
      },
      rentInvoice: {
        updateMany: vi.fn(),
      },
      paymentAllocation: {
        update: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
    };

    mockPrisma = {
      $transaction: vi.fn((fn: (tx: any) => Promise<any>) => fn(txMock)),
      property: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ id: 'prop-1', name: 'Vanalika', type: 'PG' }]),
      },
      organizationMember: {
        findMany: vi.fn().mockResolvedValue([
          {
            role: 'OWNER',
            user: { id: 'u-1', firstName: 'Ramesh', lastName: 'Sharma' },
          },
        ]),
      },
      payment: {
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn().mockResolvedValue([]),
      },
      billingRecord: {
        groupBy: vi.fn().mockResolvedValue([]),
      },
      auditLog: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    };

    service = new PaymentsService(mockPrisma as any, {} as any);
  });

  it('blocks offline edits on online gateway payments', async () => {
    txMock.payment.findFirst.mockResolvedValue({
      id: 'pay-1',
      mode: 'CASHFREE',
      status: 'CONFIRMED',
      cashfreePaymentId: 'cf-1',
      razorpayPaymentId: null,
      paymentLinkId: null,
      cashfreeOrderId: null,
    });

    await expect(
      service.updateOfflinePayment('pay-1', { notes: 'edited' }, 'org-1', 'u-1'),
    ).rejects.toThrow(ConflictError);
    expect(txMock.payment.update).not.toHaveBeenCalled();
  });

  it('refunds offline payment and reverses linked billing allocations', async () => {
    txMock.payment.findFirst.mockResolvedValue({
      id: 'pay-1',
      residentId: 'res-1',
    });
    txMock.payment.findUniqueOrThrow.mockResolvedValue({
      id: 'pay-1',
      organizationId: 'org-1',
      residentId: 'res-1',
      amount: 500000,
      mode: 'CASH',
      status: 'CONFIRMED',
      notes: 'Rent',
      version: 1,
      cashfreePaymentId: null,
      razorpayPaymentId: null,
      paymentLinkId: null,
      cashfreeOrderId: null,
      allocations: [
        { billingRecordId: 'bill-1', amount: 500000, refundedAmount: 0 },
      ],
    });
    txMock.billingRecord.findUniqueOrThrow.mockResolvedValue({
      id: 'bill-1',
      paidAmount: 500000,
      status: 'PAID',
      version: 2,
    });
    txMock.payment.update.mockResolvedValue({
      id: 'pay-1',
      status: 'REFUNDED',
    });

    const result = await service.refundOfflinePayment(
      'pay-1',
      'org-1',
      'u-1',
      'Duplicate entry',
    );
    expect(result.status).toBe('REFUNDED');
    expect(txMock.billingRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ paidAmount: 0, status: 'DUE' }),
      }),
    );
    expect(txMock.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'REFUNDED',
          gatewayRefundedAmount: 500000,
        }),
      }),
    );
  });

  it('deletes offline payment after reversing allocations', async () => {
    txMock.payment.findFirst.mockResolvedValue({
      id: 'pay-2',
      residentId: 'res-1',
    });
    txMock.payment.findUniqueOrThrow.mockResolvedValue({
      id: 'pay-2',
      organizationId: 'org-1',
      residentId: 'res-1',
      amount: 200000,
      mode: 'UPI',
      status: 'CONFIRMED',
      version: 1,
      cashfreePaymentId: null,
      razorpayPaymentId: null,
      paymentLinkId: null,
      cashfreeOrderId: null,
      allocations: [
        { billingRecordId: 'bill-2', amount: 200000, refundedAmount: 0 },
      ],
    });
    txMock.billingRecord.findUniqueOrThrow.mockResolvedValue({
      id: 'bill-2',
      paidAmount: 200000,
      status: 'PAID',
      version: 1,
    });

    const res = await service.deleteOfflinePayment('pay-2', 'org-1', 'u-1');
    expect(res).toEqual({ success: true });
    expect(txMock.payment.delete).toHaveBeenCalledWith({
      where: { id: 'pay-2' },
    });
  });

  it('returns filterOptions and forwards sort & filter predicates in findAll', async () => {
    const opts = await service.filterOptions('org-1');
    expect(opts.properties[0]?.name).toBe('Vanalika');
    expect(opts.collectedBy[0]).toEqual({
      id: 'u-1',
      name: 'Ramesh Sharma',
      role: 'OWNER',
    });

    await service.findAll('org-1', {
      page: 1,
      limit: 20,
      sortBy: 'ROOM',
      sortOrder: 'desc',
      datePreset: 'THIS_MONTH',
      dueDatePreset: 'PREVIOUS_MONTH',
      modes: 'CASH,UPI',
      collectionTypes: 'RENT,ELECTRICITY',
      tenantType: 'ACTIVE',
      collectedBy: 'u-1',
    });

    expect(mockPrisma.payment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [
          { resident: { room: { roomNumber: 'asc' } } },
          { collectionDate: 'desc' },
          { id: 'desc' },
        ],
        where: expect.objectContaining({
          mode: { in: ['CASH', 'UPI'] },
          recordedBy: 'u-1',
        }),
      }),
    );
  });
});
