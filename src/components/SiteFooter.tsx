import { Link } from 'react-router-dom';
import { COPYRIGHT_LINE, SITE_NAME, SOLVER_PATH } from '@/lib/site-config';

export default function SiteFooter() {
  return (
    <footer className="border-t border-border py-6 mt-8">
      <div className="container px-4 flex flex-col gap-4 text-xs text-muted-foreground">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span>{SITE_NAME} — verified circuit analysis for students</span>
          <nav aria-label="Site information" className="flex flex-wrap gap-5">
            <Link to={SOLVER_PATH} className="hover:text-primary focus-visible:underline">Solvers</Link>
            <Link to="/tools" className="hover:text-primary focus-visible:underline">Free tools</Link>
            <Link to="/guides" className="hover:text-primary focus-visible:underline">Guides</Link>
            <Link to="/referrals" className="hover:text-primary focus-visible:underline">Invite classmates</Link>
            <Link to="/contact" className="hover:text-primary focus-visible:underline">Contact</Link>
            <Link to="/privacy" className="hover:text-primary focus-visible:underline">Privacy</Link>
            <Link to="/terms" className="hover:text-primary focus-visible:underline">Terms</Link>
          </nav>
        </div>
        <p>{COPYRIGHT_LINE}</p>
      </div>
    </footer>
  );
}
