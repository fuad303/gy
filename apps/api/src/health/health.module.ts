import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';
import { DbModule } from '../db.module.js';

/**
 * HealthModule — System health check endpoint.
 * 
 * Provides a public `/api/health` endpoint for:
 * - Load balancer health checks
 * - Monitoring systems
 * - Deployment verification
 * 
 * No authentication required - uses @Public() decorator.
 */
@Module({
  imports: [DbModule],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}

// Made with Bob