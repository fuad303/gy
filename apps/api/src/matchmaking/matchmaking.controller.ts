import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { MatchmakingService } from './matchmaking.service.js';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../auth/guards/auth.guard.js';
import type { SendRequestDto } from './dto/send-request.dto.js';
import type { RespondRequestDto } from './dto/respond-request.dto.js';

/**
 * MatchmakingController — HTTP endpoints for team matchmaking.
 * 
 * Endpoints:
 * - POST /matchmaking/requests — Send a match request
 * - GET /matchmaking/requests/mine — Get all match requests for user's teams
 * - PATCH /matchmaking/requests/:id/respond — Accept/reject a match request
 * - GET /matchmaking/requests — Get all match requests (admin only)
 */
@Controller('matchmaking')
@UseGuards(AuthGuard, RolesGuard)
export class MatchmakingController {
  constructor(private readonly service: MatchmakingService) {}

  /**
   * Send a match request from one team to another.
   * 
   * Rules:
   * - User must be a member of the requesting team
   * - Both teams must be AVAILABLE and ACTIVE
   * - May require payment if matchmaking fee is active
   */
  @Post('requests')
  @Roles('PLAYER')
  sendRequest(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SendRequestDto,
  ) {
    return this.service.sendRequest(dto.requestingTeamId, user.id, dto.targetTeamId);
  }

  /**
   * Get all match requests for teams the user is a member of.
   * Returns both sent and received requests.
   */
  @Get('requests/mine')
  @Roles('PLAYER')
  getMyRequests(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getRequestsByUser(user.id);
  }

  /**
   * Accept or reject a match request.
   * 
   * Rules:
   * - User must be a member of the target team
   * - Request must be PENDING
   * - If accepted: cancels all other pending requests, sets both teams UNAVAILABLE
   */
  @Patch('requests/:id/respond')
  @Roles('PLAYER')
  respondToRequest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') requestId: string,
    @Body() dto: RespondRequestDto,
  ) {
    return this.service.respond(requestId, user.id, dto.accept);
  }

  /**
   * Get all match requests (admin only).
   * Used for monitoring and moderation.
   */
  @Get('requests')
  @Roles('ADMIN')
  getAllRequests() {
    return this.service.getAllRequests();
  }
}

// Made with Bob