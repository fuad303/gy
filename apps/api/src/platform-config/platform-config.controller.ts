import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PlatformConfigService } from './platform-config.service.js';
import { UpdateConfigDto } from './dto/update-config.dto.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/guards/auth.guard.js';
import type { PlatformConfig } from '../generated/prisma/index.js';

/**
 * PlatformConfigController — Platform configuration management endpoints.
 * 
 * GET /platform-config is public (needed for frontend to check toggles).
 * PATCH /platform-config/:key is admin-only.
 */
@ApiTags('platform-config')
@Controller('platform-config')
export class PlatformConfigController {
  constructor(private readonly service: PlatformConfigService) {}

  /**
   * GET /platform-config
   * 
   * Returns all platform configuration entries.
   * Public endpoint - needed by frontend to check feature toggles.
   */
  @Get()
  @Public()
  @ApiOperation({ summary: 'Get all platform configuration' })
  @ApiResponse({ status: 200, description: 'List of all configuration entries' })
  async findAll(): Promise<PlatformConfig[]> {
    return this.service.getAll();
  }

  /**
   * PATCH /platform-config/:key
   * 
   * Update a specific configuration entry.
   * Admin-only endpoint.
   * 
   * @param key - Configuration key to update
   * @param dto - Update payload (value and/or isActive)
   * @param user - Current authenticated admin user
   */
  @Patch(':key')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update platform configuration' })
  @ApiResponse({ status: 200, description: 'Configuration updated successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin only' })
  @ApiResponse({ status: 404, description: 'Configuration key not found' })
  async update(
    @Param('key') key: string,
    @Body() dto: UpdateConfigDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PlatformConfig> {
    return this.service.set(key, dto.value, dto.isActive, user.id);
  }
}

// Made with Bob
