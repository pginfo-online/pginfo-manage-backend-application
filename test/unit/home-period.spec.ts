import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardService } from '../../src/modules/reporting/application/dashboard.service.js';
import { periodSchema } from '../../src/modules/reporting/api/dto/dashboard.dto.js';
import type { PrismaService } from '../../src/platform/database/index.js';

describe('Home reporting periods', () => {
  afterEach(() => vi.useRealTimers());
  it.each([
    ['today', '2026-01-01', '2026-01-02'],
    ['month', '2026-01-01', '2026-02-01'],
    ['lastMonth', '2025-12-01', '2026-01-01'],
    ['year', '2026-01-01', '2027-01-01'],
    ['lastYear', '2025-01-01', '2026-01-01'],
  ])('uses local calendar boundaries for %s', async (range, from, until) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-12-31T19:00:00Z'));
    const propertyId = '1870f891-bc98-4b64-bd85-4e3be0b6fc23';
    const db = {
      property: {
        findFirst: vi.fn().mockResolvedValue({ timezone: 'Asia/Kolkata' }),
      },
      $queryRaw: vi
        .fn()
        .mockResolvedValueOnce([{ collected: 500n, rent: 400n }])
        .mockResolvedValueOnce([{ dues: 10n }])
        .mockResolvedValueOnce([{ rooms: 2, beds: 4, tenants: 3 }]),
      resident: {
        aggregate: vi
          .fn()
          .mockResolvedValue({ _sum: { securityDeposit: 100 } }),
      },
      expense: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { amount: 60 } }),
      },
    };
    const result = await new DashboardService(
      db as unknown as PrismaService,
    ).getPeriod('org', periodSchema.parse({ range, propertyId }));
    expect(result).toMatchObject({
      from,
      collected: 500,
      rent: 400,
      dues: 10,
      expenses: 60,
      deposits: 100,
    });
    expect(db.expense.aggregate.mock.calls[0][0].where).toEqual({
      organizationId: 'org',
      propertyId,
      expenseDate: { gte: new Date(from), lt: new Date(until) },
    });
    if (range === 'lastMonth')
      expect(result).toMatchObject({ rooms: 2, beds: 4, tenants: 3 });
    else expect(result).not.toHaveProperty('rooms');
  });
  it('rejects properties outside the organization before querying financial data', async () => {
    const db = { property: { findFirst: vi.fn().mockResolvedValue(null) } };
    await expect(
      new DashboardService(db as unknown as PrismaService).getPeriod('org', {
        range: 'today',
        propertyId: 'other',
      }),
    ).rejects.toThrow('Property not found');
  });
});
