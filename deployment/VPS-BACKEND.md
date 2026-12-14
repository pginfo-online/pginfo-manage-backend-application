Step 14: Updating & Redeploying Safely in the Future
A. Before deploying from your local computer (when you have code changes)

Make sure your latest changes (including dist/ if tracked, or source + migrations) are committed and pushed to main:

bash
git status
git add .
git commit -m "feat: <describe change>"
git push origin main
B. Safe VPS Redeployment Procedure

Run these commands on your VPS inside /var/www/pginfo_backend:

bash
cd /var/www/pginfo_backend
# 1. Back up .env and record the current working commit (for fast rollback)
cp .env ".env.backup.$(date +%Y%m%d-%H%M%S)"
PREV_COMMIT=$(git rev-parse HEAD)
echo "Previous commit: $PREV_COMMIT"
# 2. Pull the latest code from GitHub
git pull origin main
# 3. Install dependencies & regenerate Prisma client + build
pnpm install --frozen-lockfile --prod=false
pnpm prisma:generate
pnpm build
# 4. Audit pending database migrations (read-only check first)
node deploy/audit-database.mjs .env
# 5. Apply pending Prisma migrations (production-safe command)
pnpm prisma:migrate:deploy
# 6. Restart ONLY PgInfo API and Worker (NEVER run `pm2 restart all` on this shared VPS)
pm2 restart pginfo-manage-api pginfo-manage-worker
C. Post-Deploy Verification (Run Every Time)
bash
# 1. Confirm both processes are online with no crash loop
pm2 list
# 2. Verify HTTPS API + Database + Redis DB 1 readiness
curl -fsS --retry 5 --retry-delay 3 https://api.payindia.studio/health/ready
# 3. Verify worker startup & queue delivery end-to-end
cd /var/www/pginfo_backend
set -a && source .env && set +a
node deploy/service-health.mjs api
node deploy/service-health.mjs worker
node deploy/verify-runtime.mjs
# 4. Check recent worker & API logs for errors
pm2 logs pginfo-manage-worker --lines 20 --nostream
pm2 logs pginfo-manage-api --lines 20 --nostream
# 5. Persist PM2 state if process details changed
pm2 save
D. Updating .env Only (No Code Changes)
bash
cd /var/www/pginfo_backend
cp .env ".env.backup.$(date +%Y%m%d-%H%M%S)"
nano .env
# Restart both API and Worker so both pick up the new environment variables
pm2 restart pginfo-manage-api pginfo-manage-worker
curl -fsS https://api.payindia.studio/health/ready
E. Fast Rollback (If a Deployment Fails)

If no breaking migration was applied, roll back to $PREV_COMMIT immediately:

bash
cd /var/www/pginfo_backend
git checkout "$PREV_COMMIT"
pnpm install --frozen-lockfile --prod=false
pnpm prisma:generate
pnpm build
pm2 restart pginfo-manage-api pginfo-manage-worker
curl -fsS https://api.payindia.studio/health/ready

(If a .env edit broke startup, restore the backup with cp .env.backup.<timestamp> .env && chmod 600 .env && pm2 restart pginfo-manage-api pginfo-manage-worker.)

Step 15: Worker Deployment Notes (pginfo-manage-worker)
1. What pginfo-manage-worker Runs

Your worker boots worker.ts (dist/worker.js) using worker.module.ts and processes two BullMQ queues on Redis DB 1 (REDIS_URL=redis://127.0.0.1:6379/1):

billing-queue (billing.processor.ts)
Scheduled jobs registered on startup:
schedule-cashfree-charges — every 60 minutes
reconcile-cashfree — every 5 minutes
schedule-property-rent — daily at 00:15 (Asia/Kolkata)
On-demand jobs:
generate-monthly-dues
reconcile-monthly-autopay
communications-queue (communications.processor.ts)
Scheduled job registered on startup:
send-tenancy-templates — daily at 10:00 (Asia/Kolkata)
On-demand jobs:
send-announcement
send-rent-reminders
deployment-smoke-test (no-op job used by deploy/verify-runtime.mjs)
2. Critical Production Rules for the Worker
Keep instances: 1 (configured in ecosystem.config.cjs):
Prevents duplicate startup contention when registering repeatable BullMQ schedulers (upsertJobScheduler).
Keep IS_WORKER: 'true' & kill_timeout: 20000:
prisma.service.ts detects IS_WORKER=true and caps the worker's PostgreSQL connection pool to connection_limit=2 (leaving pool capacity for the API and protecting Supabase Supavisor limits).
kill_timeout: 20000 gives BullMQ time to finish active jobs and close DB/Redis connections cleanly on pm2 restart / pm2 stop.
Never wipe Redis globally:
Your other VPS apps share the same Redis server on other DB indexes (such as DB 0).
Never run redis-cli FLUSHALL. Always pass -n 1 when inspecting PgInfo's Redis keys:
bash
redis-cli -n 1 KEYS "bull:*"
redis-cli -n 1 DBSIZE
3. Worker Monitoring & Troubleshooting Commands
bash
# Live worker logs
pm2 logs pginfo-manage-worker --lines 50
# Direct log files
tail -n 100 /var/www/pginfo_backend/logs/worker-out.log
tail -n 100 /var/www/pginfo_backend/logs/worker-err.log
# Check that worker is actively connected to both queues in Redis DB 1
cd /var/www/pginfo_backend
set -a && source .env && set +a
node deploy/service-health.mjs worker
# Run an end-to-end no-op job through both queues
node deploy/verify-runtime.mjs
# Restart ONLY the worker if needed (without restarting the API)
pm2 restart pginfo-manage-worker