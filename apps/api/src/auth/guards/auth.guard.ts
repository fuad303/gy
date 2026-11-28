import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { AUTH_INSTANCE } from '../auth.tokens.js';
import type { Auth } from '../auth.config.js';
import type { Role, UserStatus } from '../auth.types.js';
import { UserStatus as UserStatusEnum } from '../auth.types.js';
import { fromNodeHeaders } from 'better-auth/node';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  image: string | null;
  role: Role;
  status: UserStatus;
  preferredLanguage: string;
}

export interface RequestWithUser extends Request {
  user: AuthenticatedUser;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @Inject(AUTH_INSTANCE) private readonly auth: Auth,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<RequestWithUser>();

    // Better Auth reads the session cookie from request headers
    const session = await this.auth.api.getSession({
      headers: fromNodeHeaders(request.headers),
    });

    if (!session?.user) {
      throw new UnauthorizedException('No active session');
    }

    // Cast Better Auth user to our AuthenticatedUser shape
    const user = session.user as unknown as AuthenticatedUser;

    // Live status check — block takes effect immediately
    if (user.status === UserStatusEnum.BLOCKED) {
      throw new UnauthorizedException('Your account has been blocked');
    }

    request.user = user;
    return true;
  }
}

// Made with Bob
