import { Module } from '@nestjs/common';
import { SubscriptionsController } from './subscriptions.controller.js';
import { SubscriptionsService } from './subscriptions.service.js';
import { SubscriptionsDb } from './repo/subscriptions.db.js';
import { SUBSCRIPTIONS_REPO } from './repo/subscriptions.repo.js';

@Module({
  controllers: [SubscriptionsController],
  providers: [
    SubscriptionsService,
    {
      provide: SUBSCRIPTIONS_REPO,
      useClass: SubscriptionsDb,
    },
  ],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}

// Made with Bob