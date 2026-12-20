import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { ObjectId } from 'mongodb';
import { CatalogueController } from '../../src/modules/listings/admin/catalogue.controller.js';
import {
  match,
  checkAccess,
} from '../../src/modules/listings/admin/catalogue.read.js';
import {
  changes,
  create,
  edit,
  decision,
  filters,
  locationInput,
} from '../../src/modules/listings/admin/catalogue.schema.js';
import type { PlatformAdminContext } from '../../src/modules/admin/domain/admin-permissions.js';
const id = new ObjectId().toHexString();
const version = new Date().toISOString();
describe('public catalogue administration', () => {
  it('uses the moderation permission and additional write/export checks', () => {
    expect(
      Reflect.getMetadata('platformPermissions', CatalogueController),
    ).toEqual(['listings.moderate']);
    expect(
      Reflect.getMetadata(
        'platformPermissions',
        CatalogueController.prototype.cityWorkbook,
      ),
    ).toEqual(['listings.moderate', 'reports.read', 'users.read']);
    for (const method of [
      'create',
      'edit',
      'addLocation',
      'updateLocation',
      'deleteLocation',
    ] as const)
      expect(
        Reflect.getMetadata(
          'platformPermissions',
          CatalogueController.prototype[method],
        ),
      ).toEqual(['listings.moderate', 'properties.write']);
    expect(
      Reflect.getMetadata(
        'platformPermissions',
        CatalogueController.prototype.download,
      ),
    ).toEqual(['listings.moderate', 'reports.read']);
    const admin = {
      permissions: ['listings.moderate'],
    } as PlatformAdminContext;
    expect(() => checkAccess('users', admin)).toThrow(ForbiddenException);
    expect(() =>
      new CatalogueController(null as never, null as never).moderate(
        admin,
        'actor',
        id,
        { version, action: 'delete', reason: 'test' },
      ),
    ).toThrow(ForbiddenException);
  });
  it('rejects stale input formats, invalid ranges, operators and missing review reasons', () => {
    for (const f of [
      { cityId: 'x' },
      { q: { $gt: '' } },
      { min: '25', max: '1' },
      { from: '2026-12-30', to: '2026-12-01' },
      { page: '0' },
      { $where: 'test' },
    ])
      expect(filters.safeParse(f).success).toBe(false);
    for (const action of ['delete', 'rejected', 'correction_required'])
      expect(decision.safeParse({ version, action, reason: ' ' }).success).toBe(
        false,
      );
    expect(decision.safeParse({ action: 'approved' }).success).toBe(false);
    expect(
      locationInput.safeParse({
        name: 'Test',
        order: 0,
        isActive: true,
        image: { url: 'javascript:alert(1)' },
      }).success,
    ).toBe(false);
  });
  it('cannot override protected listing fields via edits or old snapshots', () => {
    const unsafe = {
      title: 'Next title',
      owner: id,
      status: 'approved',
      isVerified: true,
      pricing: { expectedPrice: 5000, internal: true },
    };
    expect(
      edit.safeParse({ changes: unsafe, version, mode: 'save' }).success,
    ).toBe(false);
    expect(changes.parse(unsafe)).toEqual({
      title: 'Next title',
      pricing: { expectedPrice: 5000 },
    });
  });
  it('validates beds and category-specific details before creation', () => {
    const property = {
      title: 'Test house',
      address: 'Example street',
      cityId: id,
      areaId: id,
      owner: id,
      purpose: 'rent',
      pricing: { expectedPrice: 9000 },
      contactPhone: '9000000000',
    };
    expect(
      create.safeParse({
        ...property,
        category: 'pg',
        pgDetails: {
          roomConfigs: [
            { shareType: 'double', rent: 9000, totalBeds: 1, availableBeds: 2 },
          ],
        },
      }).success,
    ).toBe(false);
    expect(
      create.safeParse({
        ...property,
        category: 'commercial',
        commercialDetails: {
          commercialSubtype: 'office_space',
          carpetAreaSqFt: 500,
        },
      }).success,
    ).toBe(true);
    expect(
      create.safeParse({
        ...property,
        category: 'residential_rental',
        residentialDetails: { bhk: '2BHK', bathrooms: 1, carpetAreaSqFt: 500 },
      }).success,
    ).toBe(true);
  });
  it('applies literal search, ObjectId filters, UTC date boundaries and queue states', () => {
    const query = match(
      'properties',
      filters.parse({
        q: '[A].*',
        status: 'review_queue',
        cityId: id,
        areaId: id,
        max: '123',
        to: '2026-12-31',
        verified: 'true',
        hasPhotos: 'false',
      }),
    );
    expect(query.cityId.equals(id) && query.areaId.equals(id)).toBe(true);
    expect(query.$and[0].$or[0].title.test('ABC')).toBe(false);
    expect(query.status.$in).toContain('submitted');
    expect(query.createdAt.$lt).toEqual(new Date('2027-01-01'));
    expect(query['pricing.expectedPrice']).toEqual({ $lte: 123 });
    expect(query['photos.0']).toEqual({ $exists: false });
    expect(query.isVerified).toBe(true);
  });
});
