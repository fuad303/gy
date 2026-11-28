import { All, Controller, Inject, Req, Res } from '@nestjs/common';
import { toNodeHandler } from 'better-auth/node';
import type { Request, Response } from 'express';
import { Public } from './decorators/index.js';
import { AUTH_INSTANCE } from './auth.tokens.js';
import type { Auth } from './auth.config.js';

/**
 * Mounts Better Auth's built-in route handler at /api/auth/*.
 *
 * Better Auth handles:
 *   GET  /api/auth/signin/google       → redirect to Google OAuth
 *   GET  /api/auth/callback/google     → exchange code, create session
 *   POST /api/auth/signout             → destroy session
 *   GET  /api/auth/get-session         → return current session
 *   POST /api/auth/sign-in/email       → email/password login (future)
 *   POST /api/auth/sign-up/email       → email/password register (future)
 */
@Public()   // bypass our AuthGuard — Better Auth handles its own auth
@Controller('auth')
export class AuthHandlerController {
  private readonly handler: ReturnType<typeof toNodeHandler>;

  constructor(@Inject(AUTH_INSTANCE) auth: Auth) {
    this.handler = toNodeHandler(auth);
  }

  @All('*')
  async handle(@Req() req: Request, @Res() res: Response) {
    return this.handler(req, res);
  }
}

// Made with Bob
