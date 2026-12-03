import { createHmac, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { GlobalExceptionFilter } from '../src/common/errors/index.js';
import {
  CashfreeAdapter,
  CashfreeApiError,
  type CashfreeLink,
  type CashfreeRefund,
} from '../src/modules/finance/infrastructure/cashfree.adapter.js';
import { WHATSAPP_ADAPTER } from '../src/modules/communications/domain/notification.interfaces.js';
import { CashfreeAutopayService } from '../src/modules/finance/application/cashfree-autopay.service.js';
import { rentReminderToken } from '../src/modules/finance/domain/rent-reminder-link.js';
import { dateKeyInTimeZone } from '../src/common/time/property-date.js';
import { PrismaService } from '../src/platform/database/index.js';

const rentLineOfBusiness = 'Real Estate, Housing, Rentals';

describe('Cashfree rent collection and settlement', () => {
  let app: INestApplication<App>;
  let db: PrismaService;
  let owner: string;
  let finance: string;
  let organizationId: string;
  let residentId: string;
  let billId: string;
  const secret = 'cashfree-e2e-fixture';
  let vendorId: string;
  const orderId = 'order_' + randomUUID().replaceAll('-', '');
  const gatewayPaymentId = Date.now().toString();
  const linkRows = new Map<string, CashfreeLink>();
  const refunds: CashfreeRefund[] = [];
  const sendWhatsApp = vi
    .fn()
    .mockResolvedValue({ success: true, messageId: 'accepted-e2e' });

  beforeAll(async () => {
    if (
      !['127.0.0.1', 'localhost', '[::1]', 'postgres'].includes(
        new URL(process.env['DATABASE_URL']!).hostname,
      )
    )
      throw new Error('Run this test with a disposable local database');
    process.env['CASHFREE_KEY_ID'] = 'fixture-only';
    process.env['CASHFREE_KEY_SECRET'] = secret;
    process.env['CASHFREE_ENVIRONMENT'] = 'sandbox';
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(WHATSAPP_ADAPTER)
      .useValue({ send: sendWhatsApp })
      .compile();
    app = mod.createNestApplication({ logger: false, rawBody: true });
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();
    db = app.get(PrismaService);
    const config = app.get(ConfigService);
    config.set('CASHFREE_KEY_ID', 'fixture-only');
    config.set('CASHFREE_KEY_SECRET', secret);
    config.set('CASHFREE_ENVIRONMENT', 'sandbox');
    config.set('CASHFREE_RENT_CHECKOUT_MODE', 'link');
    config.set(
      'CASHFREE_WEBHOOK_URL',
      'https://example.test/api/v1/webhooks/cashfree',
    );
    const gateway = app.get(CashfreeAdapter);
    vi.spyOn(gateway, 'createLink').mockImplementation(async (input) => {
      const link = {
        link_id: input.id,
        link_currency: 'INR',
        link_status: 'ACTIVE',
        link_amount: input.amount / 100,
        link_url: 'https://payments-test.cashfree.com/links/' + input.id,
        order_splits: [
          { vendor_id: input.vendorId, amount: input.ownerAmount / 100 },
        ],
      };
      linkRows.set(input.id, link);
      return link;
    });
    vi.spyOn(gateway, 'getLink').mockImplementation(async (id) =>
      linkRows.get(id)!,
    );
    vi.spyOn(gateway, 'getLinkOrders').mockResolvedValue([
      { order_id: orderId, order_status: 'PAID' },
    ]);
    vi.spyOn(gateway, 'getPayments').mockResolvedValue([
      {
        order_id: orderId,
        cf_payment_id: gatewayPaymentId,
        payment_status: 'SUCCESS',
        payment_currency: 'INR',
        payment_amount: 10000,
        payment_time: new Date().toISOString(),
      },
    ]);
    vi.spyOn(gateway, 'getVendorOrder').mockImplementation(async () => ({
      settlement: { cf_payment_id: gatewayPaymentId, order_currency: 'INR' },
      vendors: [
        {
          vendor_id: vendorId,
          settlement_id: '70999',
          settlement_amount: 9695,
        },
      ],
    }));
    vi.spyOn(gateway, 'getVendor').mockImplementation(async (id) => {
      if (id !== vendorId) throw new CashfreeApiError(404);
      return { vendor_id: id, status: 'ACTIVE' };
    });
    vi.spyOn(gateway, 'createVendor').mockImplementation(async (_, data) => {
      const vendor = data as { vendor_id: string };
      vendorId = vendor.vendor_id;
      expect(data).toMatchObject({
        verify_account: true,
        bank: { account_number: '123456789012', ifsc: 'HDFC0001234' },
        name: 'Test Owner',
        kyc_details: { pan: 'AAAAA0000A', business_type: rentLineOfBusiness },
      });
      return { vendor_id: vendorId, status: 'IN_BENE_CREATION' };
    });
    vi.spyOn(gateway, 'getRefunds').mockImplementation(async () => refunds);
    vi.spyOn(gateway, 'createRefund').mockImplementation(
      async (_order, id, amount, vendor, ownerShare) => {
        const refund = {
          refund_id: id,
          cf_refund_id: 'cashfree-refund-' + id,
          cf_payment_id: gatewayPaymentId,
          refund_amount: amount / 100,
          refund_currency: 'INR',
          refund_status: 'SUCCESS',
          refund_splits: [{ vendor_id: vendor, amount: ownerShare / 100 }],
        };
        refunds.push(refund);
        return refund;
      },
    );

    const org = await db.organization.create({
      data: { name: 'Cashfree test', slug: randomUUID() },
    });
    organizationId = org.id;
    const property = await db.property.create({
      data: {
        organizationId,
        name: 'East House',
        type: 'PG',
        addressLine1: 'Fixture Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
      },
    });
    const resident = await db.resident.create({
      data: {
        organizationId,
        propertyId: property.id,
        firstName: 'Test Tenant',
        mobile: '9999999999',
        monthlyRent: 1000000,
        joiningDate: new Date(),
        status: 'ACTIVE',
        sendWhatsappReminder: true,
      },
    });
    residentId = resident.id;
    const bill = await db.billingRecord.create({
      data: {
        organizationId,
        propertyId: property.id,
        residentId,
        type: 'RENT',
        amount: 1000000,
        dueDate: new Date(),
      },
    });
    billId = bill.id;
    const jwt = app.get(JwtService);
    async function issue(admin: boolean) {
      const user = await db.user.create({
        data: {
          firstName: 'Fixture',
          email: randomUUID() + '@example.test',
          passwordHash: 'fixture',
        },
      });
      if (admin)
        await db.platformAdmin.create({
          data: { userId: user.id, role: 'FINANCE_ADMIN' },
        });
      else {
        await db.organizationMember.create({
          data: { organizationId, userId: user.id, role: 'OWNER' },
        });
      }
      return jwt.sign(
        {
          sub: user.id,
          email: user.email,
          orgId: admin ? null : organizationId,
          type: 'access',
        },
        { issuer: 'pginfo', expiresIn: '15m' },
      );
    }
    [owner, finance] = await Promise.all([issue(false), issue(true)]);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app?.close();
  });

  function event(type: string, data: object, valid = true) {
    const body = JSON.stringify({
      type,
      event_time: new Date().toISOString(),
      data,
    });
    const timestamp = String(Date.now());
    return request(app.getHttpServer())
      .post('/api/v1/webhooks/cashfree')
      .set('Content-Type', 'application/json')
      .set('x-webhook-timestamp', timestamp)
      .set(
        'x-webhook-signature',
        createHmac('sha256', valid ? secret : 'bad-key')
          .update(timestamp)
          .update(body)
          .digest('base64'),
      )
      .send(body);
  }

  it('enforces scoped commission, allocates once, reconciles a settlement and reverses a refund', async () => {
    const base = '/api/v1/admin/finance/cashfree';
    const rule = (token: string) =>
      request(app.getHttpServer())
        .patch(base + '/commissions/' + organizationId)
        .set('Authorization', 'Bearer ' + token)
        .send({ policy: { type: 'PERCENTAGE', value: 300 } });
    await rule(owner).expect(403);
    await rule(finance).expect(200);

    const bank = await request(app.getHttpServer())
      .post('/api/v1/payouts/onboard-owner')
      .set('Authorization', 'Bearer ' + owner)
      .send({
        ownerName: 'Test Owner',
        businessName: 'East House',
        email: 'owner@example.test',
        phone: '9999999999',
        accountNumber: '123456789012',
        ifscCode: 'HDFC0001234',
      })
      .expect(201);
    expect(bank.body).toMatchObject({
      accountNumberMasked: expect.stringMatching(/9012$/),
    });
    expect(bank.body).not.toHaveProperty('accountNumberEncrypted');
    const onboarding = '/api/v1/payouts/accounts/' + bank.body.id + '/cashfree';
    const gateway = app.get(CashfreeAdapter);
    await request(app.getHttpServer())
      .post(onboarding)
      .set('Authorization', 'Bearer ' + owner)
      .send({ pan: 'AAAAA0000A', account_type: 'INDIVIDUAL' })
      .expect(400)
      .expect(({ body }) => {
        expect(body.errors).toEqual([
          {
            field: 'business_type',
            message: 'Select a Cashfree line of business',
          },
        ]);
      });
    await request(app.getHttpServer())
      .post(onboarding)
      .set('Authorization', 'Bearer ' + owner)
      .send({
        pan: 'AAAAA0000A',
        account_type: 'INDIVIDUAL',
        business_type: rentLineOfBusiness,
        gst: '27BBBBB1111B1Z0',
      })
      .expect(400)
      .expect(({ body }) => {
        expect(body.errors).toEqual([
          {
            field: 'gst',
            message: 'The GSTIN must be registered to the PAN entered above',
          },
        ]);
      });
    expect(gateway.getVendor).not.toHaveBeenCalled();
    expect(gateway.createVendor).not.toHaveBeenCalled();

    vi.mocked(gateway.getVendor).mockRejectedValueOnce(
      new CashfreeApiError(400),
    );
    await request(app.getHttpServer())
      .post(onboarding)
      .set('Authorization', 'Bearer ' + owner)
      .send({
        pan: 'AAAAA0000A',
        account_type: 'INDIVIDUAL',
        business_type: rentLineOfBusiness,
      })
      .expect(502);
    expect(gateway.createVendor).not.toHaveBeenCalled();

    vi.mocked(gateway.getVendor).mockRejectedValueOnce(
      new CashfreeApiError(400, true),
    );
    await request(app.getHttpServer())
      .post(onboarding)
      .set('Authorization', 'Bearer ' + owner)
      .send({
        pan: 'AAAAA0000A',
        account_type: 'INDIVIDUAL',
        business_type: rentLineOfBusiness,
      })
      .expect(201)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          cashfreeVendorId: vendorId,
          cashfreeVendorStatus: 'IN_BENE_CREATION',
        }),
      );
    await request(app.getHttpServer())
      .post(onboarding + '/refresh')
      .set('Authorization', 'Bearer ' + owner)
      .expect(201)
      .expect(({ body }) =>
        expect(body).toMatchObject({ cashfreeVendorStatus: 'ACTIVE' }),
      );

    const generate = (kind: string) =>
      request(app.getHttpServer())
        .post('/api/v1/money/residents/' + residentId + '/' + kind)
        .set('Authorization', 'Bearer ' + owner)
        .expect(201);
    const link = (await generate('payment-link')).body as {
      paymentId: string;
      paymentLink: string;
    };
    expect((await generate('payment-qr')).body).toMatchObject({
      paymentId: link.paymentId,
      paymentLink: link.paymentLink,
      qrImageUrl: expect.stringContaining('data:image/png;base64,'),
    });
    expect(
      await db.cashfreeRentSplit.findUnique({
        where: { paymentId: link.paymentId },
      }),
    ).toMatchObject({
      commissionAmount: 30000,
      ownerAmount: 970000,
      status: 'PENDING',
    });
    linkRows.get(link.paymentId)!.link_status = 'PAID';
    await event(
      'PAYMENT_LINK_EVENT',
      { link_id: link.paymentId },
      false,
    ).expect(401);
    await Promise.all([
      event('PAYMENT_LINK_EVENT', { link_id: link.paymentId }).expect(200),
      event('PAYMENT_LINK_EVENT', { link_id: link.paymentId }).expect(200),
    ]);
    expect(
      await db.billingRecord.findUniqueOrThrow({ where: { id: billId } }),
    ).toMatchObject({ paidAmount: 1000000, status: 'PAID' });
    expect(
      await db.paymentAllocation.count({
        where: { paymentId: link.paymentId },
      }),
    ).toBe(1);
    expect(sendWhatsApp).toHaveBeenCalledTimes(1);

    await event('VENDOR_SETTLEMENT_SUCCESS', {
      settlement: {
        settlement_id: 70999,
        vendor_id: vendorId,
        settlement_amount: 9695,
        utr: 'fixture-bank-reference',
      },
    }).expect(200);
    await request(app.getHttpServer())
      .post(base + '/collections/' + link.paymentId + '/reconcile')
      .set('Authorization', 'Bearer ' + finance)
      .expect(201);
    expect(
      await db.cashfreeRentSplit.findUnique({
        where: { paymentId: link.paymentId },
      }),
    ).toMatchObject({ status: 'COMPLETED', settledAmount: 969500 });

    const key = randomUUID();
    const refund = () =>
      request(app.getHttpServer())
        .post(base + '/collections/' + link.paymentId + '/refunds')
        .set('Authorization', 'Bearer ' + finance)
        .send({
          idempotencyKey: key,
          amount: 100000,
          reason: 'Test partial refund',
        })
        .expect(201);
    await refund();
    await refund();
    expect(refunds).toHaveLength(1);
    expect(refunds[0]?.refund_splits).toEqual([
      { vendor_id: vendorId, amount: 970 },
    ]);
    expect(
      await db.billingRecord.findUniqueOrThrow({ where: { id: billId } }),
    ).toMatchObject({ paidAmount: 900000, status: 'PARTIALLY_PAID' });
    const report = await request(app.getHttpServer())
      .get(base + '/collections')
      .query({ organizationId })
      .set('Authorization', 'Bearer ' + finance)
      .expect(200);
    expect(report.body.summary.bankSettlements).toEqual([
      { status: 'COMPLETED', amount: 969500, count: 1 },
    ]);
  });
  it('shares a signed Cashfree order checkout and books its capture once', async () => {
    const config = app.get(ConfigService);
    config.set('CASHFREE_RENT_CHECKOUT_MODE', 'order');
    config.set(
      'CASHFREE_RENT_CHECKOUT_URL',
      'https://example.test/api/v1/rent/pay',
    );
    const gateway = app.get(CashfreeAdapter);
    const propertyId = (
      await db.resident.findUniqueOrThrow({ where: { id: residentId } })
    ).propertyId;
    const tenant = await db.resident.create({
      data: {
        organizationId,
        propertyId,
        firstName: 'Order Fixture',
        mobile: '9999999997',
        monthlyRent: 100000,
        joiningDate: new Date('2025-01-01'),
        status: 'ACTIVE',
        sendWhatsappReminder: false,
      },
    });
    const bill = await db.billingRecord.create({
      data: {
        residentId: tenant.id,
        organizationId,
        propertyId,
        type: 'RENT',
        status: 'DUE',
        amount: 100000,
        dueDate: new Date(),
      },
    });
    let paid = false;
    const paymentRef = 'order-capture-' + randomUUID();
    const order = (id: string) => ({
      order_id: id,
      order_amount: 1000,
      order_currency: 'INR',
      order_status: paid ? 'PAID' : 'ACTIVE',
      payment_session_id: 'fixture-order-session',
      order_splits: [{ vendor_id: vendorId, amount: 970 }],
    });
    const createOrder = vi
      .spyOn(gateway, 'createOrder')
      .mockImplementation(async ({ id, ownerAmount }) => {
        expect(ownerAmount).toBe(97000);
        return order(id);
      });
    vi.spyOn(gateway, 'getOrder').mockImplementation(async (id) => order(id));
    const generate = (kind: string) =>
      request(app.getHttpServer())
        .post('/api/v1/money/residents/' + tenant.id + '/' + kind)
        .set('Authorization', 'Bearer ' + owner)
        .expect(201);
    const reminder = (token: string) =>
      request(app.getHttpServer())
        .post('/api/v1/rent/reminder/checkout')
        .send({ token });
    const tokenKey = config.getOrThrow('JWT_SECRET');
    const invitation = rentReminderToken(
      organizationId,
      tenant.id,
      propertyId,
      tokenKey,
    );
    const page = await request(app.getHttpServer())
      .get('/api/v1/rent/reminder')
      .expect('Referrer-Policy', 'no-referrer')
      .expect('Cache-Control', /no-store/)
      .expect(200);
    const script = page.text.match(
      /<script nonce="[^"]+">([\s\S]*?)<\/script>/,
    )?.[1];
    expect(script).toBeDefined();
    expect(() => new Function(script!)).not.toThrow();
    expect(createOrder).not.toHaveBeenCalled();
    await reminder(
      invitation.replace(/.$/, (last) => (last === 'A' ? 'B' : 'A')),
    ).expect(404);
    await reminder(
      rentReminderToken(organizationId, tenant.id, randomUUID(), tokenKey),
    ).expect(404);
    await reminder(
      rentReminderToken(randomUUID(), tenant.id, propertyId, tokenKey),
    ).expect(404);
    const { body: opened } = await reminder(invitation).expect(200);
    const { body: link } = await generate('payment-link');
    const { body: qr } = await generate('payment-qr');
    expect(createOrder).toHaveBeenCalledOnce();
    expect(qr.paymentLink).toEqual(link.paymentLink);
    expect(opened.paymentLink).toEqual(link.paymentLink);
    expect(qr.qrImageUrl).toMatch(/^data:image\/png;base64,/);
    const token = new URLSearchParams(
      new URL(link.paymentLink).hash.slice(1),
    ).get('invite')!;
    const checkout = (value: string) =>
      request(app.getHttpServer())
        .post('/api/v1/rent/pay/checkout')
        .send({ token: value });
    await checkout(token)
      .expect(200)
      .expect(({ body }) => expect(body.session).toBe('fixture-order-session'));
    await checkout(link.paymentId + '.' + 'A'.repeat(43)).expect(404);
    await db.billingRecord.update({
      where: { id: bill.id },
      data: { paidAmount: 1 },
    });
    await checkout(token)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          status: 'BALANCE_CHANGED',
          session: null,
        }),
      );
    await db.billingRecord.update({
      where: { id: bill.id },
      data: { paidAmount: 0 },
    });
    paid = true;
    vi.mocked(gateway.getPayments).mockResolvedValueOnce([
      {
        order_id: link.paymentId,
        cf_payment_id: paymentRef,
        payment_status: 'SUCCESS',
        payment_currency: 'INR',
        payment_amount: 1000,
        payment_time: new Date().toISOString(),
      },
    ]);
    vi.mocked(gateway.getVendorOrder).mockResolvedValue({ vendors: [] });
    vi.mocked(gateway.getRefunds).mockResolvedValue([]);
    const notification = { order: { order_id: link.paymentId } };
    await event('PAYMENT_SUCCESS_WEBHOOK', notification).expect(200);
    await event('PAYMENT_SUCCESS_WEBHOOK', notification).expect(200);
    expect(
      await db.billingRecord.findUnique({ where: { id: bill.id } }),
    ).toMatchObject({ paidAmount: 100000, status: 'PAID' });
    await checkout(token)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({ status: 'PAID', session: null }),
      );
    await request(app.getHttpServer())
      .get('/api/v1/payments/' + link.paymentId + '/receipt.pdf')
      .set('Authorization', 'Bearer ' + owner)
      .expect('Content-Type', /application\/pdf/)
      .expect(200);
  });

  it('reserves and confirms one AutoPay charge for the current unpaid rent bill', async () => {
    const config = app.get(ConfigService);
    config.set('CASHFREE_AUTOPAY_ENABLED', true);
    config.set(
      'CASHFREE_AUTOPAY_CHECKOUT_URL',
      'https://example.test/rent/autopay',
    );
    const gateway = app.get(CashfreeAdapter);
    let subscriptionId = '';
    let subscriptionStatus = 'INITIALIZED';
    let cancelAvailable = false;
    let scheduleRequests = 0;
    let chargeId = '';
    let paid = false;
    const chargeRef = Date.now().toString() + '01';
    const chargeOrder = Date.now().toString() + '02';
    vi.spyOn(gateway, 'request').mockImplementation(
      async <T>(path: string, options?: { body?: object }) => {
        if (path === '/subscriptions') {
          const input = options!.body as {
            subscription_id: string;
            subscription_payment_splits: object[];
          };
          subscriptionId = input.subscription_id;
          expect(input.subscription_payment_splits).toEqual([
            { vendor_id: vendorId, percentage: 97 },
          ]);
          return {
            subscription_id: subscriptionId,
            subscription_status: 'INITIALIZED',
            subscription_session_id: 'fixture-session',
            subscription_payment_splits: input.subscription_payment_splits,
          } as T;
        }
        if (path === '/subscriptions/' + subscriptionId + '/manage') {
          expect(options?.body).toEqual({ action: 'CANCEL' });
          if (!cancelAvailable) throw new CashfreeApiError(503);
          subscriptionStatus = 'CANCELLED';
          return {
            subscription_id: subscriptionId,
            subscription_status: subscriptionStatus,
          } as T;
        }
        if (path === '/subscriptions/' + subscriptionId)
          return {
            subscription_id: subscriptionId,
            subscription_status: subscriptionStatus,
            subscription_session_id: 'fixture-session',
          } as T;
        if (path === '/subscriptions/pay') {
          scheduleRequests++;
          const input = options!.body as {
            payment_id: string;
            payment_amount: number;
          };
          expect(input.payment_amount).toBe(10000);
          chargeId = input.payment_id;
        } else if (
          path.startsWith('/subscriptions/' + subscriptionId + '/payments/')
        ) {
          if (!chargeId) throw new CashfreeApiError(404);
        } else {
          throw new Error('Unexpected Cashfree test request ' + path);
        }
        return {
          subscription_id: subscriptionId,
          payment_id: chargeId,
          payment_type: 'CHARGE',
          payment_amount: 10000,
          payment_currency: 'INR',
          payment_status: paid ? 'SUCCESS' : 'PENDING',
          cf_order_id: chargeOrder,
          cf_payment_id: chargeRef,
        } as T;
      },
    );
    vi.mocked(gateway.getVendorOrder).mockResolvedValue({ vendors: [] });
    const propertyId = (
      await db.resident.findUniqueOrThrow({
        where: { id: residentId },
        select: { propertyId: true },
      })
    ).propertyId;
    const tenant = await db.resident.create({
      data: {
        organizationId,
        propertyId,
        firstName: 'Recurring Tenant',
        email: 'recurring-fixture@example.test',
        mobile: '9999999998',
        monthlyRent: 1000000,
        joiningDate: new Date('2025-01-01'),
        status: 'ACTIVE',
      },
    });
    const cycle = new Date(
      dateKeyInTimeZone(new Date(), 'Asia/Kolkata') + 'T00:00:00Z',
    );
    cycle.setUTCDate(cycle.getUTCDate() + 2);
    const setup = await request(app.getHttpServer())
      .post('/api/v1/rent/mandates/create')
      .set('Authorization', 'Bearer ' + owner)
      .send({
        tenantId: tenant.id,
        rentAmount: 1000000,
        billingDay: Math.min(cycle.getUTCDate(), 28),
        tenureMonths: 4,
        mandateChannel: 'UPI',
        sendWhatsAppNotification: false,
      })
      .expect(201);
    const mandatePath = '/api/v1/rent/mandates/' + setup.body.mandateId;
    const manage = (action: string) =>
      request(app.getHttpServer())
        .post(mandatePath + '/' + action)
        .set('Authorization', 'Bearer ' + owner);
    const details = () =>
      request(app.getHttpServer())
        .get(mandatePath)
        .set('Authorization', 'Bearer ' + owner);
    const inviteToken = new URLSearchParams(
      new URL(setup.body.shortUrl).hash.slice(1),
    ).get('invite');
    const authorize = () =>
      request(app.getHttpServer())
        .post('/api/v1/rent/autopay/checkout')
        .send({ token: inviteToken });
    await authorize()
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          status: 'INITIALIZED',
          session: 'fixture-session',
          tenureMonths: 4,
        }),
      );
    subscriptionStatus = 'BANK_APPROVAL_PENDING';
    await manage('refresh')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({ status: 'PENDING', shortUrl: null });
        expect(body).not.toHaveProperty('cashfreeInviteHash');
      });
    await manage('resend-invite').expect(409);
    subscriptionStatus = 'ACTIVE';
    await db.tenantMandate.update({
      where: { id: setup.body.mandateId },
      data: { nextChargeDate: cycle },
    });
    const autopay = app.get(CashfreeAutopayService);
    await autopay.run();
    await autopay.run();
    expect(chargeId).toMatch(/^[0-9a-f-]{36}$/);
    expect(
      await db.payment.count({
        where: { cashfreeMandateId: setup.body.mandateId },
      }),
    ).toBe(1);
    paid = true;
    const charge = {
      subscription_id: subscriptionId,
      payment_id: chargeId,
      payment_type: 'CHARGE',
    };
    await event('SUBSCRIPTION_PAYMENT_SUCCESS', charge).expect(200);
    await event('SUBSCRIPTION_PAYMENT_SUCCESS', charge).expect(200);
    expect(
      await db.payment.findUnique({ where: { id: chargeId } }),
    ).toMatchObject({
      status: 'CONFIRMED',
      cashfreePaymentId: chargeRef,
    });
    expect(
      await db.billingRecord.findFirst({ where: { residentId: tenant.id } }),
    ).toMatchObject({
      status: 'PAID',
      paidAmount: 1000000,
    });
    expect(
      await db.paymentAllocation.count({ where: { paymentId: chargeId } }),
    ).toBe(1);
    expect(
      await db.tenantMandate.findUnique({
        where: { id: setup.body.mandateId },
      }),
    ).toMatchObject({ paidCount: 1 });
    await manage('cancel').expect(503);
    await details()
      .expect(200)
      .expect(({ body }) => {
        expect(body.cancellationRequestedAt).toBeTruthy();
        expect(body.shortUrl).toBeNull();
      });
    await authorize()
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          status: 'CANCELLATION_PENDING',
          session: null,
        }),
      );
    await db.tenantMandate.update({
      where: { id: setup.body.mandateId },
      data: { nextChargeDate: cycle },
    });
    await autopay.run();
    expect(scheduleRequests).toBe(1);
    cancelAvailable = true;
    await manage('cancel')
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          status: 'REVOKED',
          collectionMode: 'MANUAL_COLLECTION',
          nextChargeDate: null,
        }),
      );
    await manage('cancel').expect(200);
    expect(
      await db.auditLog.count({
        where: {
          entityId: setup.body.mandateId,
          action: 'rent.mandate_cancelled',
        },
      }),
    ).toBe(1);
  });
});
