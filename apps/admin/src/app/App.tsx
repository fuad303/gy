import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/shared/api/query-client';
import { AuthProvider } from '@/shared/context/AuthContext';
import { Layout } from '@/shared/components/Layout';
import { ProtectedRoute } from '@/shared/components/ProtectedRoute';
import { LoginPage } from '@/modules/auth/pages/LoginPage';
import { DashboardPage } from '@/modules/dashboard/pages/DashboardPage';
import { UsersPage } from '@/modules/users/pages/UsersPage';
import { ClubsPage } from '@/modules/clubs/pages/ClubsPage';
import { TeamsPage } from '@/modules/teams/pages/TeamsPage';
import { BookingsPage } from '@/modules/bookings/pages/BookingsPage';
import { PaymentsPage } from '@/modules/payments/pages/PaymentsPage';
import { ConfigPage } from '@/modules/config/pages/ConfigPage';

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="clubs" element={<ClubsPage />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="teams" element={<TeamsPage />} />
              <Route path="bookings" element={<BookingsPage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="config" element={<ConfigPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
