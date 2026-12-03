import { HealthCheckService, HealthIndicatorService, PrismaHealthIndicator, type HealthCheckResult } from '@nestjs/terminus';
import type { Redis } from 'ioredis';
import { PrismaService } from '../database/index.js';
export declare class HealthController {
    private readonly health;
    private readonly healthIndicatorService;
    private readonly prismaHealth;
    private readonly prisma;
    private readonly redis?;
    constructor(health: HealthCheckService, healthIndicatorService: HealthIndicatorService, prismaHealth: PrismaHealthIndicator, prisma: PrismaService, redis?: Redis | undefined);
    root(): {
        status: string;
        uptime: number;
        timestamp: string;
    };
    liveness(): {
        status: string;
    };
    readiness(): Promise<HealthCheckResult>;
}
