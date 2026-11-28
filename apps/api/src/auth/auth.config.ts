import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import type { DbService } from '../db.service.js';

/**
 * Factory function to create Better Auth instance with existing DbService.
 * This prevents creating a duplicate PrismaClient instance and doubles connection pool usage.
 *
 * @param db - The existing DbService instance from NestJS DI container
 * @returns Configured Better Auth instance
 */
export const createAuth = (db: DbService) => betterAuth({
  database: prismaAdapter(db, {
    provider: 'postgresql',
  }),

  baseURL: process.env.BETTER_AUTH_URL!,
  secret: process.env.BETTER_AUTH_SECRET!,

  // Email & password auth
  emailAndPassword: {
    enabled: true,
  },

  advanced: {
    database: {
      // Our Prisma schema uses @db.Uuid for user.id — Better Auth's default
      // IDs are not UUIDs, so generate RFC-4122 UUIDs instead.
      generateId: () => crypto.randomUUID(),
    },
  },

  // Session config
  session: {
    expiresIn: 60 * 60 * 24 * 30,        // 30 days
    updateAge: 60 * 60 * 24,             // extend session on activity daily
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,                    // re-validate from DB every 5 min
    },
  },

  // Social providers
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
    // Add more providers here later (GitHub, Apple, Facebook)
    // github: { clientId: ..., clientSecret: ... },
  },

  // Extend the User model with your custom fields
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: true,
        defaultValue: 'PLAYER',
        input: false,           // users cannot set this themselves
      },
      status: {
        type: 'string',
        required: true,
        defaultValue: 'ACTIVE',
        input: false,
      },
      preferredLanguage: {
        type: 'string',
        defaultValue: 'EN',
        input: true,
      },
      fcmToken: {
        type: 'string',
        required: false,
        input: true,
      },
      cityId: {
        type: 'string',
        required: false,
        input: true,
      },
    },
  },

  // Trusted origins — your frontend URLs
  trustedOrigins: [
    process.env.FRONTEND_URL ?? 'http://localhost:3001',
    process.env.ADMIN_URL    ?? 'http://localhost:3002',
  ],
});

// Export type helpers for type inference
export type Auth = ReturnType<typeof createAuth>;
export type Session = ReturnType<typeof createAuth>['$Infer']['Session'];
export type AuthUser = ReturnType<typeof createAuth>['$Infer']['Session']['user'];

// Made with Bob
