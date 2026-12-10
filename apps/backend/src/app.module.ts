import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { RolesGuard } from './common/guards/roles.guard';
import { SubscriptionGuard } from './common/guards/subscription.guard';
import { envValidationSchema } from './config/env.validation';
import { getLoggerOptions } from './config/logger.config';
import { getRedisConnectionOptions } from './config/redis-connection';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { BroadcastsModule } from './modules/broadcasts/broadcasts.module';
import { ContractsModule } from './modules/contracts/contracts.module';
import { CustomersModule } from './modules/customers/customers.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { HealthModule } from './modules/health/health.module';
import { JameyasModule } from './modules/jameyas/jameyas.module';
import { OffersModule } from './modules/offers/offers.module';
import { PaymentClaimsModule } from './modules/payment-claims/payment-claims.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PlatformModule } from './modules/platform/platform.module';
import { PushModule } from './modules/push/push.module';
import { PublicModule } from './modules/public/public.module';
import { RemindersModule } from './modules/reminders/reminders.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SettingsModule } from './modules/settings/settings.module';
import { ShareLinksModule } from './modules/share-links/share-links.module';
import { SupportModule } from './modules/support/support.module';
import { UsersModule } from './modules/users/users.module';
import { PrismaModule } from './prisma/prisma.module';
import { AccessGuard } from './modules/staff-access/access.guard';
import { AppVersionGuard } from './common/guards/app-version.guard';
import { ClientIpSource, resolveClientIp } from './common/client-ip';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
      validationOptions: { allowUnknown: true, abortEarly: false },
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [{ ttl: 60_000, limit: 100 }],
        getTracker: (request: Record<string, unknown>) =>
          resolveClientIp(request as unknown as ClientIpSource, config.get<string>('PROXY_SHARED_SECRET') || undefined),
      }),
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: getLoggerOptions,
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: getRedisConnectionOptions(config),
      }),
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    CustomersModule,
    ContractsModule,
    PaymentsModule,
    PaymentClaimsModule,
    JameyasModule,
    DashboardModule,
    ReportsModule,
    PublicModule,
    RemindersModule,
    SettingsModule,
    BroadcastsModule,
    AuditModule,
    UsersModule,
    SupportModule,
    OffersModule,
    ShareLinksModule,
    PlatformModule,
    PushModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AppVersionGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
    { provide: APP_GUARD, useClass: SubscriptionGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule {}
