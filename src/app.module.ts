import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';

// Platform
import { DatabaseModule } from './platform/database/index.js';
import { LoggingModule } from './platform/logging/index.js';
import { CacheModule } from './platform/cache/index.js';
import { QueueModule } from './platform/queue/index.js';
import { AuthenticationModule } from './platform/authentication/index.js';
import { AuthorizationModule } from './platform/authorization/index.js';
import { HealthModule } from './platform/observability/index.js';
import { StorageModule } from './platform/storage/index.js';

// Business Modules
import { ListingsModule } from './modules/listings/listings.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { OrganizationsModule } from './modules/organizations/organizations.module.js';
import { PropertyOperationsModule } from './modules/property-operations/property-operations.module.js';
import { OccupancyModule } from './modules/occupancy/occupancy.module.js';
import { FinanceModule } from './modules/finance/finance.module.js';
import { ExpensesModule } from './modules/expenses/expenses.module.js';
import { MaintenanceModule } from './modules/maintenance/maintenance.module.js';
import { StaffModule } from './modules/staff/staff.module.js';
import { CommunicationsModule } from './modules/communications/communications.module.js';
import { ReportingModule } from './modules/reporting/reporting.module.js';
import { LeadsModule } from './modules/leads/leads.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';
import { MetersModule } from './modules/meters/meters.module.js';
import { TemplatesModule } from './modules/templates/templates.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { SupportModule } from './modules/support/support.module.js';

// Config
import { validate, type EnvConfig } from './config/index.js';

@Module({
  imports: [
    // ── Configuration ────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      validate,
      envFilePath:
        process.env['NODE_ENV'] === 'test'
          ? ['.env.test']
          : ['.env', '.env.local'],
    }),

    // ── Rate Limiting ────────────────────────────────────────
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => [
        {
          ttl: config.get('THROTTLE_TTL'),
          limit: config.get('THROTTLE_LIMIT'),
        },
      ],
    }),

    // ── Platform Infrastructure ──────────────────────────────
    LoggingModule,
    DatabaseModule,
    CacheModule,
    QueueModule,
    AuthenticationModule,
    AuthorizationModule,
    StorageModule,

    // ── Health Checks ────────────────────────────────────────
    HealthModule,

    // ── Business Modules ─────────────────────────────────────
    ListingsModule,
    IdentityModule,
    OrganizationsModule,
    PropertyOperationsModule,
    OccupancyModule,
    FinanceModule,
    ExpensesModule,
    MaintenanceModule,
    StaffModule,
    CommunicationsModule,
    ReportingModule,
    LeadsModule,
    BookingsModule,
    MetersModule,
    TemplatesModule,
    ReviewsModule,
    AdminModule,
    SupportModule,
  ],
})
export class AppModule {}
