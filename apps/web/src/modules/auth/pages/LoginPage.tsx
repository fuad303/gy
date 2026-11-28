'use client';

import { useState } from 'react';
import { Card, Typography } from '@/design-system';
import { colors } from '@/design-system/tokens';
import { LoginForm } from '../components/LoginForm';
import { signInWithGoogle } from '../api/auth.api';

export function LoginPage() {
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch {
      setGoogleLoading(false);
    }
  };
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: colors.surface }}>
      <div className="w-full max-w-md">
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <Typography variant="h3" className="mb-2" style={{ color: colors.primary }}>
            میدان
          </Typography>
          <Typography variant="body" style={{ color: colors.textMuted }}>
            Your Game. Your Ground.
          </Typography>
        </div>

        {/* Login Card */}
        <Card className="p-8">
          <div className="mb-6">
            <Typography variant="h5" className="mb-2" style={{ color: colors.primary }}>
              Welcome Back
            </Typography>
            <Typography variant="body" style={{ color: colors.textMuted }}>
              Sign in to your account to continue
            </Typography>
          </div>

          <LoginForm />

          {/* Google OAuth Button */}
          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t" style={{ borderColor: colors.border }} />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white" style={{ color: colors.textMuted }}>or</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="mt-4 w-full flex items-center justify-center gap-3 px-4 py-3 border rounded-[4px] bg-white transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ borderColor: colors.border }}
              onMouseEnter={(e) => { if (!googleLoading) e.currentTarget.style.backgroundColor = colors.surface; }}
              onMouseLeave={(e) => { if (!googleLoading) e.currentTarget.style.backgroundColor = colors.white; }}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <Typography variant="body" className="font-medium" style={{ color: colors.primary }}>
                {googleLoading ? 'Redirecting...' : 'Continue with Google'}
              </Typography>
            </button>
          </div>
        </Card>

        {/* Footer */}
        <div className="mt-6 text-center">
          <Typography variant="caption" style={{ color: colors.textMuted }}>
            By signing in, you agree to our Terms of Service and Privacy Policy
          </Typography>
        </div>
      </div>
    </div>
  );
}

// Made with Bob
