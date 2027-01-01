import { Link } from 'react-router-dom';
import PublicPage from '@/components/PublicPage';
import { SITE_NAME } from '@/lib/site-config';

export default function PrivacyPage() {
  return (
    <PublicPage title="Privacy" updated="January 1, 2027">
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">Your problems stay in your browser</h3>
        <p>No account or sign-in is needed right now. The solvers run in your browser; the problems you type or load from a text file are not sent to our servers.</p>
        <p>Saved problems are kept only in this browser’s local storage. You can delete them from the Saved tab or by clearing this site’s data in your browser. They are not synchronized to a server.</p>
      </section>
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">Visits and hosting</h3>
        <p>We do not run visitor analytics on circuitsage.autodration.com.</p>
        <p>Cloudflare hosts the site and may keep standard server logs, such as IP addresses and request times. Fonts are loaded from Google Fonts; Google receives the font request, including your IP address and browser information.</p>
      </section>
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">Other information</h3>
        <p>Sign-in is turned off, and no account service is connected to this site.</p>
        <p>There are no ads, and we do not sell your data. If you email support, your email provider and ours handle the message and the details you choose to include.</p>
        <p>Questions about privacy? Visit <Link to="/contact" className="text-primary hover:underline">Contact & Support</Link>.</p>
        <p>{SITE_NAME} is operated by Autodration LLC, Michigan.</p>
      </section>
    </PublicPage>
  );
}