/**
 * PM2 Ecosystem Configuration for PgInfo Manage Backend
 *
 * Applications:
 *  1. pginfo-manage-api: Main NestJS REST API server
 *  2. pginfo-manage-worker: Background BullMQ worker for billing and communications
 *
 * Designed to run isolated on a shared VPS alongside other applications.
 * Uses `cwd: __dirname` so `.env` and `templates/` resolve regardless of where pm2 is invoked.
 */

module.exports = {
  apps: [
    {
      name: 'pginfo-manage-api',
      cwd: __dirname,
      script: './dist/main.js',
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      autorestart: true,
      wait_ready: true,
      listen_timeout: 10000,
      kill_timeout: 10000,
      restart_delay: 2000,
      max_restarts: 10,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
      },
      error_file: './logs/api-err.log',
      out_file: './logs/api-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      time: true,
    },
    {
      name: 'pginfo-manage-worker',
      cwd: __dirname,
      script: './dist/worker.js',
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      autorestart: true,
      wait_ready: true,
      listen_timeout: 15000,
      kill_timeout: 20000,
      restart_delay: 5000,
      max_restarts: 10,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        IS_WORKER: 'true',
      },
      error_file: './logs/worker-err.log',
      out_file: './logs/worker-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      time: true,
    },
  ],
};
