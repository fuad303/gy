import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { User } from '../generated/prisma/client.js';
import { UsersService } from './users.service.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { SearchUsersDto } from './dto/search-users.dto.js';
import { QueryUsersDto } from './dto/query-users.dto.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../auth/guards/auth.guard.js';
import { Role } from '../generated/prisma/client.js';

// ─────────────────────────────────────────────────────────────────────────────
// USERS CONTROLLER
//
// Endpoints for user profile management and admin operations.
// All endpoints require authentication (global AuthGuard).
// Admin endpoints require ADMIN role via @Roles decorator.
// ─────────────────────────────────────────────────────────────────────────────

@Controller('users')
export class UsersController {
  constructor(private readonly service: UsersService) {}

  /**
   * GET /users/me
   * Get the authenticated user's profile.
   */
  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser): Promise<User> {
    return this.service.getMe(user.id);
  }

  /**
   * PATCH /users/me
   * Update the authenticated user's profile.
   * Body: { name?, preferredLanguage?, fcmToken? }
   */
  @Patch('me')
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<User> {
    return this.service.updateMe(user.id, dto);
  }

  /**
   * POST /users/me/image
   * Upload a profile image for the authenticated user.
   * Requires multipart/form-data with 'file' field.
   * Max 5MB, jpg/png/webp only.
   */
  @Post('me/image')
  @UseInterceptors(FileInterceptor('file'))
  uploadProfileImage(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5 MB
          new FileTypeValidator({ fileType: /(jpg|jpeg|png|webp)$/ }),
        ],
      }),
    )
    file: Express.Multer.File,
  ): Promise<User> {
    return this.service.uploadProfileImage(user.id, file);
  }

  /**
   * GET /users/search?q=name
   * Search users by name for team invite functionality.
   * Returns ACTIVE users only.
   */
  @Get('search')
  searchByName(@Query() dto: SearchUsersDto): Promise<User[]> {
    return this.service.searchByName(dto.q);
  }

  /**
   * GET /users
   * Admin: Get all users with optional filters.
   * Query params: role?, status?, search?
   */
  @Get()
  @Roles(Role.ADMIN)
  findAll(@Query() filters: QueryUsersDto): Promise<User[]> {
    return this.service.findAll(filters);
  }

  /**
   * GET /users/pending-club-owners
   * Admin: Get all club owners.
   */
  @Get('pending-club-owners')
  @Roles(Role.ADMIN)
  findPendingClubOwners(): Promise<User[]> {
    return this.service.findPendingClubOwners();
  }

  /**
   * PATCH /users/:id/block
   * Admin: Block a user account.
   */
  @Patch(':id/block')
  @Roles(Role.ADMIN)
  blockUser(
    @Param('id') targetId: string,
    @CurrentUser() admin: AuthenticatedUser,
  ): Promise<User> {
    return this.service.blockUser(targetId, admin);
  }

  /**
   * PATCH /users/:id/unblock
   * Admin: Unblock a user account.
   */
  @Patch(':id/unblock')
  @Roles(Role.ADMIN)
  unblockUser(
    @Param('id') targetId: string,
    @CurrentUser() admin: AuthenticatedUser,
  ): Promise<User> {
    return this.service.unblockUser(targetId, admin);
  }
}

// Made with Bob
