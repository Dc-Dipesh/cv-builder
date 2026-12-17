import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuditLogsModule } from './audit-logs/audit-logs.module.js';
import { AppThrottlerGuard } from './auth/app-throttler.guard.js';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { SharedThrottlerStorage } from './auth/shared-throttler-storage.js';
import { BillingModule } from './billing/billing.module.js';
import { AppConfig, ConfigModule } from './config/config.module.js';
import { CvTemplatesModule } from './cv-templates/cv-templates.module.js';
import { CvsModule } from './cvs/cvs.module.js';
import { DatabaseModule } from './database/database.module.js';
import { PrismaService } from './database/prisma.service.js';
import { DownloadsModule } from './downloads/downloads.module.js';
import { HealthController } from './health/health.controller.js';
import { PaymentsModule } from './payments/payments.module.js';
import { PricingModule } from './pricing/pricing.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { RolesGuard } from './roles/roles.guard.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    ThrottlerModule.forRootAsync({
      inject: [AppConfig, PrismaService],
      useFactory: ({ env }: AppConfig, prisma: PrismaService) => ({
        throttlers: [{ ttl: 60_000, limit: env.RATE_LIMIT_PER_MINUTE }],
        storage: new SharedThrottlerStorage(prisma),
      }),
    }),
    AuditLogsModule,
    AuthModule,
    UsersModule,
    CvTemplatesModule,
    CvsModule,
    DownloadsModule,
    PricingModule,
    BillingModule,
    PaymentsModule,
    ReportsModule,
  ],
  controllers: [HealthController],
  // Order matters: rate limit, then who you are, then what your role allows.
  providers: [
    { provide: APP_GUARD, useClass: AppThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
