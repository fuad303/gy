import { Global, Module } from '@nestjs/common';
import { AuthGuard } from './guards/auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthHandlerController } from './auth-handler.controller.js';
import { AuthService } from './auth.service.js';
import { DbModule } from '../db.module.js';
import { DbService } from '../db.service.js';
import { SessionsDb } from './repo/sessions.db.js';
import { SESSIONS_REPO } from './repo/sessions.repo.js';
import { createAuth } from './auth.config.js';
import { AUTH_INSTANCE } from './auth.tokens.js';

@Global()
@Module({
  imports: [DbModule],
  controllers: [AuthController, AuthHandlerController],
  providers: [
    AuthGuard,
    RolesGuard,
    AuthService,
    {
      provide: SESSIONS_REPO,
      useClass: SessionsDb,
    },
    {
      provide: AUTH_INSTANCE,
      useFactory: (db: DbService) => createAuth(db),
      inject: [DbService],
    },
  ],
  exports: [AuthGuard, RolesGuard, AuthService, AUTH_INSTANCE],
})
export class AuthModule {}

// Made with Bob
