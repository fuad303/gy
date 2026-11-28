import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { TeamsService } from './teams.service.js';
import { CreateTeamDto } from './dto/create-team.dto.js';
import { UpdateTeamDto } from './dto/update-team.dto.js';
import { InvitePlayerDto } from './dto/invite-player.dto.js';
import { RespondInviteDto } from './dto/respond-invite.dto.js';
import { SetAvailabilityDto } from './dto/set-availability.dto.js';
import { GetAvailableTeamsDto } from './dto/get-available-teams.dto.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../auth/guards/auth.guard.js';

/**
 * TeamsController — HTTP endpoints for team management.
 * 
 * Endpoints:
 * - POST /teams — Create team (authenticated player)
 * - GET /teams/mine — Get user's teams (authenticated)
 * - GET /teams/available — Get available teams for matchmaking (authenticated)
 * - GET /teams/:id — Get team by ID (public)
 * - PATCH /teams/:id — Update team (authenticated member)
 * - POST /teams/:id/images — Upload images (authenticated member, max 3)
 * - PATCH /teams/:id/availability — Set availability (authenticated member)
 * - POST /teams/:id/invites — Invite player (authenticated member)
 * - PATCH /teams/:id/invites/respond — Respond to invite (authenticated invitee)
 * - GET /teams — Get all teams (admin only)
 * - PATCH /teams/:id/block — Block team (admin only)
 * - PATCH /teams/:id/unblock — Unblock team (admin only)
 */
@Controller('teams')
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  /**
   * Create a new team.
   * Authenticated players only.
   */
  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTeamDto,
  ) {
    return this.teamsService.createTeam(user.id, dto);
  }

  /**
   * Get all teams where the user is a member.
   * Authenticated users only.
   */
  @Get('mine')
  async getMyTeams(@CurrentUser() user: AuthenticatedUser) {
    return this.teamsService.getMyTeams(user.id);
  }

  /**
   * Get available teams for matchmaking.
   * Excludes the specified team (query param).
   * Authenticated users only.
   */
  @Get('available')
  async getAvailableTeams(@Query() query: GetAvailableTeamsDto) {
    return this.teamsService.getAvailableTeams(query.excludeTeamId);
  }

  /**
   * Get a team by ID.
   * Public endpoint - no authentication required.
   */
  @Public()
  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.teamsService.getById(id);
  }

  /**
   * Update team information.
   * Only team members can update.
   */
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateTeamDto,
  ) {
    return this.teamsService.updateTeam(id, user.id, dto);
  }

  /**
   * Upload images for a team.
   * Max 3 images per team, max 5 MB per image.
   * Only team members can upload.
   */
  @Post(':id/images')
  @UseInterceptors(FilesInterceptor('images', 3))
  async uploadImages(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.teamsService.uploadImages(id, user.id, files);
  }

  /**
   * Set team availability for matchmaking.
   * Only team members can change availability.
   */
  @Patch(':id/availability')
  async setAvailability(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SetAvailabilityDto,
  ) {
    return this.teamsService.setAvailability(id, user.id, dto.availability);
  }

  /**
   * Invite a player to the team.
   * Only team members can invite.
   */
  @Post(':id/invites')
  async invitePlayer(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InvitePlayerDto,
  ) {
    await this.teamsService.invitePlayer(id, user.id, dto.userId);
    return { message: 'Invitation sent successfully' };
  }

  /**
   * Respond to a team invitation.
   * Only the invited user can respond.
   */
  @Patch(':id/invites/respond')
  async respondToInvite(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RespondInviteDto,
  ) {
    await this.teamsService.respondToInvite(id, user.id, dto.accept);
    return { message: dto.accept ? 'Invitation accepted' : 'Invitation rejected' };
  }

  /**
   * Get all teams (admin only).
   */
  @Roles('ADMIN')
  @Get()
  async getAll() {
    return this.teamsService.getAll();
  }

  /**
   * Block a team (admin only).
   */
  @Roles('ADMIN')
  @Patch(':id/block')
  async blockTeam(@Param('id') id: string) {
    return this.teamsService.blockTeam(id);
  }

  /**
   * Unblock a team (admin only).
   */
  @Roles('ADMIN')
  @Patch(':id/unblock')
  async unblockTeam(@Param('id') id: string) {
    return this.teamsService.unblockTeam(id);
  }
}

// Made with Bob