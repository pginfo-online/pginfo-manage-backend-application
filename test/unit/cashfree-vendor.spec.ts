import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CashfreeAdapter,
  CashfreeApiError,
} from '../../src/modules/finance/infrastructure/cashfree.adapter.js';
import { cashfreeVendorSchema } from '../../src/modules/finance/api/dto/payout.dto.js';

const rentLineOfBusiness = 'Real Estate, Housing, Rentals';
const fixturePan = 'AAAPA0000A';
const fixtureGstin = '27AAAPA0000A1Z0';
const accountId = '10000000-0000-4000-8000-000000000001';
const vendorId = 'pg_fixture';
const payload = {
  vendor_id: vendorId,
  kyc_details: { pan: fixturePan, business_type: rentLineOfBusiness },
};
const gateway = new CashfreeAdapter(
  new ConfigService({
    CASHFREE_KEY_ID: 'test',
    CASHFREE_KEY_SECRET: 'fixture-secret',
    CASHFREE_ENVIRONMENT: 'sandbox',
  }),
);

afterEach(() => vi.unstubAllGlobals());

describe('Cashfree vendor onboarding', () => {
  it('accepts a matching GSTIN after normalization and supports individual onboarding without GSTIN', () => {
    expect(
      cashfreeVendorSchema.parse({
        account_type: 'BUSINESS',
        business_type: rentLineOfBusiness,
        pan: fixturePan.toLowerCase(),
        gst: ' ' + fixtureGstin.toLowerCase() + ' ',
      }),
    ).toMatchObject({ pan: fixturePan, gst: fixtureGstin });
    expect(
      cashfreeVendorSchema.safeParse({
        account_type: 'INDIVIDUAL',
        business_type: rentLineOfBusiness,
        pan: fixturePan,
      }).success,
    ).toBe(true);
  });

  it('starts creation only when the lookup confirms that a vendor is missing', async () => {
    const provider = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ message: 'vendor does not exist' }, { status: 400 }),
      )
      .mockResolvedValueOnce(
        Response.json(
          { message: 'Invalid merchant configuration' },
          { status: 400 },
        ),
      );
    vi.stubGlobal('fetch', provider);

    await expect(gateway.getVendor(vendorId)).rejects.toMatchObject({
      providerStatus: 400,
      vendorMissing: true,
    });
    await expect(gateway.getVendor(vendorId)).rejects.toMatchObject({
      providerStatus: 400,
      vendorMissing: false,
    });
  });

  it('provides safe guidance and a traceable request ID for a provider validation error', async () => {
    const provider = vi.fn().mockResolvedValueOnce(
      Response.json(
        {
          code: 'api_request_failed',
          message:
            '[Please enter valid GST number but it was ' + fixtureGstin + ']',
        },
        { status: 400 },
      ),
    );
    vi.stubGlobal('fetch', provider);

    const error = await gateway
      .createVendor(accountId, payload)
      .catch((reason: unknown) => reason);
    const request = provider.mock.calls[0]?.[1] as RequestInit;
    const requestId = new Headers(request.headers).get('x-request-id');
    expect(requestId).toMatch(/^[a-f0-9-]{36}$/);
    expect(error).toMatchObject({
      status: 422,
      message: expect.stringContaining('Cashfree rejected the GSTIN'),
    });
    expect((error as Error).message).toContain(requestId);
    expect((error as Error).message).not.toContain(fixtureGstin);
    expect(error).not.toBeInstanceOf(CashfreeApiError);
  });

  it('reuses the request key for a retry and creates a different key for corrected KYC', async () => {
    const provider = vi.fn(() =>
      Promise.resolve(Response.json({ vendor_id: vendorId, status: 'ACTIVE' })),
    );
    vi.stubGlobal('fetch', provider);

    await gateway.createVendor(accountId, payload);
    await gateway.createVendor(accountId, payload);
    await gateway.createVendor(accountId, {
      ...payload,
      kyc_details: { ...payload.kyc_details, gst: fixtureGstin },
    });

    const calls = provider.mock.calls as unknown as [string, RequestInit][];
    const keys = calls.map(([, request]) =>
      new Headers(request.headers).get('x-idempotency-key'),
    );
    expect(keys[0]).toMatch(/^[a-f0-9-]{36}$/);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
    expect(
      calls.every(
        ([, request]) =>
          JSON.parse(request.body as string).vendor_id === vendorId,
      ),
    ).toBe(true);
  });

  it('explains Cashfree’s line-of-business validation error', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json(
            { code: 'kyc_details.business_type_missing' },
            { status: 400 },
          ),
        ),
    );

    await expect(
      gateway.createVendor(accountId, payload),
    ).rejects.toMatchObject({
      status: 422,
      message: expect.stringContaining(rentLineOfBusiness),
    });
  });
});
