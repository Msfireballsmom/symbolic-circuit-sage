import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import BenchmarkPanel from '@/components/BenchmarkPanel';
import ET310Coverage from '@/components/ET310Coverage';

export default function AdminPage() {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  if (loading) return <p role="status" className="p-6 text-muted-foreground">Loading…</p>;
  if (!user || !isAdmin) return <main className="container py-12 space-y-4">
    <h1 className="text-xl font-semibold text-foreground">Admin Access Required</h1>
    <p className="text-muted-foreground">A real signed-in administrator account is required. Test personas cannot grant administrator access.</p>
    <Button variant="outline" onClick={() => navigate(user ? '/' : '/login')}>{user ? 'Back to App' : 'Sign In'}</Button>
  </main>;
  return <main className="container py-8 space-y-6">
    <Button variant="outline" onClick={() => navigate('/')}>Back to App</Button>
    <h1 className="text-xl font-semibold text-foreground">Administrator tools</h1>
    <BenchmarkPanel />
    <ET310Coverage />
  </main>;
}
