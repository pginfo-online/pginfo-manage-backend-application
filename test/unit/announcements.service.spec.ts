import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AnnouncementsService } from '../../src/modules/communications/application/announcements.service.js';
import { readRentReminderToken } from '../../src/modules/finance/domain/rent-reminder-link.js';

describe('AnnouncementsService', () => {
  let service: AnnouncementsService;
  let mockPrisma: any;
  let mockEmail: any;
  let mockWhatsApp: any;
  let config: Record<string, string>;

  beforeEach(() => {
    mockPrisma = {
      property: {
        findFirst: vi.fn(),
      },
      resident: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'res-1',
            firstName: 'Aarav',
            mobile: '9876543210',
            email: 'aarav@test.com',
            sendWhatsappReminder: true,
          },
        ]),
      },
      announcement: {
        create: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
      },
      billingRecord: {
        groupBy: vi
          .fn()
          .mockResolvedValue([
            { residentId: 'res-1', _sum: { amount: 800000, paidAmount: 0 } },
          ]),
      },
      tenantMandate: { findMany: vi.fn().mockResolvedValue([]) },
      auditLog: {
        create: vi.fn(),
      },
    };

    mockEmail = {
      send: vi.fn().mockResolvedValue({ success: true, messageId: 'm-1' }),
    };

    mockWhatsApp = {
      send: vi.fn().mockResolvedValue({ success: true, messageId: 'wa-1' }),
    };
    config = {};

    service = new AnnouncementsService(
      mockPrisma as any,
      mockEmail,
      mockWhatsApp,
      { get: (name: string) => config[name] ?? '' } as any,
    );
  });

  it('should dispatch announcement to active residents via WhatsApp and Email', async () => {
    mockPrisma.announcement.findFirst.mockResolvedValue({
      id: 'ann-1',
      title: 'Water Maintenance',
      body: 'No water between 2 PM to 5 PM today.',
      propertyId: null,
    });
    mockPrisma.announcement.update.mockResolvedValue({
      id: 'ann-1',
      status: 'SENT',
    });

    const result = await service.send('ann-1', 'org-1', 'user-1');
    expect(mockWhatsApp.send).toHaveBeenCalledWith(
      expect.objectContaining({
        templateName: 'property_announcement',
        templateLanguage: 'en',
        bodyParameters: [
          'All Residents',
          'Water Maintenance — No water between 2 PM to 5 PM today.',
        ],
      }),
    );
    expect(mockEmail.send).toHaveBeenCalled();
    expect(result.deliveryStats.sentCount).toBe(1);
  });

  it('should send rent reminders to residents with pending dues', async () => {
    const result = await service.sendRentReminders(
      { channel: 'BOTH' },
      'org-1',
      'user-1',
    );

    expect(result.remindersSent).toBe(1);
    expect(result.totalRemindedPaise).toBe(800000);
    expect(mockWhatsApp.send).toHaveBeenCalled();
    expect(mockEmail.send).toHaveBeenCalled();
  });

  it('honors a tenant opting out of WhatsApp rent reminders', async () => {
    const residents = await mockPrisma.resident.findMany();
    residents[0].sendWhatsappReminder = false;
    await service.sendRentReminders({ channel: 'BOTH' }, 'org-1', 'user-1');
    expect(mockWhatsApp.send).not.toHaveBeenCalled();
    expect(mockEmail.send).toHaveBeenCalled();
  });

  it('uses a scoped dynamic Pay button and returns only the failed recipients for retry', async () => {
    const org = '10000000-0000-4000-8000-000000000001';
    const propertyId = '10000000-0000-4000-8000-000000000002';
    const first = '10000000-0000-4000-8000-000000000003';
    const second = '10000000-0000-4000-8000-000000000004';
    config.CASHFREE_WEBHOOK_URL =
      'https://example.test/api/v1/webhooks/cashfree';
    config.META_WHATSAPP_RENT_REMINDER_BUTTON_PREFIX =
      'https://example.test/api/v1/rent/reminder#invite=';
    config.JWT_SECRET = 'local-whatsapp-test-key';
    mockPrisma.resident.findMany.mockResolvedValue([
      {
        id: first,
        propertyId,
        mobile: '9876543210',
        firstName: 'First',
        sendWhatsappReminder: true,
      },
      {
        id: second,
        propertyId,
        mobile: '9876543211',
        firstName: 'Second',
        sendWhatsappReminder: true,
      },
    ]);
    mockPrisma.billingRecord.groupBy.mockResolvedValue(
      [first, second].map((residentId) => ({
        residentId,
        _sum: { amount: 800000, paidAmount: 0 },
      })),
    );
    mockWhatsApp.send.mockImplementation(async ({ to }: { to: string }) =>
      to.endsWith('0')
        ? { success: true, messageId: 'wa-1' }
        : { success: false, error: 'Provider declined the message' },
    );

    const result = await service.sendRentReminders(
      { channel: 'WHATSAPP', residentIds: [first, second] },
      org,
      'user-1',
    );
    expect(result.whatsapp).toEqual({ accepted: 1, failed: 1, skipped: 0 });
    expect(result.failedResidentIds).toEqual([second]);
    for (const [index, residentId] of [first, second].entries()) {
      const message = mockWhatsApp.send.mock.calls[index][0];
      expect(message).toMatchObject({
        templateName: 'rent_reminder',
        templateLanguage: 'en',
      });
      expect(message.bodyParameters).toHaveLength(6);
      expect(
        readRentReminderToken(message.urlButtonParameter, config.JWT_SECRET),
      ).toEqual({ organizationId: org, residentId, propertyId });
    }

    mockWhatsApp.send.mockClear();
    config.META_WHATSAPP_RENT_REMINDER_BUTTON_PREFIX =
      'https://wrong.example/pay/';
    const mismatch = await service.sendRentReminders(
      { channel: 'WHATSAPP', residentId: first },
      org,
      'user-1',
    );
    expect(mismatch.whatsapp.failed).toBeGreaterThan(0);
    expect(mockWhatsApp.send).not.toHaveBeenCalled();

    config.META_WHATSAPP_RENT_REMINDER_BUTTON_PREFIX =
      'https://example.test/api/v1/rent/reminder#invite=';
    mockWhatsApp.send.mockResolvedValue({
      success: false,
      acceptanceUnknown: true,
      error: 'Provider timed out',
    });
    const uncertain = await service.sendRentReminders(
      { channel: 'WHATSAPP', residentIds: [first, second] },
      org,
      'user-1',
    );
    expect(uncertain.whatsappUnconfirmed).toBe(2);
    expect(uncertain.failedResidentIds).toEqual([]);
  });

  it('reports which template Meta rejected during a bulk rent reminder', async () => {
    mockPrisma.billingRecord.groupBy.mockResolvedValue([
      {
        residentId: 'res-1',
        _sum: { amount: 800000, paidAmount: 0 },
        _min: { dueDate: new Date('2025-01-01T00:00:00.000Z') },
      },
    ]);
    mockWhatsApp.send.mockResolvedValue({
      success: false,
      error: 'WhatsApp provider rejected the message (HTTP 400, code 131008)',
    });

    const result = await service.sendRentReminders(
      { channel: 'WHATSAPP', residentIds: ['res-1'] },
      'org-1',
      'user-1',
    );

    expect(result.whatsapp).toEqual({ accepted: 0, failed: 1, skipped: 0 });
    expect(result.whatsappError).toBe(
      'WhatsApp provider rejected the message (HTTP 400, code 131008) for template rent_overdue',
    );
    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metadata: expect.objectContaining({
          whatsappError: result.whatsappError,
        }),
      }),
    });
  });

  it('uses the approved WhatsApp template with the saved mandate authorization link', async () => {
    const [resident] = await mockPrisma.resident.findMany();
    resident.propertyId = 'property-1';
    mockPrisma.tenantMandate.findMany.mockResolvedValue([
      {
        tenantId: resident.id,
        propertyId: resident.propertyId,
        shortUrl: 'https://rzp.io/test',
        rentAmount: 1200000,
        billingDay: 5,
        property: { name: 'Green Residency' },
        unit: { roomNumber: '204' },
      },
    ]);
    const result = await service.sendRentReminders(
      { channel: 'WHATSAPP', kind: 'autopay', residentId: resident.id },
      'org-1',
      'user-1',
    );
    expect(mockWhatsApp.send).toHaveBeenCalledWith(
      expect.objectContaining({
        templateName: 'rent_autopay_mandate_invite',
        templateParams: expect.objectContaining({
          auth_url: 'https://rzp.io/test',
          billing_day: '5th',
        }),
      }),
    );
    expect(result.whatsapp).toEqual({ accepted: 1, failed: 0, skipped: 0 });
    expect(result.whatsappMessageId).toBe('wa-1');
  });

  it('reports email acceptance separately when there is no pending mandate for WhatsApp', async () => {
    const result = await service.sendRentReminders(
      { channel: 'BOTH', kind: 'autopay', residentId: 'res-1' },
      'org-1',
      'user-1',
    );
    expect(mockWhatsApp.send).not.toHaveBeenCalled();
    expect(result.whatsapp).toEqual({ accepted: 0, failed: 0, skipped: 1 });
    expect(result.email.accepted).toBe(1);
    expect(result.missingMandates).toBe(1);
  });

  it('falls back to rent_due_reminder if Meta rejects rent_overdue with 131008', async () => {
    mockPrisma.billingRecord.groupBy.mockResolvedValue([
      {
        residentId: 'res-1',
        _sum: { amount: 800000, paidAmount: 0 },
        _min: { dueDate: new Date('2025-01-01T00:00:00.000Z') },
      },
    ]);
    mockWhatsApp.send
      .mockResolvedValueOnce({
        success: false,
        error: 'WhatsApp provider rejected the message (HTTP 400, code 131008)',
      })
      .mockResolvedValueOnce({ success: true, messageId: 'wa-fallback' });

    const result = await service.sendRentReminders(
      { channel: 'WHATSAPP', residentId: 'res-1' },
      'org-1',
      'user-1',
    );
    expect(result.whatsapp).toEqual({ accepted: 1, failed: 0, skipped: 0 });
    expect(result.whatsappMessageId).toBe('wa-fallback');
    expect(mockWhatsApp.send).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        templateName: 'rent_due_reminder',
        templateLanguage: 'en',
      }),
    );
  });
});
