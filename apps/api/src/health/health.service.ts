import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DbService } from '../db.service.js';

/**
 * HealthService — System health check logic.
 * 
 * Checks:
 * - Database connectivity (via simple query)
 * - System uptime
 * - Version and environment info
 */
@Injectable()
export class HealthService {
  private readonly startTime: number;
  private readonly version: string;
  private readonly environment: string;

  constructor(
    private readonly db: DbService,
    private readonly configService: ConfigService,
  ) {
    this.startTime = Date.now();
    this.version = '1.0.0'; // From package.json
    this.environment = this.configService.get<string>('NODE_ENV', 'development');
  }

  /**
   * Perform health check.
   * 
   * Returns:
   * - status: 'ok' if all checks pass
   * - database: 'connected' or 'disconnected'
   * - uptime: seconds since server start
   * - version: API version
   * - environment: current environment (development/production)
   * - timestamp: current ISO timestamp
   */
  async check() {
    const database = await this.checkDatabase();
    const uptime = Math.floor((Date.now() - this.startTime) / 1000);

    return {
      status: database === 'connected' ? 'ok' : 'degraded',
      database,
      uptime,
      version: this.version,
      environment: this.environment,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Check database connectivity.
   * Performs a simple query to verify the connection is alive.
   */
  private async checkDatabase(): Promise<'connected' | 'disconnected'> {
    try {
      // Simple query to check if database is reachable
      await this.db.$queryRaw`SELECT 1`;
      return 'connected';
    } catch (error) {
      return 'disconnected';
    }
  }
}

// Made with Bob
