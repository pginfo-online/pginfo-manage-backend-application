import { type OnModuleInit } from '@nestjs/common';
import { ListingsMongoService } from './infrastructure/listings-mongo.service.js';
export declare class ListingsModule implements OnModuleInit {
    private readonly mongo;
    constructor(mongo: ListingsMongoService);
    onModuleInit(): void;
}
