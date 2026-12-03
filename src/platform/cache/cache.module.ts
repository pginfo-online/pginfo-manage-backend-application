import {
  Global,
  Module,
  Logger,
  type OnApplicationShutdown,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import {
  buildRedisConnectionOptions,
  type EnvConfig,
} from '../../config/index.js';

export const REDIS_CLIENT = 'REDIS_CLIENT';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: (config: ConfigService<EnvConfig, true>) => {
        const logger = new Logger('RedisModule');
        const redisOptions = buildRedisConnectionOptions(config);

        const client = new Redis({
          ...redisOptions,
          retryStrategy: (times: number) => {
            if (times > 10) {
              logger.error('Redis connection failed after 10 retries');
              return null; // Stop retrying
            }
            return Math.min(times * 200, 5000);
          },
          lazyConnect: true,
        });

        client.on('connect', () => logger.log('Redis connected'));
        client.on('error', (err: Error) =>
          logger.error(`Redis error: ${err.message}`),
        );
        client.on('close', () => logger.warn('Redis connection closed'));

        return client;
      },
      inject: [ConfigService],
    },
  ],
  exports: [REDIS_CLIENT],
})
export class CacheModule implements OnApplicationShutdown {
  private readonly logger = new Logger(CacheModule.name);

  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {}

  async onApplicationShutdown(): Promise<void> {
    try {
      if (
        this.client &&
        (this.client.status === 'ready' || this.client.status === 'connecting')
      ) {
        this.logger.log('Disconnecting Redis client gracefully...');
        await this.client.quit();
      }
    } catch {
      this.client?.disconnect();
    }
  }
}
