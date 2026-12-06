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
var ListingsCacheService_1;
import { Inject, Injectable, Logger } from '@nestjs/common';
import { REDIS_CLIENT } from '../../../platform/cache/cache.module.js';
let ListingsCacheService = ListingsCacheService_1 = class ListingsCacheService {
    redis;
    logger = new Logger(ListingsCacheService_1.name);
    constructor(redis) {
        this.redis = redis;
    }
    async getJson(key) {
        try {
            const raw = await this.redis.get(key);
            if (!raw)
                return null;
            return JSON.parse(raw);
        }
        catch (error) {
            this.logger.debug(`Cache read skipped (${key}): ${error instanceof Error ? error.message : String(error)}`);
            return null;
        }
    }
    async setJson(key, value, ttlSeconds) {
        try {
            await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
        }
        catch (error) {
            this.logger.debug(`Cache write skipped (${key}): ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    async delByPrefix(prefix) {
        try {
            let cursor = '0';
            do {
                const [next, keys] = await this.redis.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
                cursor = next;
                if (keys.length > 0) {
                    await this.redis.del(...keys);
                }
            } while (cursor !== '0');
        }
        catch (error) {
            this.logger.debug(`Cache invalidation skipped (${prefix}): ${error instanceof Error ? error.message : String(error)}`);
        }
    }
};
ListingsCacheService = ListingsCacheService_1 = __decorate([
    Injectable(),
    __param(0, Inject(REDIS_CLIENT)),
    __metadata("design:paramtypes", [Function])
], ListingsCacheService);
export { ListingsCacheService };
//# sourceMappingURL=listings-cache.service.js.map