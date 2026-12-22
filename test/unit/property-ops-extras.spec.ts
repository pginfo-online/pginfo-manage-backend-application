import { describe, expect, it, vi } from 'vitest';
import { PropertyOpsExtrasService } from '../../src/modules/property-operations/application/property-ops-extras.service.js';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../src/common/errors/index.js';

function makeService(overrides: Record<string, any> = {}) {
  const prisma = {
    property: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    room: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      groupBy: vi.fn(),
      updateMany: vi.fn(),
    },
    booking: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
    occupancyRecord: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    auditLog: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({}),
    },
    resident: { findMany: vi.fn().mockResolvedValue([]) },
    lead: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
    },
    complaint: { findMany: vi.fn().mockResolvedValue([]) },
    payment: {
      findMany: vi.fn().mockResolvedValue([]),
      aggregate: vi.fn().mockResolvedValue({ _sum: { amount: 0 } }),
    },
    expense: { findMany: vi.fn().mockResolvedValue([]) },
    announcement: { findMany: vi.fn().mockResolvedValue([]) },
    roomCleaningLog: {
      upsert: vi.fn(),
    },
    $transaction: vi.fn(async (arg: any) =>
      typeof arg === 'function' ? arg(prisma) : Promise.all(arg),
    ),
    ...overrides,
  };
  return { prisma, service: new PropertyOpsExtrasService(prisma as any) };
}

describe('PropertyOpsExtrasService', () => {
  it('rejects occupancy timeline ranges exceeding 370 days', async () => {
    const { prisma, service } = makeService();
    prisma.property.findFirst.mockResolvedValue({
      id: 'p1',
      name: 'Alpha PG',
      type: 'PG',
      timezone: 'Asia/Kolkata',
    });

    await expect(
      service.getOccupancyTimeline('p1', 'org1', {
        startDate: '2025-01-01',
        endDate: '2026-12-31',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('builds occupancy timeline summary and flags overbooked beds', async () => {
    const { prisma, service } = makeService();
    prisma.property.findFirst.mockResolvedValue({
      id: 'p1',
      name: 'Alpha PG',
      type: 'PG',
      timezone: 'Asia/Kolkata',
    });
    prisma.room.groupBy.mockResolvedValue([{ floor: 'Ground' }]);
    prisma.room.findMany.mockResolvedValue([
      {
        id: 'r1',
        roomNumber: '101',
        floor: 'Ground',
        sharingType: 'DOUBLE',
        rentAmount: 1000000,
        unitType: 'Room',
        gender: 'UNISEX',
        status: 'OCCUPIED',
        isDisabledForRent: false,
        beds: [
          {
            id: 'b1',
            bedNumber: 'BedA',
            status: 'OCCUPIED',
            rentAmount: null,
            isDisabledForRent: false,
            residents: [
              {
                id: 'res1',
                firstName: 'Aarav',
                lastName: 'Sharma',
                mobile: '9876543210',
                whatsappNumber: null,
                status: 'ACTIVE',
                monthlyRent: 1000000,
                joiningDate: new Date('2026-11-01T00:00:00Z'),
                moveInDate: new Date('2026-11-01T00:00:00Z'),
                moveOutDate: null,
                expectedVacatingDate: null,
                lockInEndDate: null,
                agreementPeriodMonths: 11,
              },
            ],
          },
          {
            id: 'b2',
            bedNumber: 'BedB',
            status: 'AVAILABLE',
            rentAmount: null,
            isDisabledForRent: false,
            residents: [],
          },
        ],
      },
    ]);
    prisma.booking.findMany.mockResolvedValue([
      {
        id: 'bk1',
        roomId: 'r1',
        bedId: 'b1',
        guestName: 'Riya',
        guestMobile: '9999999999',
        tokenAmount: 200000,
        expectedMoveIn: new Date('2026-12-10T00:00:00Z'),
        expiryDate: new Date('2026-12-20T00:00:00Z'),
        status: 'CONFIRMED',
      },
    ]);

    const res = await service.getOccupancyTimeline('p1', 'org1', {
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });

    expect(res.summary.totalBeds).toBe(2);
    expect(res.summary.occupiedBeds).toBe(1);
    expect(res.summary.vacantBeds).toBe(1);
    expect(res.summary.overbookedBeds).toBe(1);
    expect((res.floors[0].rooms[0].beds as any[])[0].isOverbooked).toBe(true);
  });

  it('throws ConflictError when saving a listing slug owned by another property', async () => {
    const { prisma, service } = makeService();
    prisma.property.findFirst
      .mockResolvedValueOnce({ id: 'p1', name: 'Sunrise', listingSlug: 'sunrise' })
      .mockResolvedValueOnce({ id: 'p2' });

    await expect(
      service.savePropertyListing('p1', 'org1', 'u1', {
        isListedPublicly: true,
        listingSlug: 'taken-slug',
        listingConfig: {
          highlights: [],
          preferredTenants: ['STUDENTS'],
          sharingLabels: [],
          showContactPhone: true,
          physicalToursEnabled: true,
          videoToursEnabled: true,
          nearbyLandmarks: [],
          wishlistsCount: 0,
        },
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('creates a Lead for public listing tour enquiries and masks unlisted properties', async () => {
    const { prisma, service } = makeService();
    prisma.property.findFirst.mockResolvedValueOnce(null);
    await expect(service.getPublicListingBySlug('missing')).rejects.toBeInstanceOf(
      NotFoundError,
    );

    prisma.property.findFirst.mockResolvedValueOnce({
      id: 'p1',
      organizationId: 'org1',
      name: 'Sunrise Residency',
    });
    prisma.lead.create.mockResolvedValueOnce({ id: 'lead1', status: 'NEW' });

    const out = await service.submitPublicListingEnquiry('sunrise-residency', {
      name: 'Kiran',
      mobile: '9876543210',
      enquiryType: 'PHYSICAL_TOUR',
      preferredDate: '2026-12-25',
    });

    expect(out.success).toBe(true);
    expect(out.enquiryId).toBe('lead1');
    expect(prisma.lead.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          propertyId: 'p1',
          organizationId: 'org1',
          source: 'physical_tour',
        }),
      }),
    );
  });

  it('merges and filters unified property timeline events', async () => {
    const { prisma, service } = makeService();
    prisma.property.findFirst.mockResolvedValue({ id: 'p1' });
    prisma.auditLog.findMany.mockResolvedValue([
      {
        id: 'a1',
        action: 'room.create',
        entityType: 'Room',
        entityId: 'r1',
        metadata: { roomNumber: '101' },
        createdAt: new Date('2026-12-22T02:00:00Z'),
        user: { firstName: 'Owner', lastName: null },
      },
    ]);
    prisma.payment.findMany.mockResolvedValue([
      {
        id: 'pay1',
        amount: 900000,
        mode: 'UPI',
        status: 'CONFIRMED',
        createdAt: new Date('2026-12-22T03:00:00Z'),
        resident: { firstName: 'Amit', lastName: 'Rao' },
      },
    ]);

    const all = await service.getTimeline('p1', 'org1', {
      category: 'ALL',
      page: 1,
      limit: 10,
    });
    expect(all.meta.total).toBe(2);
    expect(all.data[0].category).toBe('FINANCE');

    const inventoryOnly = await service.getTimeline('p1', 'org1', {
      category: 'INVENTORY',
      page: 1,
      limit: 10,
    });
    expect(inventoryOnly.meta.total).toBe(1);
    expect(inventoryOnly.data[0].title).toBe('Added Room 101');
  });
});

describe('Listings pagination', () => {
  it('filters only cards while keeping organization totals and stable page order', async () => {
    const lead = { count: vi.fn().mockResolvedValue(3) };
    const { service, prisma } = makeService({ lead });
    prisma.property.findMany.mockResolvedValueOnce([
      {city:'Pune',isListedPublicly:true},{city:'Delhi',isListedPublicly:false},
    ]).mockResolvedValueOnce([{id:'a', name:'Maple', rooms:[],_count:{leads:4}}]);
    prisma.property.count.mockResolvedValue(13);
    const result = await service.getListingsOverview('org1',{page:2,limit:12,status:'LISTED',city:'Pune'});
    expect(result.meta).toMatchObject({total:13,page:2,hasMore:false});
    expect(result.data[0].leadsCount).toBe(4);
    expect(result.kpis).toMatchObject({newLeads:3,listedProperties:1,unlistedProperties:1});
    expect(prisma.property.findMany).toHaveBeenLastCalledWith(expect.objectContaining({
      skip:12,take:12,orderBy:[{createdAt:'desc'},{id:'desc'}],
      where:expect.objectContaining({organizationId:'org1',city:{equals:'Pune',mode:'insensitive'},isListedPublicly:true}),
    }));
    for(const [args] of lead.count.mock.calls) expect(args.where.organizationId).toBe('org1');
  });
});

it('rejects public bookings for disabled tours before creating a lead', async () => {
  const { prisma, service } = makeService();
  prisma.property.findFirst.mockResolvedValue({
    id: 'p1', organizationId: 'org1', listingConfig: { videoToursEnabled: false },
  });
  await expect(service.submitPublicListingEnquiry('maple', {
    name: 'Example', mobile: '9000000000', enquiryType: 'VIDEO_TOUR',
  })).rejects.toBeInstanceOf(ValidationError);
  expect(prisma.lead.create).not.toHaveBeenCalled();
});
