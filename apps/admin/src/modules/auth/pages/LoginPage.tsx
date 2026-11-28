import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/shared/context/AuthContext';
import { apiClient } from '@/shared/api/client';
import { Button, Card } from '@/shared/components/ui';

// Admin login goes through the same Better Auth endpoints as the web app.
// Google OAuth is the primary path; credentials login posts to the auth handler.
export function LoginPage() {
  const { user, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <div className="min-h-screen grid place-items-center text-slate-500">Loading…</div>;
  if (user) return <Navigate to="/" replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiClient.post('/auth/sign-in/email', { email, password });
      window.location.href = '/';
    } catch {
      setError('Sign in failed — check credentials or use Google sign-in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center bg-slate-100">
      <Card className="w-80 space-y-4">
        <h1 className="text-lg font-bold">Maidan Admin</h1>
        <form onSubmit={submit} className="space-y-3">
          <input className="w-full border rounded px-3 py-2 text-sm" type="email" placeholder="Email"
            value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="w-full border rounded px-3 py-2 text-sm" type="password" placeholder="Password"
            value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error && <p className="text-red-600 text-xs">{error}</p>}
          <Button className="w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
        </form>
        <p className="text-xs text-slate-500 text-center">
          Admin accounts require the ADMIN role. Sign in via the web app first if needed.
        </p>
      </Card>
    </div>
  );
}
