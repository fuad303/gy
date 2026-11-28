import { Controller, Get, Post, Delete, Param, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/guards/auth.guard.js';
import { SubscriptionsService } from './subscriptions.service.js';

@Controller('subscriptions')
@UseGuards(AuthGuard)
export class SubscriptionsController {
  constructor(private readonly service: SubscriptionsService) {}

  /**
   * GET /subscriptions/me
   * Get my current active subscription
   */
  @Get('me')
  async getMySubscription(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMySubscription(user.id);
  }

  /**
   * GET /subscriptions/me/history
   * Get my subscription history
   */
  @Get('me/history')
  async getMySubscriptionHistory(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMySubscriptionHistory(user.id);
  }

  /**
   * POST /subscriptions/admin/grant/:userId
   * Admin: Manually grant a PRO subscription to a user
   * Body: { durationDays?: number } (default: 30)
   */
  @Post('admin/grant/:userId')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  @HttpCode(HttpStatus.CREATED)
  async adminGrantSubscription(
    @Param('userId') userId: string,
    @Body('durationDays') durationDays?: number,
  ) {
    return this.service.adminGrantSubscription(userId, durationDays);
  }

  /**
   * DELETE /subscriptions/admin/revoke/:userId
   * Admin: Manually revoke (expire) a user's active subscription
   */
  @Delete('admin/revoke/:userId')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  async adminRevokeSubscription(@Param('userId') userId: string) {
    return this.service.adminRevokeSubscription(userId);
  }
}

// Made with Bob