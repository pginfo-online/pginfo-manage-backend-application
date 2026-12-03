import type { ConfigService } from '@nestjs/config';
import type { RedisOptions } from 'ioredis';
import type { EnvConfig } from './env.schema.js';
export declare function buildRedisConnectionOptions(config: ConfigService<EnvConfig, true>): RedisOptions;
