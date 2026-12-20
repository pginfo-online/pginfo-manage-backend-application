import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LeadsService } from '../../src/modules/leads/application/leads.service.js';

describe('LeadsService Public QR Join', () => {
  let service: LeadsService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      property: {
        findFirst: vi.fn(),
      },
      room: {
        findFirst: vi.fn(),
      },
      lead: {
        create: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
    };
    service = new LeadsService(mockPrisma as any);
  });

  it('returns sanitized property and room context for QR landing page', async () => {
    mockPrisma.property.findFirst.mockResolvedValue({
      id: 'prop-1',
      name: 'Vanalilka 2',
      type: 'PG',
      addressLine1: '12 Main Rd',
      addressLine2: 'Sector 4',
      city: 'Bengaluru',
      state: 'Karnataka',
      rooms: [
        { id: 'room-1', roomNumber: '101', floor: '1', sharingType: 'DOUBLE', rentAmount: 900000 },
      ],
    });

    const res = await service.getPublicJoinContext('prop-1', 'room-1');
    expect(res.property.name).toBe('Vanalilka 2');
    expect(res.selectedRoom?.roomNumber).toBe('101');
  });

  it('creates a qr_self_onboarding lead and audit log for public submission', async () => {
    mockPrisma.property.findFirst.mockResolvedValue({
      id: 'prop-1',
      organizationId: 'org-1',
      name: 'Vanalilka 2',
    });
    mockPrisma.room.findFirst.mockResolvedValue({
      id: 'room-1',
      roomNumber: '101',
      rentAmount: 900000,
      sharingType: 'DOUBLE',
    });
    mockPrisma.lead.create.mockResolvedValue({
      id: 'lead-1',
      name: 'Aarav Sharma',
    });

    const out = await service.submitPublicJoin({
      propertyId: 'prop-1',
      roomId: 'room-1',
      name: 'Aarav Sharma',
      mobile: '9876543210',
      tenantType: 'PROFESSIONAL',
      moveInDate: '2026-12-10',
    });

    expect(out.status).toBe('SUBMITTED');
    expect(out.roomNumber).toBe('101');
    expect(mockPrisma.lead.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-1',
          propertyId: 'prop-1',
          source: 'qr_self_onboarding',
        }),
      }),
    );
    expect(mockPrisma.auditLog.create).toHaveBeenCalled();
  });

  it('round-trips alternatePhone and visitType cleanly through notes', async () => {
    mockPrisma.property.findFirst.mockResolvedValue({ id: 'prop-1' });
    mockPrisma.lead.create.mockImplementation(async ({ data }: any) => ({
      id: 'lead-2',
      ...data,
    }));

    const created = await service.create(
      {
        propertyId: 'prop-1',
        name: 'Riya Verma',
        mobile: '9876543210',
        alternatePhone: '9123456789',
        visitType: 'Physical Visit',
        notes: 'Prefers top floor',
        source: 'walk_in',
      },
      'org-1',
    );

    expect(mockPrisma.lead.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          notes:
            'Alt Phone: 9123456789 | Visit Type: Physical Visit | Prefers top floor',
        }),
      }),
    );
    expect(created.alternatePhone).toBe('9123456789');
    expect(created.visitType).toBe('Physical Visit');
    expect(created.notes).toBe('Prefers top floor');
  });
});
