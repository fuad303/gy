import { authClient } from '@/lib/auth-client';

// ─────────────────────────────────────────────────────────────────────────────
// AUTH API
// All authentication-related API calls using Better Auth client.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sign in with email and password
 */
export async function signInWithEmail(email: string, password: string) {
  return authClient.signIn.email({
    email,
    password,
  });
}

/**
 * Sign up with email and password
 */
export async function signUpWithEmail(name: string, email: string, password: string) {
  return authClient.signUp.email({
    name,
    email,
    password,
  });
}

/**
 * Sign in with Google OAuth
 */
export async function signInWithGoogle() {
  return authClient.signIn.social({
    provider: 'google',
    callbackURL: '/dashboard',
  });
}

/**
 * Sign out the current user
 */
export async function signOut() {
  return authClient.signOut();
}

/**
 * Get current session
 */
export async function getSession() {
  return authClient.getSession();
}

// Made with Bob