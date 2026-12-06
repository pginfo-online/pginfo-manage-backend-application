import { OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientSession, Db, MongoClient, type Collection, type Document } from 'mongodb';
import type { EnvConfig } from '../../../config/index.js';
export declare class ListingsMongoService implements OnApplicationShutdown {
    private readonly config;
    private readonly logger;
    private client?;
    private indexesInitialized;
    constructor(config: ConfigService<EnvConfig, true>);
    connection(): MongoClient;
    db(): Db;
    collection<T extends Document = Document>(name: string): Collection<T>;
    withTransaction<T>(work: (session: ClientSession, db: Db) => Promise<T>): Promise<T>;
    wrap<T>(work: () => Promise<T>): Promise<T>;
    ensureIndexesOnce(): Promise<void>;
    onApplicationShutdown(): Promise<void>;
}
