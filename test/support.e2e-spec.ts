import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { PlatformRole } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { GlobalExceptionFilter } from '../src/common/errors/index.js';
import { PrismaService } from '../src/platform/database/index.js';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../src/platform/storage/index.js';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==',
  'base64',
);
const mp4Header = Buffer.from([
  0,
  0,
  0,
  20,
  ...Buffer.from('ftypisom'),
  0,
  0,
  0,
  0,
  ...Buffer.from('isom'),
]);
const mobile = '/api/v1/support';
const admin = '/api/v1/admin/support';

describe('Integrated support module', () => {
  let app: INestApplication<App>;
  let db: PrismaService;
  const users: string[] = [];
  const resourceIds: string[] = [];
  let requester: Awaited<ReturnType<typeof user>>;
  let other: Awaited<ReturnType<typeof user>>;
  let reader: Awaited<ReturnType<typeof user>>;
  let agent: Awaited<ReturnType<typeof user>>;
  const fixture = randomUUID();
  const storage = {
    upload: vi
      .fn<StorageService['upload']>()
      .mockImplementation(async (data, options) => ({
        publicId: `${options.folder}/${options.filename}`,
        url: `https://res.cloudinary.com/test/${options.filename}.mp4`,
        bytes: data.length,
        format: options.isPublic === false ? 'png' : 'mp4',
      })),
    getSignedUrl: vi
      .fn<StorageService['getSignedUrl']>()
      .mockResolvedValue('https://res.cloudinary.com/private/signed'),
    delete: vi.fn<StorageService['delete']>().mockResolvedValue(),
  };

  async function user(role?: PlatformRole) {
    const record = await db.user.create({
      data: {
        firstName: 'Support fixture',
        email: `${randomUUID()}@example.test`,
      },
    });
    users.push(record.id);
    if (role)
      await db.platformAdmin.create({ data: { userId: record.id, role } });
    const token = app
      .get(JwtService)
      .sign({ sub: record.id, type: 'access', orgId: null });
    return { id: record.id, authorization: `Bearer ${token}` };
  }

  beforeAll(async () => {
    const host = new URL(process.env['DATABASE_URL']!).hostname;
    if (!['localhost', '127.0.0.1', '[::1]', 'postgres'].includes(host)) {
      throw new Error('Use a disposable database for Support end-to-end tests');
    }
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(STORAGE_SERVICE)
      .useValue(storage)
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();
    db = app.get(PrismaService);
    [requester, other, reader, agent] = await Promise.all([
      user(),
      user(),
      user('ANALYST'),
      user('SUPPORT_ADMIN'),
    ]);
  });

  afterAll(async () => {
    if (!app) return;
    try {
      if (!db) return;
      await db.$transaction([
        db.auditLog.deleteMany({
          where: { userId: { in: users }, action: { startsWith: 'support.' } },
        }),
        db.supportResource.deleteMany({ where: { id: { in: resourceIds } } }),
        db.supportTicket.deleteMany({ where: { requesterId: { in: users } } }),
        db.supportDemo.deleteMany({ where: { requesterId: { in: users } } }),
        db.user.deleteMany({ where: { id: { in: users } } }),
      ]);
    } finally {
      await app.close();
    }
  });

  it('offers public FAQs and requires authentication and platform permissions for private routes', async () => {
    const api = request(app.getHttpServer());
    const faqs = await api
      .get(`${mobile}/resources`)
      .query({ kind: 'FAQ' })
      .expect(200);
    expect(
      faqs.body.data.some(
        (row: { title: string }) => row.title === 'How do I report an issue?',
      ),
    ).toBe(true);
    await api.get(`${mobile}/tickets`).expect(401);
    await api.post(`${mobile}/demos`).expect(401);
    await api
      .get(`${admin}/dashboard`)
      .set('Authorization', requester.authorization)
      .expect(403);
    await api
      .get(`${admin}/dashboard`)
      .set('Authorization', reader.authorization)
      .expect(200);
    await api
      .post(`${admin}/resources`)
      .set('Authorization', reader.authorization)
      .send({})
      .expect(403);
  });

  it('validates, deduplicates, scopes, assigns and resolves tickets with private attachments and notifications', async () => {
    const api = request(app.getHttpServer());
    const authorization = requester.authorization;
    const payload = {
      requestKey: randomUUID(),
      urgent: true,
      description: `Unable to save a room ${fixture}`,
    };
    await api
      .post(`${mobile}/tickets`)
      .set('Authorization', authorization)
      .send({ ...payload, description: 'short' })
      .expect(400);
    await api
      .post(`${mobile}/tickets`)
      .set('Authorization', authorization)
      .field(payload)
      .attach('images', Buffer.from('not an image'), {
        filename: 'broken.png',
        contentType: 'image/png',
      })
      .expect(400);
    const create = () =>
      api
        .post(`${mobile}/tickets`)
        .set('Authorization', authorization)
        .field(payload)
        .attach('images', png, {
          filename: 'screen.png',
          contentType: 'image/png',
        })
        .expect(201);
    const [first, second] = await Promise.all([create(), create()]);
    expect(second.body.id).toBe(first.body.id);
    expect(first.body).toMatchObject({ priority: 'URGENT', status: 'OPEN' });
    expect(first.body).not.toHaveProperty('requestHash');
    const { id, number } = first.body;
    await api
      .post(`${mobile}/tickets`)
      .set('Authorization', authorization)
      .send(payload)
      .expect(409);
    expect(await db.supportAttachment.count({ where: { ticketId: id } })).toBe(
      1,
    );
    expect(storage.upload).toHaveBeenCalledWith(
      png,
      expect.objectContaining({ isPublic: false }),
    );

    const detail = await api
      .get(`${mobile}/tickets/${id}`)
      .set('Authorization', authorization)
      .expect(200);
    const attachment = detail.body.attachments[0];
    expect(attachment.filename).toBe('screen.png');
    expect(attachment).not.toHaveProperty('storageId');
    await api
      .get(`${mobile}/tickets/${id}`)
      .set('Authorization', other.authorization)
      .expect(404);
    await api
      .get(`${mobile}/tickets/${id}/attachments/${attachment.id}`)
      .set('Authorization', other.authorization)
      .expect(404);
    const signed = await api
      .get(`${admin}/tickets/${id}/attachments/${attachment.id}`)
      .set('Authorization', agent.authorization)
      .expect(200);
    expect(signed.body.url).toContain('/private/signed');
    expect(signed.headers['cache-control']).toBe('private, no-store');
    expect(storage.getSignedUrl).toHaveBeenCalledWith(
      expect.any(String),
      300,
      'png',
    );

    const search = await api
      .get(`${mobile}/tickets`)
      .set('Authorization', authorization)
      .query({ search: `PG-${number}`, group: 'ACTIVE', priority: 'URGENT' })
      .expect(200);
    expect(search.body.data.map((row: { id: string }) => row.id)).toEqual([id]);
    const literalSearch = await api
      .get(`${mobile}/tickets`)
      .set('Authorization', authorization)
      .query({ search: '%' })
      .expect(200);
    expect(literalSearch.body.data).toEqual([]);
    const update = (body: object, token = agent.authorization) =>
      api
        .patch(`${admin}/tickets/${id}`)
        .set('Authorization', token)
        .send(body);
    await update(
      { version: 1, status: 'IN_PROGRESS' },
      reader.authorization,
    ).expect(403);
    await update({ version: 1, status: 'RESOLVED' }).expect(400);
    await update({ version: 1, assigneeId: other.id }).expect(400);
    const updates = await Promise.all([
      update({
        version: 1,
        status: 'IN_PROGRESS',
        assigneeId: agent.id,
        message: 'We are checking the room settings.',
      }),
      update({
        version: 1,
        status: 'IN_PROGRESS',
        assigneeId: agent.id,
        message: 'We are checking the room settings.',
      }),
    ]);
    expect(updates.map((response) => response.status).sort()).toEqual([
      200, 409,
    ]);
    await update({
      version: 2,
      status: 'RESOLVED',
      resolution: 'The room can now be saved.',
    }).expect(200);

    const resolved = await api
      .get(`${mobile}/tickets`)
      .set('Authorization', authorization)
      .query({ group: 'RESOLVED' })
      .expect(200);
    expect(resolved.body.data[0]).toMatchObject({
      id,
      resolution: 'The room can now be saved.',
    });
    const history = await api
      .get(`${admin}/tickets/${id}/history`)
      .set('Authorization', agent.authorization)
      .expect(200);
    expect(
      history.body.data.map((event: { status: string }) => event.status),
    ).toEqual(['RESOLVED', 'IN_PROGRESS', 'OPEN']);
    const activity = await api
      .get(`${admin}/activity`)
      .set('Authorization', agent.authorization)
      .expect(200);
    expect(activity.body.data).toContainEqual(
      expect.objectContaining({
        action: 'support.ticket.updated',
        entityId: id,
      }),
    );

    const updatesFeed = await api
      .get(`${mobile}/notifications`)
      .set('Authorization', authorization)
      .expect(200);
    expect(updatesFeed.body.data).toContainEqual(
      expect.objectContaining({
        message: 'We are checking the room settings.',
      }),
    );
    const latest = updatesFeed.body.data.find(
      (entry: { message: string }) =>
        entry.message === 'The room can now be saved.',
    );
    expect(latest).toMatchObject({ ticketId: id, readAt: null });
    await api
      .patch(`${mobile}/notifications/${latest.id}/read`)
      .set('Authorization', other.authorization)
      .expect(404);
    await api
      .patch(`${mobile}/notifications/${latest.id}/read`)
      .set('Authorization', authorization)
      .expect(200);
    await api
      .patch(`${mobile}/notifications/${latest.id}/read`)
      .set('Authorization', authorization)
      .expect(200);
    expect(
      (
        await db.supportNotification.findUniqueOrThrow({
          where: { id: latest.id },
        })
      ).readAt,
    ).toBeInstanceOf(Date);
  });

  it('books a demo in the future, replays requests and delivers instructions through the inbox', async () => {
    const api = request(app.getHttpServer());
    const scheduledAt = new Date(Date.now() + 86_400_000).toISOString();
    const payload = {
      requestKey: randomUUID(),
      fullName: 'Demo Guest',
      contact: '+91 95453 51234',
      capacity: 12,
      scheduledAt,
    };
    const book = (body: object) =>
      api
        .post(`${mobile}/demos`)
        .set('Authorization', requester.authorization)
        .send(body);
    await book({ ...payload, scheduledAt: '2020-01-01T10:00:00+05:30' }).expect(
      400,
    );
    const { body: demo } = await book(payload).expect(201);
    await book(payload)
      .expect(201)
      .expect((response) => expect(response.body.id).toBe(demo.id));
    expect(demo).toMatchObject({
      scheduledAt,
      contact: '+919545351234',
      status: 'REQUESTED',
    });
    const bookings = await api
      .get(`${admin}/demos`)
      .set('Authorization', agent.authorization)
      .query({ search: 'Demo Guest', status: 'REQUESTED' })
      .expect(200);
    expect(bookings.body.data).toContainEqual(
      expect.objectContaining({ id: demo.id }),
    );
    const update = (body: object) =>
      api
        .patch(`${admin}/demos/${demo.id}`)
        .set('Authorization', agent.authorization)
        .send(body);
    await update({ version: 1, status: 'COMPLETED' }).expect(409);
    await update({
      version: 1,
      status: 'CONFIRMED',
      message: 'We’ll call the number you provided.',
    }).expect(200);
    const notes = await api
      .get(`${mobile}/notifications`)
      .set('Authorization', requester.authorization)
      .expect(200);
    expect(notes.body.data).toContainEqual(
      expect.objectContaining({
        title: 'Demo confirmed',
        message: expect.stringContaining('We’ll call the number you provided.'),
      }),
    );
  });

  it('validates, publishes, updates and removes tutorial links and MP4 uploads', async () => {
    const api = request(app.getHttpServer());
    const adminAuth = agent.authorization;
    const create = (body: object) =>
      api.post(`${admin}/resources`).set('Authorization', adminAuth).send(body);
    const title = `Tutorial ${fixture}`;
    const url = 'https://youtu.be/RjUlmco7v2M';
    await create({
      kind: 'TUTORIAL',
      title,
      videoUrl: 'javascript:alert(1)',
    }).expect(400);
    const { body: link } = await create({
      kind: 'TUTORIAL',
      title,
      videoUrl: url,
    }).expect(201);
    resourceIds.push(link.id);
    const publicVideos = () =>
      api
        .get(`${mobile}/resources`)
        .query({ kind: 'TUTORIAL', search: fixture });
    expect((await publicVideos().expect(200)).body.data).toEqual([]);
    await api
      .patch(`${admin}/resources/${link.id}`)
      .set('Authorization', adminAuth)
      .send({ version: link.version, title, published: true })
      .expect(200);
    expect((await publicVideos().expect(200)).body.data).toContainEqual(
      expect.objectContaining({
        videoUrl: url,
        thumbnailUrl: 'https://i.ytimg.com/vi/RjUlmco7v2M/hqdefault.jpg',
      }),
    );

    const { body: uploaded } = await api
      .post(`${admin}/resources`)
      .set('Authorization', adminAuth)
      .field({ kind: 'TUTORIAL', title: `MP4 ${fixture}`, published: 'true' })
      .attach('video', mp4Header, {
        filename: 'clip.mp4',
        contentType: 'video/mp4',
      })
      .expect(201);
    resourceIds.push(uploaded.id);
    expect((await publicVideos().expect(200)).body.data).toContainEqual(
      expect.objectContaining({
        id: uploaded.id,
        videoUrl: expect.stringMatching(/\.mp4$/),
      }),
    );
    await api
      .delete(`${admin}/resources/${uploaded.id}`)
      .set('Authorization', adminAuth)
      .query({ version: uploaded.version })
      .expect(200);
    expect(storage.delete).toHaveBeenCalledWith(
      expect.stringContaining('/tutorials/'),
      false,
    );
  });
});
