import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RazorpayAdapter } from '../../src/modules/finance/infrastructure/razorpay.adapter.js';

const gateway = () =>
  new RazorpayAdapter(
    new ConfigService({
      RAZORPAY_KEY_ID: 'rzp_test_fixture',
      RAZORPAY_KEY_SECRET: 'fixture-secret',
    }),
  );

afterEach(() => vi.unstubAllGlobals());

describe('Legacy Razorpay bank verification', () => {
  it('requires an active, verified default bank account to report verification', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          activation_status: 'activated',
          active_configuration: {
            settlement_accounts: [
              {
                method: 'bank_account',
                active: true,
                verification_status: 'verified',
                bank_account: { is_default: true },
              },
            ],
          },
        }),
      ),
    );
    await expect(
      gateway().fetchRouteBankVerification('acc_Fixture', 'acc_prd_Fixture'),
    ).resolves.toBe(true);
  });
});
