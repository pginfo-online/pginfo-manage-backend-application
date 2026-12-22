import { describe, expect, it, vi } from 'vitest';
import { ReviewsService } from '../../src/modules/reviews/application/reviews.service.js';
import { timelineQuerySchema } from '../../src/modules/property-operations/api/dto/property.dto.js';

function setup() {
  const db = {
    property: { findFirst: vi.fn().mockResolvedValue({ name: 'Maple House' }) },
    resident: {
      findMany: vi.fn().mockResolvedValue([{ id: 'r', mobile: 'test' }]),
    },
    feedbackDispatch: {
      createMany: vi.fn().mockResolvedValue({ count: 1 }),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    feedbackResponse: { create: vi.fn() },
    feedbackSurvey: { findFirst: vi.fn().mockResolvedValue(null) },
  };
  const adapter = { send: vi.fn().mockResolvedValue({ success: true }) };
  return { db, adapter, service: new ReviewsService(db as never, adapter) };
}
const request = {
  surveyId: 'survey-movein-ready',
  propertyId: 'p',
  target: 'ALL',
  channel: 'WHATSAPP',
} as const;

describe('Property feedback', () => {
  it('rejects invalid dates and inverted activity ranges', () => {
    expect(timelineQuerySchema.safeParse({ from: '2026-02-30' }).success).toBe(
      false,
    );
    expect(
      timelineQuerySchema.safeParse({ from: '2026-02-05', to: '2026-02-04' })
        .success,
    ).toBe(false);
  });
  it('limits delivery to eligible residents and skips duplicates', async () => {
    const { db, adapter, service } = setup();
    db.feedbackDispatch.createMany.mockResolvedValueOnce({ count: 0 });
    expect((await service.sendSurvey(request, 'org')).skippedCount).toBe(1);
    expect(adapter.send).not.toHaveBeenCalled();
    expect((await service.sendSurvey(request, 'org')).dispatchedCount).toBe(1);
    expect(db.resident.findMany.mock.calls[0][0].where).toMatchObject({
      organizationId: 'org',
      propertyId: 'p',
      sendWhatsappReminder: true,
    });
  });
  it('does not report provider rejection as a send', async () => {
    const { db, adapter, service } = setup();
    adapter.send.mockResolvedValueOnce({ success: false });
    expect((await service.sendSurvey(request, 'org')).success).toBe(false);
    expect(db.feedbackDispatch.deleteMany).toHaveBeenCalledOnce();
  });
  it('does not broaden an empty recipient selection', async () => {
    const { service, adapter } = setup();
    await expect(
      service.sendSurvey({ ...request, target: 'SELECT_TENANTS' }, 'org'),
    ).rejects.toThrow();
    expect(adapter.send).not.toHaveBeenCalled();
  });
  it('rejects a foreign survey and an out-of-scale reply', async () => {
    const { service, db } = setup();
    const dto = {
      surveyId: 'fc42fc54-12f4-4ec8-9d6c-a8bfb4136440',
      residentName: 'Test',
      score: 8,
    };
    await expect(service.submitResponse(dto, 'org')).rejects.toThrow();
    expect(db.feedbackSurvey.findFirst).toHaveBeenCalledWith({
      where: { id: dto.surveyId, organizationId: 'org' },
    });
    await expect(
      service.submitResponse({ ...dto, surveyId: request.surveyId }, 'org'),
    ).rejects.toThrow();
    expect(db.feedbackResponse.create).not.toHaveBeenCalled();
  });
});
