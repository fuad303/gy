import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from './decorators/current-user.decorator.js';
import type { AuthenticatedUser } from './guards/auth.guard.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  /**
   * GET /auth/me
   * Returns the current session user.
   * AuthGuard already ran — user is guaranteed to be on the request.
   */
  @Get('me')
  @ApiOperation({ summary: 'Get current session user' })
  getMe(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}

// Made with Bob
