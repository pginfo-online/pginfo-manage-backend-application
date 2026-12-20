import {
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  existsSync,
  readdirSync,
} from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { parseEnv } from 'node:util';
import { MongoClient } from 'mongodb';
import { v2 as cloud } from 'cloudinary';
import { runPublication } from './image-publication-engine.mjs';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const requireValid = (v, message) => {
  if (!v) throw new Error(message);
};
const studioDir = process.env.IMAGE_STUDIO_DIR || 'stage4';
if (!/^[a-z0-9_-]+$/i.test(studioDir)) {
  throw new Error('Invalid IMAGE_STUDIO_DIR');
}
const root = fileURLToPath(
  new URL('../../image-processing/' + studioDir + '/', import.meta.url),
);
const keyPath = homedir() + '/.pginfo-image-pilot-1216.key';
const mumbai = studioDir === 'mumbai';
function providers(primary = false) {
  const env = parseEnv(
    readFileSync(new URL('../.env', import.meta.url), 'utf8'),
  );
  const config =
    mumbai && !primary
      ? parseEnv(
          readFileSync(
            homedir() + '/Library/Application Support/PGInfo Images/mumbai.env',
            'utf8',
          ),
        )
      : env;
  const opts = {
    cloud_name: config.CLOUDINARY_CLOUD_NAME,
    api_key: config.CLOUDINARY_API_KEY,
    api_secret: config.CLOUDINARY_API_SECRET,
    secure: true,
    timeout: 60000,
  };
  requireValid(
    opts.cloud_name === (mumbai && !primary ? 'fkpvvzve' : 'px6inzzq') &&
      opts.api_key &&
      opts.api_secret &&
      env.MONGODB_URI,
    'Check provider configuration',
  );
  const live = new MongoClient(env.MONGODB_URI, {
    maxPoolSize: 2,
    serverSelectionTimeoutMS: 10000,
  });
  requireValid(live.db().databaseName === 'pgOnline', 'Unexpected database');
  const local = new MongoClient(
    'mongodb://127.0.0.1:27191/pginfo_restore?replicaSet=testset',
    { serverSelectionTimeoutMS: 4000 },
  );
  return {
    live,
    local,
    upload: async (file, args) => {
      const result = await cloud.uploader.upload(file, { ...args, ...opts });
      if (!mumbai) return result;
      requireValid(
        result.secure_url.startsWith(
          'https://res.cloudinary.com/' + opts.cloud_name + '/image/upload/',
        ),
        'Unexpected upload destination.',
      );
      return {
        ...result,
        secure_url: result.secure_url.replace('/upload/', '/upload/f_png/'),
      };
    },
  };
}

export function createPublisher({
  root,
  keyPath,
  providers,
  namespace = studioDir === 'pune' ? 'pginfo/pune-v1/' : 'pginfo/pilot-v1/',
  allowSharedSource = studioDir !== 'stage4',
  allowAllCategories = studioDir !== 'stage4',
  maxBatchSize = 100,
}) {
  let running = null;
  const base = root + 'publications/';
  function entries() {
    const dirs = ['pilot', 'batch10'].map((name) => root + name + '/');
    if (existsSync(base))
      for (const name of readdirSync(base))
        if (/^[a-z0-9_-]{3,64}$/i.test(name)) dirs.push(base + name + '/');
    return dirs
      .flatMap((dir) => {
        const receipt = existsSync(dir + 'receipt.json')
          ? read(dir + 'receipt.json')
          : null;
        const job = existsSync(dir + 'job.json')
          ? read(dir + 'job.json')
          : null;
        if (!receipt && !job) return [];
        const operation = job?.operation ?? receipt.operation;
        const items =
          job?.items ??
          receipt.items.map((x) => ({
            index: x.index,
            property: x.property,
            slot: x.slot ?? 2,
            revision: 'seed-' + x.index,
          }));
        const busy = running === operation;
        const done =
          receipt?.state ===
          (job?.action === 'rollback' ? 'rolled-back' : 'committed');
        const state = busy
          ? 'running'
          : job?.released
            ? 'released'
            : !job || done
              ? receipt.state
              : 'failed';
        return [
          {
            dir,
            operation,
            items,
            state,
            action: job?.action ?? 'publish',
            updated: job?.updated ?? receipt.verifiedAt,
            actor: job?.actor,
            releasable:
              state === 'failed' &&
              job.action === 'publish' &&
              !job.commitStarted,
            commitStarted: job?.commitStarted,
            backup: existsSync(dir + 'backup.enc'),
            message: busy
              ? job.message
              : state === 'failed'
                ? job.error || 'Interrupted. Retry to reconcile the database.'
                : '',
            receipt,
          },
        ];
      })
      .sort((a, b) => b.updated.localeCompare(a.updated));
  }
  function history() {
    return {
      running,
      batches: entries().map(({ dir, receipt, ...data }) => data),
    };
  }
  async function submit(body, actor, jobs) {
    requireValid(!running, 'Wait for the current operation to finish.');
    requireValid(
      existsSync(keyPath) && readFileSync(keyPath).length === 32,
      'Restore the backup key first.',
    );
    const batches = entries();
    let batch,
      action = body?.action;
    if (action === 'publish') {
      const picks = body.items;
      requireValid(
        Array.isArray(picks) &&
          picks.length > 0 &&
          picks.length <= maxBatchSize,
        `Choose one to ${maxBatchSize} approved photos.`,
      );
      const { items } = await jobs();
      const selected = picks.map((p) => {
        const job = items.find((j) => j.id === p?.id);
        requireValid(
          job &&
            job.status === 'approved' &&
            job.revision === p.revision &&
            job.approval?.files,
          'Select approved, unchanged previews.',
        );
        requireValid(
          !batches.some(
            (b) =>
              !['rolled-back', 'released'].includes(b.state) &&
              b.items.some(
                (x) =>
                  x.property === job.property &&
                  (x.slot ?? 2) === (job.slot ?? 2) &&
                  (!job.sourceVersion ||
                    b.state !== 'committed' ||
                    x.index === job.index),
              ),
          ),
          'Already published or reserved. Check batch history.',
        );
        return {
          property: job.property,
          slot: job.slot ?? 2,
          index: job.index,
          revision: job.revision,
        };
      });
      requireValid(
        new Set(selected.map((j) => `${j.property}:${j.slot}`)).size ===
          selected.length,
        'Choose distinct property photo slots.',
      );
      const id = randomUUID();
      batch = {
        dir: base + id + '/',
        operation: 'photos-' + id,
        items: selected,
      };
    } else {
      batch = batches.find((b) => b.operation === body?.operation);
      requireValid(
        batch &&
          ((action === 'release' && batch.releasable) ||
            (action === 'rollback' &&
              batch.state === 'committed' &&
              batch.backup) ||
            (action === 'retry' && batch.state === 'failed')),
        'Refresh batch history first.',
      );
      if (action === 'retry') action = batch.action;
    }
    requireValid(!running, 'Another batch just started.');
    const { dir, operation, items } = batch;
    const job = {
      operation,
      primary: existsSync(dir + 'job.json')
        ? read(dir + 'job.json').primary === true
        : mumbai && parseInt(operation.slice(-1), 16) % 2 === 0,
      items,
      action,
      actor,
      commitStarted: batch.commitStarted ?? false,
      started: new Date().toISOString(),
    };
    function progress(message, error) {
      if (message === 'Updating MongoDB') job.commitStarted = true;
      Object.assign(job, { message, error, updated: new Date().toISOString() });
      writeFileSync(dir + 'job.tmp', JSON.stringify(job), { mode: 0o600 });
      renameSync(dir + 'job.tmp', dir + 'job.json');
    }
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    if (action === 'release') {
      job.released = true;
      progress('Released before database update');
      return { operation };
    }
    progress('Preparing ' + action);
    running = operation;
    async function execute() {
      let services;
      try {
        services = providers(job.primary);
        await runPublication({
          ...services,
          root,
          keyPath,
          dir,
          operation,
          action,
          actor,
          jobs,
          progress,
          namespace,
          allowSharedSource,
          allowAllCategories,
          ids: items.map((i) => i.index),
          properties: items.map((i) => i.property),
          slots: items.map((i) => i.slot ?? 2),
          revisions: items.map((i) => i.revision),
        });
        progress('Verified');
      } catch (e) {
        const reason =
          e.code === 'ERR_ASSERTION'
            ? 'A photo, approval or listing failed verification. Check for shared images or pending edits.'
            : e.name === 'MongoServerSelectionError'
              ? 'Database unavailable. Check the connection.'
              : e instanceof Error && /^Photo \d+/.test(e.message)
                ? e.message
                : 'Check provider access, network and backup files.';
        progress(
          job.message,
          job.message +
            '. ' +
            reason +
            ' Retry to reconcile before taking further action.',
        );
      } finally {
        try {
          if (services)
            await Promise.allSettled([
              services.live.close(),
              services.local.close(),
            ]);
        } finally {
          running = null;
        }
      }
    }
    void execute().catch(() => {
      running = null;
    });
    return { operation };
  }
  return { history, submit };
}
export const publisher = createPublisher({
  root,
  keyPath,
  providers,
  ...(mumbai
    ? {
        namespace: 'pginfo/mumbai-clean-v1/',
        allowSharedSource: false,
        allowAllCategories: false,
        maxBatchSize: 25,
      }
    : {}),
});
