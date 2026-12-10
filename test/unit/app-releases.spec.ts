import { describe, expect, it, vi } from 'vitest';
import { AppUpdateType } from '@prisma/client';
import {
  AppReleasesService,
  compareSemver,
} from '../../src/modules/admin/application/app-releases.service.js';
import type { PlatformAdminContext } from '../../src/modules/admin/domain/admin-permissions.js';

const actor: PlatformAdminContext = {
  id: 'admin-1',
  userId: '11111111-1111-1111-1111-111111111111',
  role: 'SUPER_ADMIN',
  permissions: ['settings.read', 'settings.write'],
  email: 'admin@pginfo.test',
};

describe('AppReleasesService (PostgreSQL)', () => {
  it('compares semantic versions accurately', () => {
    expect(compareSemver('1.2.0', '1.1.9')).toBe(1);
    expect(compareSemver('1.0.1', '1.0.1')).toBe(0);
    expect(compareSemver('1.0.0', '1.0.2')).toBe(-1);
  });

  it('escalates to mandatory when client build or version is below minimum supported', () => {
    const prisma = {} as never;
    const audit = {} as never;
    const service = new AppReleasesService(prisma, audit);
    const policy = {
      platform: 'android' as const,
      revision: 2,
      mode: 'optional' as const,
      updateType: 'optional' as const,
      build: 10,
      latestBuild: 10,
      minSupportedBuild: 5,
      latestVersion: '2.0.0',
      minSupportedVersion: '1.5.0',
      rolloutPercentage: 25,
      isMaintenance: false,
      title: 'Update',
      message: 'Please update',
      releaseNotes: [],
      url: 'https://play.google.com/store/apps/details?id=com.pginfo.onlinee',
      storeUrl: 'https://play.google.com/store/apps/details?id=com.pginfo.onlinee',
      remindIntervalHours: 24,
      maintenanceEta: null,
      isActive: true,
      updatedAt: null,
    };

    expect(service.evaluateClientAction(policy, '1.4.0', 6, 90), 'mandatory');
    expect(service.evaluateClientAction(policy, '1.6.0', 4, 90), 'mandatory');
    expect(service.evaluateClientAction(policy, '1.6.0', 7, 10), 'optional');
    expect(service.evaluateClientAction(policy, '1.6.0', 7, 50), 'none');
    expect(service.evaluateClientAction(policy, '2.0.0', 10, 10), 'none');
  });

  it('does not treat a stale lower version with a higher build as newer', () => {
    const prisma = {} as never;
    const audit = {} as never;
    const service = new AppReleasesService(prisma, audit);
    const policy = {
      platform: 'android' as const,
      revision: 2,
      mode: 'optional' as const,
      updateType: 'optional' as const,
      build: 25,
      latestBuild: 25,
      minSupportedBuild: 1,
      latestVersion: '1.0.4',
      minSupportedVersion: '1.0.0',
      rolloutPercentage: 100,
      isMaintenance: false,
      title: 'Update',
      message: 'Please update',
      releaseNotes: [],
      url: 'https://play.google.com/store/apps/details?id=com.pginfo.onlinee',
      storeUrl: 'https://play.google.com/store/apps/details?id=com.pginfo.onlinee',
      remindIntervalHours: 24,
      maintenanceEta: null,
      isActive: true,
      updatedAt: null,
    };

    expect(service.evaluateClientAction(policy, '1.0.6', 8)).toBe('none');
  });

  it('publishes policy to PostgreSQL, writes audit log, and invalidates Redis cache', async () => {
    const updatedRow = {
      id: '22222222-2222-2222-2222-222222222222',
      platform: 'android',
      updateType: AppUpdateType.REMIND_LATER,
      latestVersion: '1.2.0',
      minSupportedVersion: '1.0.0',
      latestBuild: 8,
      minSupportedBuild: 3,
      title: 'Version 1.2.0',
      message: 'Buffets & Dark Mode',
      releaseNotes: ['New Buffets', 'Dark Mode'],
      storeUrl: 'https://play.google.com/store/apps/details?id=com.pginfo.onlinee',
      remindIntervalHours: 24,
      maintenanceEta: null,
      isActive: true,
      revision: 2,
      updatedByUserId: actor.userId,
      createdAt: new Date('2026-12-07T00:00:00Z'),
      updatedAt: new Date('2026-12-07T01:00:00Z'),
      updatedBy: null,
    };

    const tx = {
      appReleasePolicy: {
        update: vi.fn().mockResolvedValue(updatedRow),
      },
    };
    const prisma = {
      appReleasePolicy: {
        findUnique: vi.fn().mockResolvedValue({ ...updatedRow, revision: 1 }),
      },
      $transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    } as never;
    const audit = { record: vi.fn().mockResolvedValue({}) } as never;
    const redis = { get: vi.fn(), set: vi.fn(), del: vi.fn().mockResolvedValue(1) } as never;

    const service = new AppReleasesService(prisma, audit, redis);
    const result = await service.publishPolicy(
      'android',
      {
        revision: 1,
        mode: 'remind',
        latestBuild: 8,
        minSupportedBuild: 3,
        latestVersion: '1.2.0',
        minSupportedVersion: '1.0.0',
        title: 'Version 1.2.0',
        message: 'Buffets & Dark Mode',
        releaseNotes: ['New Buffets', 'Dark Mode'],
        storeUrl: 'https://play.google.com/store/apps/details?id=com.pginfo.onlinee',
      },
      actor,
    );

    expect(result.revision).toBe(2);
    expect(result.mode).toBe('remind');
    expect((audit as { record: ReturnType<typeof vi.fn> }).record).toHaveBeenCalledTimes(1);
    expect((redis as { del: ReturnType<typeof vi.fn> }).del).toHaveBeenCalledWith(
      'app:release:v2:android',
      'app:release:v1:android',
    );
  });
});
