import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { WorkerModule } from './workers/worker.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    bufferLogs: true,
  });

  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();

  const logger = app.get(Logger);

  process.on('unhandledRejection', (reason) => {
    logger.error(
      { err: reason },
      'Unhandled rejection in PgInfo Background Worker',
    );
  });

  process.on('uncaughtException', (error) => {
    logger.error(
      { err: error },
      'Uncaught exception in PgInfo Background Worker; shutting down',
    );
    void app.close().finally(() => process.exit(1));
  });

  process.send?.('ready');
  logger.log(
    '⚙️ PgInfo Background Worker running (listening for BullMQ jobs)...',
  );
}

bootstrap().catch((error: unknown) => {
  console.error('❌ Fatal error during PgInfo Worker startup:', error);
  process.exit(1);
});
