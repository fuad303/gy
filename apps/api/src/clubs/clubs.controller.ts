import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ClubsService } from './clubs.service.js';
import { CreateClubDto } from './dto/create-club.dto.js';
import { CreateRegistrationRequestDto } from './dto/create-registration-request.dto.js';
import { RejectRegistrationRequestDto } from './dto/reject-registration-request.dto.js';
import { UpdateClubDto } from './dto/update-club.dto.js';
import { RejectClubDto } from './dto/reject-club.dto.js';
import { ApproveRegistrationDto } from './dto/approve-registration.dto.js';
import { UpdateClubCutDto } from './dto/update-club-cut.dto.js';
import { RecordArPaymentDto } from './dto/record-ar-payment.dto.js';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Role, ClubRegistrationStatus } from '../generated/prisma/client.js';
import type { AuthenticatedUser } from '../auth/guards/auth.guard.js';

@Controller('clubs')
export class ClubsController {
  constructor(private readonly clubsService: ClubsService) {}

  /**
   * Submit a club registration request.
   * Replaces the old direct club creation endpoint.
   */
  @Post('registration-requests')
  @Roles(Role.CLUB_OWNER)
  submitRegistrationRequest(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRegistrationRequestDto,
  ) {
    return this.clubsService.submitRegistrationRequest(user.id, dto);
  }

  /**
   * Get my registration requests.
   */
  @Get('registration-requests/me')
  @Roles(Role.CLUB_OWNER)
  getMyRegistrationRequests(@CurrentUser() user: AuthenticatedUser) {
    return this.clubsService.getMyRegistrationRequests(user.id);
  }

  /**
   * Admin: Get all registration requests with optional status filter.
   */
  @Get('admin/registration-requests')
  @Roles(Role.ADMIN)
  getAllRegistrationRequests(@Query('status') status?: ClubRegistrationStatus) {
    return this.clubsService.getAllRegistrationRequests(status);
  }

  /**
   * Admin: Approve a registration request and create the club.
   */
  @Patch('admin/registration-requests/:id/approve')
  @Roles(Role.ADMIN)
  approveRegistration(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ApproveRegistrationDto,
  ) {
    return this.clubsService.approveRegistration(id, user.id, dto);
  }

  /**
   * Admin: Reject a registration request.
   */
  @Patch('admin/registration-requests/:id/reject')
  @Roles(Role.ADMIN)
  rejectRegistration(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RejectRegistrationRequestDto,
  ) {
    return this.clubsService.rejectRegistration(id, user.id, dto);
  }

  @Get()
  @Public()
  findAll(@Query('search') search?: string, @Query('cityId') cityId?: string) {
    return this.clubsService.getApproved(search, cityId);
  }

  @Get('stats')
  @Public()
  getStats() {
    return this.clubsService.getStats();
  }

  @Get('mine')
  @Roles(Role.CLUB_OWNER)
  getMyClub(@CurrentUser() user: AuthenticatedUser) {
    return this.clubsService.getMyClub(user.id);
  }

  @Get('mine/all')
  @Roles(Role.CLUB_OWNER)
  getMyClubs(@CurrentUser() user: AuthenticatedUser) {
    return this.clubsService.getMyClubs(user.id);
  }

  @Get('admin/all')
  @Roles(Role.ADMIN)
  getAllForAdmin(@Query('search') search?: string, @Query('cityId') cityId?: string) {
    return this.clubsService.getAll(search, cityId);
  }

  @Get(':id')
  @Public()
  findOne(@Param('id') id: string) {
    return this.clubsService.getById(id);
  }

  @Patch(':id')
  @Roles(Role.CLUB_OWNER)
  update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateClubDto,
  ) {
    return this.clubsService.update(id, user.id, dto);
  }

  @Post(':id/images')
  @Roles(Role.CLUB_OWNER)
  @UseInterceptors(FilesInterceptor('files', 5))
  uploadImages(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.clubsService.uploadImages(id, user.id, files);
  }

  @Delete(':id/images')
  @Roles(Role.CLUB_OWNER)
  removeImage(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body('url') url: string,
  ) {
    return this.clubsService.removeImage(id, user.id, url);
  }

  @Patch(':id/approve')
  @Roles(Role.ADMIN)
  approve(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.clubsService.approve(id, user.id);
  }

  @Patch(':id/reject')
  @Roles(Role.ADMIN)
  reject(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RejectClubDto,
  ) {
    return this.clubsService.reject(id, user.id, dto.reason);
  }

  @Patch(':id/block')
  @Roles(Role.ADMIN)
  block(@Param('id') id: string) {
    return this.clubsService.block(id);
  }

  @Patch(':id/unblock')
  @Roles(Role.ADMIN)
  unblock(@Param('id') id: string) {
    return this.clubsService.unblock(id);
  }

  /**
   * Admin: Update club revenue configuration.
   */
  @Patch('admin/:id/cut')
  @Roles(Role.ADMIN)
  updateClubCut(@Param('id') id: string, @Body() dto: UpdateClubCutDto) {
    return this.clubsService.updateClubCut(id, dto);
  }

  /**
   * Admin: Get AR balance summary for a club.
   */
  @Get('admin/:id/ar')
  @Roles(Role.ADMIN)
  getArBalance(@Param('id') id: string) {
    return this.clubsService.getArBalance(id);
  }

  /**
   * Admin: Get all AR entries for a club.
   */
  @Get('admin/:id/ar/entries')
  @Roles(Role.ADMIN)
  getArEntries(@Param('id') id: string) {
    return this.clubsService.getArEntries(id);
  }

  /**
   * Admin: Record an AR payment from a club.
   */
  @Post('admin/:id/ar/payment')
  @Roles(Role.ADMIN)
  recordArPayment(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RecordArPaymentDto,
  ) {
    return this.clubsService.recordArPayment(id, user.id, dto);
  }
}

// Made with Bob
