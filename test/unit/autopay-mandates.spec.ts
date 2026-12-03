import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CashfreeAutopayService } from '../../src/modules/finance/application/cashfree-autopay.service.js';
import { MandatesService } from '../../src/modules/finance/application/mandates.service.js';

describe('MandatesService (Rent Autopay Mandates & WhatsApp Invite)', () => {
  let service: MandatesService;
  let mockPrisma: any;
  let mockRazorpayAdapter: any;
  let mockWhatsAppAdapter: any;
  let request: ReturnType<typeof vi.fn>;

  const orgId = '00000000-0000-0000-0000-000000000001';
  const userId = '00000000-0000-0000-0000-000000000002';
  const tenantId = '00000000-0000-0000-0000-000000000010';
  const propertyId = '00000000-0000-0000-0000-000000000020';
  const unitId = '00000000-0000-0000-0000-000000000030';

  beforeEach(() => {
    mockPrisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ acquired: true }]),
      $transaction: vi.fn((fn) => fn(mockPrisma)),
      resident: {
        findFirst: vi.fn().mockResolvedValue({
          id: tenantId,
          organizationId: orgId,
          propertyId,
          roomId: unitId,
          bedId: '00000000-0000-0000-0000-000000000040',
          firstName: 'Aarav',
          email: 'aarav@example.test',
          lastName: 'Patel',
          mobile: '9876543210',
          whatsappNumber: '9876543210',
          status: 'ACTIVE',
          monthlyRent: 2500000,
          rentalFrequencyMonths: 1,
          sendWhatsappReminder: true,
          property: { id: propertyId, name: 'Grand PG' },
          room: { id: unitId, roomNumber: '204' },
        }),
      },
      room: {
        findFirst: vi.fn().mockResolvedValue({ id: unitId, roomNumber: '204' }),
      },
      tenantMandate: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };

    mockRazorpayAdapter = {
      canCreateMoneyLinks: vi.fn().mockReturnValue(true),
      createPlan: vi.fn().mockResolvedValue({ planId: 'plan_rent_123' }),
      createSubscription: vi.fn().mockResolvedValue({
        subscriptionId: 'sub_rent_456',
        planId: 'plan_rent_123',
        status: 'created',
        shortUrl: 'https://rzp.io/i/auth_mandate_456',
        totalCount: 11,
        paidCount: 0,
      }),
      cancelSubscription: vi
        .fn()
        .mockResolvedValue({ id: 'sub_rent_456', status: 'cancelled' }),
    };

    mockWhatsAppAdapter = {
      send: vi.fn().mockResolvedValue({ success: true, messageId: 'wa_123' }),
    };

    request = vi.fn(async (_path, { body }) => ({
      subscription_id: body.subscription_id,
      subscription_session_id: 'session',
      subscription_payment_splits: [{ vendor_id: 'vendor', percentage: 97 }],
    }));
    const autopay = new CashfreeAutopayService(
      mockPrisma,
      {
        get: (key: string) =>
          key === 'CASHFREE_AUTOPAY_ENABLED'
            ? true
            : 'https://example.com/rent/autopay',
      } as any,
      { isConfigured: () => true, request } as any,
      {
        quote: vi.fn().mockResolvedValue({
          payoutAccountId: 'bank',
          vendorId: 'vendor',
          ownerAmount: 2425000,
        }),
      } as any,
      {} as any,
      {} as any,
    );
    service = new MandatesService(
      mockPrisma as any,
      mockRazorpayAdapter as any,
      mockWhatsAppAdapter as any,
      autopay,
    );
  });

  it('should create a recurring mandate subscription and return WhatsApp notification payload', async () => {
    mockPrisma.tenantMandate.findUnique.mockResolvedValue({
      status: 'CREATED',
    });
    mockPrisma.tenantMandate.create.mockImplementation(({ data }: any) => ({
      id: 'mandate-1',
      ...data,
    }));

    const result = await service.createMandate(
      {
        tenantId,
        unitId,
        rentAmount: 2500000, // ₹25,000 in paise
        billingDay: 5,
        tenureMonths: 11,
        mandateChannel: 'UPI',
        sendWhatsAppNotification: true,
      },
      orgId,
      userId,
    );

    expect(result.subscriptionId).toMatch(/^pg_[a-f0-9]{32}$/);
    expect(result.shortUrl).toMatch(
      /^https:\/\/example.com\/rent\/autopay#invite=/,
    );
    expect(result.rentAmountRupees).toBe(25000);
    expect(result.billingDay).toBe(5);
    expect(result.notificationSent).toBe(true);
    expect(result.whatsappPayload.to).toBe('9876543210');
    expect(result.whatsappPayload.message).toContain('₹25,000');
    expect(mockWhatsAppAdapter.send).toHaveBeenCalled();
    expect(request).toHaveBeenCalledWith(
      '/subscriptions',
      expect.objectContaining({
        body: expect.objectContaining({
          plan_details: expect.objectContaining({
            plan_type: 'ON_DEMAND',
            plan_max_amount: 25000,
          }),
          subscription_payment_splits: [
            { vendor_id: 'vendor', percentage: 97 },
          ],
        }),
      }),
    );
    expect(result.nextChargeDate?.getUTCDate()).toBe(5);
    expect(result.nextChargeDate!.getTime()).toBeGreaterThan(Date.now());

    // Verify database record
    expect(mockPrisma.tenantMandate.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: orgId,
          tenantId,
          rentAmount: 2500000,
          billingDay: 5,
          cashfreeOwnerBasisPoints: 9700,
        }),
      }),
    );
  });

  it('should reject mandate generation if tenant already has an active mandate', async () => {
    mockPrisma.tenantMandate.findFirst.mockResolvedValue({
      id: 'existing-mandate',
      status: 'ACTIVE',
    });

    await expect(
      service.createMandate(
        {
          tenantId,
          unitId,
          rentAmount: 2500000,
          billingDay: 5,
          tenureMonths: 11,
          mandateChannel: 'UPI',
          sendWhatsAppNotification: false,
        },
        orgId,
        userId,
      ),
    ).rejects.toThrow('already has an active or pending mandate');
  });

  it('should cancel mandate and set collectionMode to MANUAL_COLLECTION', async () => {
    mockPrisma.tenantMandate.findFirst.mockResolvedValue({
      id: 'mandate-1',
      organizationId: orgId,
      razorpaySubscriptionId: 'sub_rent_456',
      status: 'ACTIVE',
    });
    mockPrisma.tenantMandate.findUniqueOrThrow
      .mockResolvedValueOnce({
        id: 'mandate-1',
        status: 'ACTIVE',
        razorpaySubscriptionId: 'sub_rent_456',
      })
      .mockResolvedValueOnce({
        id: 'mandate-1',
        status: 'REVOKED',
        collectionMode: 'MANUAL_COLLECTION',
      });

    const result = await service.cancelMandate('mandate-1', orgId, userId);
    expect(mockRazorpayAdapter.cancelSubscription).toHaveBeenCalledWith(
      'sub_rent_456',
      false,
    );
    expect(result.status).toBe('REVOKED');
    expect(result.collectionMode).toBe('MANUAL_COLLECTION');
  });
});
