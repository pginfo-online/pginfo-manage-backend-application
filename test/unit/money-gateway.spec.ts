import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PaymentsService } from '../../src/modules/finance/application/payments.service.js';
import { MoneyLinksService } from '../../src/modules/finance/application/money-links.service.js';
import { RazorpayWebhookService } from '../../src/modules/finance/application/razorpay-webhook.service.js';

describe('Money gateway safety', () => {
  let db: any, payments: PaymentsService;
  beforeEach(() => {
    db = {
      payment: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'payment',
          amount: 100,
          organizationId: 'org',
          residentId: 'resident',
        }),
        findUnique: vi.fn().mockResolvedValue(null),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 'payment',
          amount: 100,
          organizationId: 'org',
          residentId: 'resident',
          version: 1,
          status: 'PENDING',
        }),
        update: vi
          .fn()
          .mockImplementation(({ data }) => ({ ...data, id: 'payment' })),
      },
      billingRecord: {
        fields: { paidAmount: {} },
        aggregate: vi
          .fn()
          .mockResolvedValue({ _sum: { amount: 0, paidAmount: 0 } }),
      },
      auditLog: { create: vi.fn() },
      $queryRaw: vi.fn().mockResolvedValue([]),
    };
    db.$transaction = vi.fn((fn) => fn(db));
    payments = new PaymentsService(db, {} as any);
  });
  it('never looks up an unspecified order ID', async () => {
    expect(
      await payments.captureOnlinePayment({
        gatewayPaymentId: 'pay_1',
        amount: 100,
        currency: 'INR',
      }),
    ).toBeUndefined();
    expect(db.payment.findFirst).not.toHaveBeenCalled();
  });
  it('records a true INR amount mismatch for reconciliation', async () => {
    await expect(
      payments.captureOnlinePayment({
        orderId: 'order_1',
        gatewayPaymentId: 'pay_1',
        amount: 101,
        currency: 'INR',
      }),
    ).resolves.toMatchObject({ status: 'DISPUTED', amount: 101 });
  });
  it('rejects unsupported currency before touching the ledger', async () => {
    await expect(
      payments.captureOnlinePayment({
        orderId: 'order_1',
        gatewayPaymentId: 'pay_1',
        amount: 100,
        currency: 'USD',
      }),
    ).rejects.toThrow('does not match');
    expect(db.payment.update).not.toHaveBeenCalled();
  });
  it('keeps a real captured payment for review when dues changed', async () => {
    const result = await payments.captureOnlinePayment({
      orderId: 'order_1',
      gatewayPaymentId: 'pay_1',
      amount: 100,
      currency: 'INR',
    });
    expect(result?.status).toBe('DISPUTED');
    expect(db.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'payment.reconciliation_required',
        }),
      }),
    );
  });
  it('does not allocate an already confirmed capture a second time', async () => {
    db.payment.findUnique.mockResolvedValue({
      id: 'payment',
      status: 'CONFIRMED',
      razorpayPaymentId: 'pay_1',
    });
    expect(
      (
        await payments.captureOnlinePayment({
          orderId: 'order_1',
          gatewayPaymentId: 'pay_1',
          amount: 100,
          currency: 'INR',
        })
      )?.status,
    ).toBe('CONFIRMED');
    expect(db.payment.update).not.toHaveBeenCalled();
  });
  it('does not interpret non-UUID references on unrelated payment links as internal IDs', async () => {
    db.payment.findFirst.mockResolvedValue(null);
    await payments.captureOnlinePayment({
      linkId: 'plink_1',
      referenceId: 'Invoice ABC',
      gatewayPaymentId: 'pay_1',
      amount: 100,
      currency: 'INR',
    });
    expect(db.payment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { mode: 'RAZORPAY', OR: [{ paymentLinkId: 'plink_1' }] },
      }),
    );
  });
});

describe('Cashfree money payment links', () => {
  it('fails when Cashfree is unconfigured without touching the ledger', async () => {
    const money = { paymentContext: vi.fn() };
    const gateway = {
      isLinkConfigured: vi.fn().mockReturnValue(false),
      createLink: vi.fn(),
    };
    const service = new MoneyLinksService(
      {} as any,
      gateway as any,
      money as any,
      {} as any,
      { get: vi.fn().mockReturnValue('link') } as any,
    );
    await expect(service.create('resident', 'org', 'user')).rejects.toThrow(
      'Cashfree rent collection is not configured',
    );
    expect(money.paymentContext).not.toHaveBeenCalled();
    expect(gateway.createLink).not.toHaveBeenCalled();
  });

  it.each([
    ['link', false, 1440, 'link'],
    ['link', false, 1440, 'order'],
    ['link', true, 30, 'order'],
    ['qr', false, 30, 'link'],
  ] as const)(
    'persists split and sets %s checkout expiry (autopay %s) to %i minutes for %s mode',
    async (kind, autopay, minutes, mode) => {
      const split = {
        payoutAccountId: 'bank',
        ownerAmount: 970000,
        commissionAmount: 30000,
        vendorId: 'vendor',
      };
      const db: any = {
        $queryRaw: vi.fn(),
        tenantMandate: {
          findFirst: vi
            .fn()
            .mockResolvedValue(autopay ? { id: 'active' } : null),
        },
        billingRecord: {
          fields: { paidAmount: {} },
          aggregate: vi
            .fn()
            .mockResolvedValue({ _sum: { amount: 1000000, paidAmount: 0 } }),
        },
        payment: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn(({ data }) => ({ ...data, cashfreeSplit: split })),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        auditLog: { create: vi.fn() },
      };
      db.$transaction = vi.fn((fn) => fn(db));
      const gateway = {
        isLinkConfigured: vi.fn().mockReturnValue(true),
        createOrder: vi.fn(async ({ id }) => ({
          order_id: id,
          order_status: 'ACTIVE',
          payment_session_id: 'session',
          order_currency: 'INR',
          order_amount: 10000,
          order_splits: [{ vendor_id: 'vendor', amount: 9700 }],
        })),
        createLink: vi.fn(async ({ id }) => ({
          link_id: id,
          link_url: 'https://payments.cashfree.com/links/test',
          link_status: 'ACTIVE',
          link_currency: 'INR',
          link_amount: 10000,
          order_splits: [{ vendor_id: 'vendor', amount: 9700 }],
        })),
      };
      const money = {
        paymentContext: vi.fn().mockResolvedValue({
          totalDues: 1000000,
          bills: [{ propertyId: 'property' }],
          resident: { firstName: 'Fixture', mobile: '9999999999' },
        }),
      };
      const service = new MoneyLinksService(
        db,
        gateway as any,
        money as any,
        { quote: vi.fn().mockResolvedValue(split) } as any,
        {
          get: (key: string) =>
            key === 'CASHFREE_RENT_CHECKOUT_URL'
              ? 'https://example.org/pay'
              : mode,
        } as any,
      );
      const start = Date.now();
      const result = await service.create('resident', 'org', 'user', kind);
      expect(result.expiresAt.getTime()).toBeGreaterThanOrEqual(
        start + minutes * 60000,
      );
      expect(result.expiresAt.getTime()).toBeLessThanOrEqual(
        Date.now() + minutes * 60000,
      );
      const create =
        mode === 'order' ? gateway.createOrder : gateway.createLink;
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ expiresAt: result.expiresAt }),
      );
      if (mode === 'order')
        expect(result.paymentLink).toContain('https://example.org/pay#invite=');
      else
        expect(result.paymentLink).toBe(
          'https://payments.cashfree.com/links/test',
        );
      expect(db.payment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            mode: 'CASHFREE',
            cashfreeSplit: { create: split },
          }),
        }),
      );
      expect(db.payment.create.mock.invocationCallOrder[0]).toBeLessThan(
        create.mock.invocationCallOrder[0]!,
      );
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ id: result.paymentId, ownerAmount: 970000 }),
      );
    },
  );
});

describe('Authoritative Money link webhook routing', () => {
  it('routes signed payment_link.paid payloads and retries prior failed events', async () => {
    const db: any = {
      webhookEvent: {
        findUnique: vi.fn().mockResolvedValue({ status: 'FAILED' }),
        upsert: vi.fn(),
      },
    };
    const payments = { captureOnlinePayment: vi.fn() };
    const service = new RazorpayWebhookService(
      db,
      { verifyWebhookSignature: () => true } as any,
      { get: () => 3000 } as any,
      undefined,
      payments as any,
    );
    await service.handleWebhook(
      JSON.stringify({
        id: 'evt_link',
        event: 'payment_link.paid',
        payload: {
          payment_link: { entity: { id: 'plink_1', reference_id: 'ref' } },
          payment: {
            entity: {
              id: 'pay_1',
              status: 'captured',
              amount: 100,
              currency: 'INR',
            },
          },
        },
      }),
      'signature',
    );
    expect(payments.captureOnlinePayment).toHaveBeenCalledWith({
      linkId: 'plink_1',
      referenceId: 'ref',
      gatewayPaymentId: 'pay_1',
      amount: 100,
      currency: 'INR',
      capturedAt: expect.any(Date),
    });
    expect(db.webhookEvent.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ status: 'SUCCESS', error: null }),
      }),
    );
  });
});

describe('Rent commission policies', () => {
  it('preserves the gross amount for percentage, fixed, and exempt rules', async () => {
    const { calculateRentSplit } =
      await import('../../src/modules/finance/domain/rent-commission.js');
    expect(
      calculateRentSplit(1000000, { type: 'PERCENTAGE', value: 300 }),
    ).toEqual({ commissionAmount: 30000, ownerAmount: 970000 });
    expect(
      calculateRentSplit(10005, { type: 'PERCENTAGE', value: 1000 }),
    ).toEqual({ commissionAmount: 1001, ownerAmount: 9004 });
    expect(calculateRentSplit(10005, { type: 'FIXED', value: 300 })).toEqual({
      commissionAmount: 300,
      ownerAmount: 9705,
    });
    expect(calculateRentSplit(10005, { type: 'EXEMPT', value: 0 })).toEqual({
      commissionAmount: 0,
      ownerAmount: 10005,
    });
    expect(() =>
      calculateRentSplit(10005, { type: 'FIXED', value: 10005 }),
    ).toThrow('positive owner share');
  });
});
