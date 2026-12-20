import { afterEach, expect, it, vi } from 'vitest';
import { ImageProcessingController } from '../../src/modules/admin/api/image-processing.controller.js';
import type { PlatformAdminContext } from '../../src/modules/admin/domain/admin-permissions.js';
const actor = { userId: 'operator' } as PlatformAdminContext;
const controller = new ImageProcessingController();
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it('disables the local bridge outside development', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('LOCAL_IMAGE_PROCESSING', 'true');
  vi.stubEnv('IMAGE_WORKER_TOKEN', 'a'.repeat(32));
  await expect(controller.list(actor)).rejects.toMatchObject({ status: 404 });
});
it('only requests a fixed loopback endpoint and uses authenticated identity', async () => {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('LOCAL_IMAGE_PROCESSING', 'true');
  vi.stubEnv('IMAGE_WORKER_TOKEN', 'a'.repeat(32));
  const send = vi.fn().mockResolvedValue(Response.json({ ok: true }));
  vi.stubGlobal('fetch', send);
  await expect(controller.preview('../other', actor)).rejects.toMatchObject({
    status: 404,
  });
  expect(send).not.toHaveBeenCalled();
  await controller.command({ action: 'pause' }, actor);
  expect(send).toHaveBeenCalledWith(
    'http://127.0.0.1:8791/jobs',
    expect.objectContaining({
      method: 'POST',
      redirect: 'error',
      headers: expect.objectContaining({ 'X-Actor': 'operator' }),
    }),
  );

  send.mockResolvedValueOnce(
    Response.json(
      { detail: 'Insufficient disk space (3.8 GiB free, need 5.9 GiB)' },
      { status: 409 },
    ),
  );
  await expect(controller.command({ action: 'pause' }, actor)).rejects.toMatchObject({
    status: 400,
    message: 'Insufficient disk space (3.8 GiB free, need 5.9 GiB)',
  });
});

import { cloudinaryThumbnailUrl } from '../../src/modules/listings/domain/listings.constants.js';
it('selects immutable post-crop thumbnails only for processed namespaces', () => {
  const root = 'https://res.cloudinary.com/px6inzzq/image/upload/';
  for (const ns of ['pginfo/pilot-v1/', 'pginfo/pune-v1/']) {
    const id = ns + 'a'.repeat(24) + '/' + 'b'.repeat(20);
    const full = root + 'v12345/' + id + '/after.png';
    for (const [w, h] of [
      [160, 160],
      [480, 320],
      [640, 440],
      [960, 640],
    ]) {
      expect(cloudinaryThumbnailUrl(full, w, h)).toBe(
        root + 'v1/' + id + '/' + w + '.png',
      );
    }
    expect(cloudinaryThumbnailUrl(full, 360, 200)).toContain(
      '/w_360,h_200,c_fill,q_auto,f_auto/',
    );
  }
  expect(
    cloudinaryThumbnailUrl(root + 'v12345/legacy.png', 640, 440),
  ).toContain('/w_640,h_440,c_fill,q_auto,f_auto/');
});
