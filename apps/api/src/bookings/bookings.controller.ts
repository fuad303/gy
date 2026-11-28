import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { BookingsService } from './bookings.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { BookingQueryDto } from './dto/booking-query.dto.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import type { AuthenticatedUser } from '../auth/guards/auth.guard.js';

/**
 * Bookings controller.
 * Handles all booking-related HTTP endpoints.
 * 
 * Architecture:
 * - Thin controller - delegates all logic to service
 * - Uses decorators for auth and role-based access
 * - Payment callback endpoint is public (called by gateway)
 */
@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly bookingsService: BookingsService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Create a new booking.
   * Available to authenticated players.
   */
  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a booking' })
  @ApiResponse({ status: 201, description: 'Booking created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - slot not available or invalid data' })
  @ApiResponse({ status: 409, description: 'Conflict - slot is locked by another user' })
  async createBooking(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBookingDto,
  ) {
    return this.bookingsService.createBooking(user.id, dto);
  }

  /**
   * Payment gateway callback (server-to-server POST).
   * Public endpoint - called by HesabPay or ePay after payment.
   * Body may contain: transactionId, data (raw gateway payload), bookingId.
   */
  @Post('callback/:gateway')
  @Public()
  @ApiOperation({ summary: 'Payment gateway callback' })
  @ApiResponse({ status: 200, description: 'Payment processed successfully' })
  @ApiResponse({ status: 400, description: 'Payment verification failed' })
  async paymentCallback(
    @Param('gateway') gateway: string,
    @Body() body: {
      transactionId?: string;
      data?: unknown;
      bookingId?: string;
    },
  ) {
    return this.bookingsService.handlePaymentCallback(
      gateway,
      body?.transactionId,
      body?.data ?? body,
      body?.bookingId,
    );
  }

  /**
   * Payment gateway redirect callback (browser GET).
   * HesabPay redirects the customer here with ?data=<json>&bookingId=<id>.
   * Public endpoint - the customer lands on this URL after paying.
   */
  @Get('callback/:gateway')
  @Public()
  @ApiOperation({ summary: 'Payment gateway redirect callback' })
  @ApiResponse({ status: 200, description: 'Payment processed successfully' })
  @ApiResponse({ status: 400, description: 'Payment verification failed' })
  async paymentRedirectCallback(
    @Param('gateway') gateway: string,
    @Query() query: {
      transactionId?: string;
      transaction_id?: string;
      data?: string;
      bookingId?: string;
      failed?: string;
    },
    @Res() res: Response,
  ) {
    const frontendUrl = (
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3001'
    ).replace(/\/$/, '');

    try {
      await this.bookingsService.handlePaymentCallback(
        gateway,
        query?.transactionId ?? query?.transaction_id,
        query?.data,
        query?.bookingId,
      );
      return res.redirect(`${frontendUrl}/bookings?payment=success`);
    } catch {
      return res.redirect(`${frontendUrl}/bookings?payment=failed`);
    }
  }

  /**
   * Get my bookings.
   * Returns all bookings for the authenticated player.
   */
  @Get('mine')
  @Roles('PLAYER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get my bookings' })
  @ApiResponse({ status: 200, description: 'Bookings retrieved successfully' })
  async getMyBookings(@CurrentUser() user: AuthenticatedUser) {
    return this.bookingsService.getMyBookings(user.id);
  }

  /**
   * Get bookings for a club.
   * Only the club owner can view their club's bookings.
   */
  @Get('club/:clubId')
  @Roles('CLUB_OWNER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get club bookings' })
  @ApiResponse({ status: 200, description: 'Club bookings retrieved successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - not the club owner' })
  async getClubBookings(
    @Param('clubId') clubId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.getClubBookings(clubId, user.id);
  }

  /**
   * Get all bookings with filters (admin only).
   */
  @Get()
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all bookings (admin)' })
  @ApiResponse({ status: 200, description: 'Bookings retrieved successfully' })
  async getAllBookings(@Query() filters: BookingQueryDto) {
    return this.bookingsService.getAll(filters);
  }

  /**
   * Get a single booking by ID.
   * Authorization: player who made the booking, club owner, or admin.
   */
  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get booking by ID' })
  @ApiResponse({ status: 200, description: 'Booking retrieved successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - not authorized to view this booking' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async getBookingById(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.getById(id, user.id, user.role);
  }

  /**
   * Confirm in-person payment.
   * Only the club owner can confirm in-person payments for their club.
   */
  @Patch(':id/confirm-inperson')
  @Roles('CLUB_OWNER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Confirm in-person payment' })
  @ApiResponse({ status: 200, description: 'Payment confirmed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - not an in-person booking or already confirmed' })
  @ApiResponse({ status: 403, description: 'Forbidden - not the club owner' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async confirmInPerson(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.confirmInPerson(id, user.id);
  }

  /**
   * Approve a booking (MANUAL mode only).
   * Only the club owner can approve bookings for their club.
   */
  @Patch(':id/approve')
  @Roles('CLUB_OWNER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve a booking' })
  @ApiResponse({ status: 200, description: 'Booking approved successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - booking not pending approval' })
  @ApiResponse({ status: 403, description: 'Forbidden - not the club owner' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async approveBooking(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.approveBooking(id, user.id);
  }

  /**
   * Reject a booking (MANUAL mode only).
   * Only the club owner can reject bookings for their club.
   */
  @Patch(':id/reject')
  @Roles('CLUB_OWNER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reject a booking' })
  @ApiResponse({ status: 200, description: 'Booking rejected successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - booking not pending approval' })
  @ApiResponse({ status: 403, description: 'Forbidden - not the club owner' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async rejectBooking(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.rejectBooking(id, user.id);
  }

  /**
   * Cancel a booking.
   * Can be cancelled by: player, club owner, or admin.
   */
  @Patch(':id/cancel')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel a booking' })
  @ApiResponse({ status: 200, description: 'Booking cancelled successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - booking already cancelled' })
  @ApiResponse({ status: 403, description: 'Forbidden - not authorized to cancel this booking' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async cancelBooking(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.cancelBooking(id, user.id, user.role);
  }
}

// Made with Bob