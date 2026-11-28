import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { SlotsService } from './slots.service.js';
import { CreateSlotDto } from './dto/create-slot.dto.js';
import { SlotQueryDto, SlotRangeQueryDto } from './dto/slot-query.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Role } from '../generated/prisma/client.js';
import type { AuthenticatedUser } from '../auth/guards/auth.guard.js';

/**
 * Slots controller.
 * Handles slot activation, deactivation, and querying.
 * All controllers are thin - they only extract params and delegate to service.
 */
@Controller()
export class SlotsController {
  constructor(private readonly slotsService: SlotsService) {}

  /**
   * POST /clubs/:clubId/slots
   * Activates a new slot for a club.
   * Only club owners can activate slots for their own club.
   */
  @Post('clubs/:clubId/slots')
  @Roles(Role.CLUB_OWNER)
  activateSlot(
    @Param('clubId') clubId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSlotDto,
  ) {
    return this.slotsService.activateSlot(clubId, user.id, dto);
  }

  /**
   * DELETE /slots/:id
   * Deactivates a slot (sets status to INACTIVE).
   * Only club owners can deactivate their own slots.
   */
  @Delete('slots/:id')
  @Roles(Role.CLUB_OWNER)
  deactivateSlot(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.slotsService.deactivateSlot(id, user.id);
  }

  /**
   * GET /clubs/:clubId/slots/range?from=YYYY-MM-DD&to=YYYY-MM-DD
   * Gets all slots for a club within a date range.
   * Used for 30-day calendar view.
   * Public endpoint - no auth required.
   * NOTE: This route MUST come before the parameterless /clubs/:clubId/slots route
   * to avoid NestJS matching /range as a query parameter.
   */
  @Get('clubs/:clubId/slots/range')
  @Public()
  getSlotsByDateRange(
    @Param('clubId') clubId: string,
    @Query() query: SlotRangeQueryDto,
  ) {
    // Pass local date strings — service handles UTC conversion with platform timezone
    return this.slotsService.getSlotsByDateRange(clubId, query.from, query.to);
  }

  /**
   * GET /clubs/:clubId/slots?date=YYYY-MM-DD
   * Gets all slots for a club on a specific date.
   * Public endpoint - no auth required.
   */
  @Get('clubs/:clubId/slots')
  @Public()
  getSlotsByDate(
    @Param('clubId') clubId: string,
    @Query() query: SlotQueryDto,
  ) {
    // Pass the local date string — service handles UTC conversion
    return this.slotsService.getSlotsByDate(clubId, query.date);
  }
}

// Made with Bob