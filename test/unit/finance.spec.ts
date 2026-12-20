import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Monetary } from '../../src/modules/finance/domain/monetary.js';
import { BillingService } from '../../src/modules/finance/application/billing.service.js';
import { RazorpayAdapter } from '../../src/modules/finance/infrastructure/razorpay.adapter.js';

describe('Finance & Monetary Domain', () => {
  it('Monetary toPaise and toRupees conversion', () => {
    expect(Monetary.toPaise(1500.5)).toBe(150050);
    expect(Monetary.toRupees(150050)).toBe(1500.5);
    expect(Monetary.toPaise(0)).toBe(0);
  });

  it('Monetary formatINR should format Indian currency string', () => {
    const formatted = Monetary.formatINR(1250000); // 12,500 INR
    expect(formatted).toContain('12,500');
  });

  it('Monetary calculateLateFee', () => {
    const fee = Monetary.calculateLateFee(5000, 5); // 50 INR daily for 5 days = 250 INR
    expect(fee).toBe(25000);
    expect(Monetary.calculateLateFee(5000, 0)).toBe(0);
  });
});

describe('RazorpayAdapter HMAC Signature Verification', () => {
  let adapter: RazorpayAdapter;
  let mockConfig: any;

  beforeEach(() => {
    mockConfig = {
      get: vi.fn().mockImplementation((key: string) => {
        if (key === 'RAZORPAY_KEY_SECRET') return 'test_secret_key_123';
        if (key === 'RAZORPAY_WEBHOOK_SECRET') return 'test_webhook_secret_123';
        return '';
      }),
    };
    adapter = new RazorpayAdapter(mockConfig as any);
  });

  it('authenticates the exact signed bytes for legacy capture events', () => {
    const raw = '{"event":"payment.captured"}';
    const signature = require('node:crypto')
      .createHmac('sha256', 'test_webhook_secret_123')
      .update(raw)
      .digest('hex');
    expect(adapter.verifyWebhookSignature(raw, signature)).toBe(true);
    expect(adapter.verifyWebhookSignature(raw + ' ', signature)).toBe(false);
  });
});

describe('BillingService Idempotency', () => {
  let service: BillingService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      $queryRaw: vi
        .fn()
        .mockResolvedValue([
          { generatedCount: 0, skippedCount: 1, totalAmount: 0 },
        ]),
      resident: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'res-1',
            propertyId: 'prop-1',
            monthlyRent: 800000,
            rentDueDay: 5,
            property: { rentDueDay: 1 },
          },
        ]),
      },
      billingRecord: {
        findFirst: vi.fn(),
        create: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
    };

    service = new BillingService(mockPrisma as any);
  });

  it('should skip duplicate dues when idempotency key or bill already exists', async () => {
    // Simulate bill already existing
    mockPrisma.billingRecord.findFirst.mockResolvedValue({
      id: 'existing-bill-id',
      idempotencyKey: 'rent_res-1_2026_11',
    });

    const result = await service.generateMonthlyDues(
      { billingMonth: 11, billingYear: 2026 },
      'org-1',
      'user-1',
    );

    expect(result.generatedCount).toBe(0);
    expect(result.skippedCount).toBe(1);
    expect(mockPrisma.$queryRaw).toHaveBeenCalledOnce();
    expect(mockPrisma.$queryRaw.mock.calls[0][0].sql).toContain(
      'ON CONFLICT DO NOTHING',
    );
    expect(mockPrisma.billingRecord.create).not.toHaveBeenCalled();
  });
});

describe('BillingService.createChargesBatch', () => {
  it('atomically creates multiple charges and records an audit log', async () => {
    const tx = {
      resident: {
        findFirst: vi
          .fn()
          .mockResolvedValue({ id: 'res-1', propertyId: 'prop-1' }),
      },
      billingRecord: {
        createManyAndReturn: vi.fn().mockResolvedValue([
          { id: 'c1', type: 'RENT', amount: 1200000 },
          { id: 'c2', type: 'ELECTRICITY', amount: 150000 },
        ]),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const mockPrisma = {
      $transaction: vi.fn().mockImplementation((cb: any) => cb(tx)),
    };
    const service = new BillingService(mockPrisma as any);

    const result = await service.createChargesBatch(
      {
        residentId: 'res-1',
        charges: [
          {
            type: 'RENT',
            amount: 1200000,
            dueDate: new Date('2026-12-05'),
            description: 'Monthly rent',
            attachmentUrls: [],
          },
          {
            type: 'ELECTRICITY',
            amount: 150000,
            dueDate: new Date('2026-12-05'),
            description: 'Meter bill',
            attachmentUrls: ['https://example.com/bill.png'],
          },
        ],
      },
      'org-1',
      'user-1',
    );

    expect(result.count).toBe(2);
    expect(result.totalAmount).toBe(1350000);
    expect(tx.billingRecord.createManyAndReturn).toHaveBeenCalledOnce();
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'billing.create_charges_batch',
          entityId: 'res-1',
        }),
      }),
    );
  });
});
