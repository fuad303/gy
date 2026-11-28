'use client';
import { QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/shared/context/AuthContext';
import { NotificationsProvider } from '@/shared/context/NotificationsContext';
import { queryClient } from '@/shared/api/query-client';

/**
 * Client-side provider tree.
 * next-intl: uses "i18n without routing" — locale is read from the
 * NEXT_LOCALE cookie by the server config and passed down here.
 * The LanguageSwitcher sets the cookie and reloads the page to apply.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <NotificationsProvider>
          {children}
        </NotificationsProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
