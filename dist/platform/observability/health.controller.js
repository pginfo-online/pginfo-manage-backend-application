var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { Controller, Get, Inject, Optional } from '@nestjs/common';
import { HealthCheck, HealthCheckService, HealthIndicatorService, PrismaHealthIndicator, } from '@nestjs/terminus';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PrismaService } from '../database/index.js';
import { REDIS_CLIENT } from '../cache/index.js';
let HealthController = class HealthController {
    health;
    healthIndicatorService;
    prismaHealth;
    prisma;
    redis;
    constructor(health, healthIndicatorService, prismaHealth, prisma, redis) {
        this.health = health;
        this.healthIndicatorService = healthIndicatorService;
        this.prismaHealth = prismaHealth;
        this.prisma = prisma;
        this.redis = redis;
    }
    root() {
        return {
            status: 'ok',
            uptime: process.uptime(),
            timestamp: new Date().toISOString(),
        };
    }
    liveness() {
        return { status: 'ok' };
    }
    readiness() {
        return this.health.check([
            () => this.prismaHealth.pingCheck('database', this.prisma, {
                timeout: 5_000,
            }),
            ...(this.redis
                ? [
                    () => this.healthIndicatorService
                        .check('redis')
                        .attempt(async () => {
                        const pong = await this.redis.ping();
                        if (pong !== 'PONG') {
                            throw new Error(`Unexpected Redis PING response: ${pong}`);
                        }
                    })
                        .withTimeout(3_000),
                ]
                : []),
        ]);
    }
};
__decorate([
    Get(),
    ApiOperation({ summary: 'Basic health check' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Object)
], HealthController.prototype, "root", null);
__decorate([
    Get('live'),
    ApiOperation({ summary: 'Liveness check' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Object)
], HealthController.prototype, "liveness", null);
__decorate([
    Get('ready'),
    HealthCheck(),
    ApiOperation({ summary: 'Readiness check' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HealthController.prototype, "readiness", null);
HealthController = __decorate([
    ApiTags('Health'),
    Controller('health'),
    __param(4, Optional()),
    __param(4, Inject(REDIS_CLIENT)),
    __metadata("design:paramtypes", [HealthCheckService,
        HealthIndicatorService,
        PrismaHealthIndicator,
        PrismaService, Function])
], HealthController);
export { HealthController };
//# sourceMappingURL=health.controller.js.map