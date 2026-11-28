// Token for the Better Auth instance.
// Kept in a standalone file to avoid circular imports between
// auth.module.ts and consumers (guard, service, controllers, gateways).
export const AUTH_INSTANCE = Symbol('AUTH_INSTANCE');
