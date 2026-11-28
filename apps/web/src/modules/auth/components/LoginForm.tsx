'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { Button, Input, Typography } from '@/design-system';
import { colors } from '@/design-system/tokens';
import { loginSchema, type LoginFormData } from '../zod/login.schema';
import { signInWithEmail } from '../api/auth.api';

interface LoginFormProps {
  onSuccess?: () => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setError(null);

    try {
      // Sign in with Better Auth
      const result = await signInWithEmail(data.email, data.password);

      if (result.error) {
        throw new Error(result.error.message || 'Failed to sign in');
      }

      // Success callback or redirect
      if (onSuccess) {
        onSuccess();
      } else {
        router.push('/');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to login. Please check your credentials and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-[4px]">
          <Typography variant="caption" className="text-red-600">
            {error}
          </Typography>
        </div>
      )}

      <div>
        <label htmlFor="email" className="block mb-2">
          <Typography variant="caption" className="font-medium">
            Email Address
          </Typography>
        </label>
        <Input
          id="email"
          type="email"
          placeholder="your@email.com"
          {...register('email')}
          error={errors.email?.message}
          disabled={isLoading}
        />
      </div>

      <div>
        <label htmlFor="password" className="block mb-2">
          <Typography variant="caption" className="font-medium">
            Password
          </Typography>
        </label>
        <Input
          id="password"
          type="password"
          placeholder="••••••••"
          {...register('password')}
          error={errors.password?.message}
          disabled={isLoading}
        />
      </div>

      <Button
        type="submit"
        variant="primary"
        className="w-full"
        disabled={isLoading}
        loading={isLoading}
      >
        {isLoading ? 'Signing in...' : 'Sign In'}
      </Button>

      <div className="text-center">
        <Typography variant="caption" className="text-gray-600">
          Don't have an account?{' '}
          <button
            type="button"
            onClick={() => router.push('/auth/register')}
            className="hover:underline font-medium"
            style={{ color: colors.primary }}
            disabled={isLoading}
          >
            Sign up
          </button>
        </Typography>
      </div>
    </form>
  );
}

// Made with Bob
