import { useState } from 'react';
import { Link } from 'react-router-dom';
import PublicPage from '@/components/PublicPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { SUPPORT_EMAIL } from '@/lib/site-config';
import { errorMessage } from '@/lib/utils';

export default function AccountPage() {
  const { user, profile, isAdmin, isTestMode, loading, dailySolves, signOut, deleteAccount } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const leave = async () => {
    setError('');
    try { await signOut(); } catch (e) { setError(errorMessage(e)); }
  };
  const remove = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    const result = await deleteAccount(password);
    setBusy(false);
    setPassword('');
    if (result.error) setError(result.error.message);
    else setDeleted(true);
  };

  if (loading) return <PublicPage title="Your account"><p role="status">Loading…</p></PublicPage>;
  const email = <a className="text-primary hover:underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
  if (!user || isTestMode) return (
    <PublicPage title="Your account">
      {deleted && <p role="status" className="text-foreground">Your account and everything saved in it are deleted.</p>}
      <p><Link to="/login" className="text-primary hover:underline">Sign in</Link> to see or delete your account. The solvers work without one.</p>
      <p>Cannot sign in? Email {email} from the address on the account and we will reset it or delete it.</p>
    </PublicPage>
  );

  return (
    <PublicPage title="Your account">
      <section className="space-y-3">
        {profile?.full_name && <p>Name: <span className="text-foreground">{profile.full_name}</span></p>}
        <p>Email: <span className="text-foreground">{profile?.email}</span></p>
        <p>Solves today: <span className="text-foreground">{dailySolves}</span></p>
        {isAdmin && <p><Link to="/admin" className="text-primary hover:underline">Administrator tools</Link></p>}
        <Button variant="outline" onClick={() => void leave()}>Sign out</Button>
      </section>
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Delete your account</h2>
        <p>This removes your sign-in, name, saved problems and history straight away. It cannot be undone. Export a backup from the Saved tab first if you want a copy.</p>
        <form className="max-w-sm space-y-3" onSubmit={e => void remove(e)}>
          <div className="space-y-1.5">
            <Label htmlFor="delete-password">Your password</Label>
            <Input id="delete-password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          <Button type="submit" variant="destructive" disabled={busy}>{busy ? 'Deleting…' : 'Delete my account'}</Button>
        </form>
        <p>To change your password, email {email} from the address on the account.</p>
      </section>
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </PublicPage>
  );
}
