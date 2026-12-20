import { describe, it, expect, vi } from 'vitest';
import { ComplaintStateMachine } from '../../src/modules/maintenance/domain/complaint-state-machine.js';
import { ComplaintsService } from '../../src/modules/maintenance/application/complaints.service.js';
import { BadRequestException } from '@nestjs/common';

describe('ComplaintStateMachine', () => {
  it('should allow valid transitions: RECEIVED -> VERIFIED', () => {
    expect(() =>
      ComplaintStateMachine.validateTransition('RECEIVED', 'VERIFIED'),
    ).not.toThrow();
  });

  it('should allow valid transitions: VERIFIED -> RESOLVED', () => {
    expect(() =>
      ComplaintStateMachine.validateTransition('VERIFIED', 'RESOLVED'),
    ).not.toThrow();
  });

  it('should allow re-opening a RESOLVED complaint to RECEIVED', () => {
    expect(() =>
      ComplaintStateMachine.validateTransition('RESOLVED', 'RECEIVED'),
    ).not.toThrow();
  });

  it('should throw BadRequestException on invalid transitions', () => {
    expect(() =>
      ComplaintStateMachine.validateTransition('RESOLVED', 'TEAM_WORKING'),
    ).toThrow(BadRequestException);
  });
});

describe('ComplaintsService.summary', () => {
  it('returns mapped complaint KPI counts', async () => {
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValue([
        { total: 9, open: 4, inProgress: 2, critical: 1, resolved: 3 },
      ]),
    };
    const service = new ComplaintsService(prisma as any);
    await expect(service.summary('org-1', 'prop-1')).resolves.toEqual({
      total: 9,
      open: 4,
      inProgress: 2,
      critical: 1,
      resolved: 3,
    });
    expect(prisma.$queryRaw).toHaveBeenCalledOnce();
  });
});
