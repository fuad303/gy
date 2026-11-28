import { IsEnum } from 'class-validator';
import type { SubscriptionTier } from '../../generated/prisma/client.js';

export class SubscribeDto {
  @IsEnum(['PRO', 'PLUS'])
  tier: SubscriptionTier;
}

// Made with Bob