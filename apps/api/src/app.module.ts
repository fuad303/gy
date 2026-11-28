import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD } from '@nestjs/core';
import { DbModule } from './db.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AuthGuard } from './auth/guards/auth.guard.js';
import { RolesGuard } from './auth/guards/roles.guard.js';
import { PlatformConfigModule } from './platform-config/platform-config.module.js';
import { StorageModule } from './storage/storage.module.js';
import { UsersModule } from './users/users.module.js';
import { CitiesModule } from './cities/cities.module.js';
import { ClubsModule } from './clubs/clubs.module.js';
import { SlotsModule } from './slots/slots.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { SubscriptionsModule } from './subscriptions/subscriptions.module.js';
import { FeatureGateModule } from './feature-gate/feature-gate.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { TeamsModule } from './teams/teams.module.js';
import { MatchmakingModule } from './matchmaking/matchmaking.module.js';
import { ChatModule } from './chat/chat.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { HealthModule } from './health/health.module.js';
import { SeedService } from './seed/seed.service.js';
// NOTE: No JwtModule — Better Auth uses session-based authentication via cookies.


@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    DbModule,
    AuthModule,
    PlatformConfigModule,
    StorageModule,
    UsersModule,
    CitiesModule,
    ClubsModule,
    SlotsModule,
    PaymentsModule,
    BookingsModule,
    SubscriptionsModule,
    FeatureGateModule,
    JobsModule,
    TeamsModule,
    MatchmakingModule,
    ChatModule,
    NotificationsModule,
    HealthModule,
  ],
  providers: [
    SeedService,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [SeedService],
})
export class AppModule {}
