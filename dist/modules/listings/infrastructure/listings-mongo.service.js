var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var ListingsMongoService_1;
import { Injectable, Logger, ServiceUnavailableException, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongoClient, MongoError, } from 'mongodb';
let ListingsMongoService = ListingsMongoService_1 = class ListingsMongoService {
    config;
    logger = new Logger(ListingsMongoService_1.name);
    client;
    indexesInitialized = false;
    constructor(config) {
        this.config = config;
    }
    connection() {
        const uri = this.config.get('MONGODB_URI');
        if (!uri) {
            throw new ServiceUnavailableException('Listings catalogue unavailable');
        }
        this.client ??= new MongoClient(uri, {
            appName: 'pginfo-listings',
            maxPoolSize: 15,
            minPoolSize: 2,
            serverSelectionTimeoutMS: 3000,
            waitQueueTimeoutMS: 2000,
            socketTimeoutMS: 6000,
        });
        return this.client;
    }
    db() {
        return this.connection().db();
    }
    collection(name) {
        return this.db().collection(name);
    }
    async withTransaction(work) {
        const client = this.connection();
        const db = client.db();
        return client.withSession((session) => session.withTransaction(() => work(session, db), {
            readPreference: 'primary',
            writeConcern: { w: 'majority' },
            maxCommitTimeMS: 4000,
        }));
    }
    async wrap(work) {
        try {
            return await work();
        }
        catch (error) {
            if (error instanceof MongoError) {
                this.logger.warn(`MongoDB operation failed (${error.code ?? error.name}): ${error.message}`);
                throw new ServiceUnavailableException('Listings temporarily unavailable');
            }
            throw error;
        }
    }
    async ensureIndexesOnce() {
        if (this.indexesInitialized)
            return;
        this.indexesInitialized = true;
        try {
            const properties = this.collection('properties');
            await Promise.all([
                properties.createIndex({ status: 1, category: 1, cityId: 1, 'pricing.expectedPrice': 1, _id: -1 }, { name: 'listings_browse_city_price_idx', background: true }),
                properties.createIndex({ status: 1, areaId: 1, 'pricing.expectedPrice': 1, _id: -1 }, { name: 'listings_browse_area_price_idx', background: true }),
            ]);
        }
        catch (error) {
            this.logger.warn(`Index bootstrap skipped: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    async onApplicationShutdown() {
        await this.client?.close();
    }
};
ListingsMongoService = ListingsMongoService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ConfigService])
], ListingsMongoService);
export { ListingsMongoService };
//# sourceMappingURL=listings-mongo.service.js.map