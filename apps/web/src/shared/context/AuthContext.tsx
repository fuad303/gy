'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { authClient } from '@/lib/auth-client';

// User type matching Better Auth session user
export interface User {
  id: string;
  email: string;
  name: string;
  image: string | null;
  role: 'PLAYER' | 'CLUB_OWNER' | 'ADMIN';
  status: 'PENDING_VERIFICATION' | 'PENDING_APPROVAL' | 'ACTIVE' | 'BLOCKED';
  preferredLanguage: 'EN' | 'FA' | 'PS';
  cityId: string | null;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Only fetch session on client side
    if (typeof window !== 'undefined') {
      authClient.getSession()
        .then((session) => {
          setUser(session.data?.user as unknown as User | null);
          setIsLoading(false);
        })
        .catch(() => {
          setUser(null);
          setIsLoading(false);
        });
    }
  }, []);

  const value: AuthContextValue = {
    user,
    isLoading,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook to use auth context
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Made with Bob
