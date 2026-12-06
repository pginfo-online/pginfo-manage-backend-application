import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ClientSession,
  Db,
  MongoClient,
  MongoError,
  type Collection,
  type Document,
} from 'mongodb';
import type { EnvConfig } from '../../../config/index.js';

@Injectable()
export class ListingsMongoService implements OnApplicationShutdown {
  private readonly logger = new Logger(ListingsMongoService.name);
  private client?: MongoClient;
  private indexesInitialized = false;

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  connection(): MongoClient {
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

  db(): Db {
    return this.connection().db();
  }

  collection<T extends Document = Document>(name: string): Collection<T> {
    return this.db().collection<T>(name);
  }

  async withTransaction<T>(
    work: (session: ClientSession, db: Db) => Promise<T>,
  ): Promise<T> {
    const client = this.connection();
    const db = client.db();
    return client.withSession((session) =>
      session.withTransaction(() => work(session, db), {
        readPreference: 'primary',
        writeConcern: { w: 'majority' },
        maxCommitTimeMS: 4000,
      }),
    );
  }

  async wrap<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof MongoError) {
        this.logger.warn(
          `MongoDB operation failed (${error.code ?? error.name}): ${error.message}`,
        );
        throw new ServiceUnavailableException(
          'Listings temporarily unavailable',
        );
      }
      throw error;
    }
  }

  async ensureIndexesOnce(): Promise<void> {
    if (this.indexesInitialized) return;
    this.indexesInitialized = true;
    try {
      const properties = this.collection('properties');
      await Promise.all([
        properties.createIndex(
          { status: 1, category: 1, cityId: 1, 'pricing.expectedPrice': 1, _id: -1 },
          { name: 'listings_browse_city_price_idx', background: true },
        ),
        properties.createIndex(
          { status: 1, areaId: 1, 'pricing.expectedPrice': 1, _id: -1 },
          { name: 'listings_browse_area_price_idx', background: true },
        ),
      ]);
    } catch (error) {
      this.logger.warn(
        `Index bootstrap skipped: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.client?.close();
  }
}
