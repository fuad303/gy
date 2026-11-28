import { Controller, Get } from '@nestjs/common';
import { HealthService } from './health.service.js';
import { Public } from '../auth/decorators/public.decorator.js';

/**
 * HealthController — Public health check endpoint.
 * 
 * Used by:
 * - Load balancers for health checks
 * - Monitoring systems (Prometheus, Datadog, etc.)
 * - DevOps for deployment verification
 * 
 * No authentication required - this is a public endpoint.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  /**
   * GET /api/health
   * 
   * Returns system health status including:
   * - API status
   * - Database connectivity
   * - Uptime
   * - Version
   * - Environment
   * 
   * @returns Health check response with 200 status if healthy
   */
  @Get()
  @Public()
  async check() {
    return this.healthService.check();
  }
}

// Made with Bob