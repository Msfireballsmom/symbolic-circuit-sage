import { Link } from 'react-router-dom';
import PublicPage from '@/components/PublicPage';
import { SITE_NAME } from '@/lib/site-config';

export default function PrivacyPage() {
  return (
    <PublicPage title="Privacy" updated="January 1, 2027">
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">Without an account</h3>
        <p>You do not need an account. The solvers run in your browser; the problems you type or load from a text file are not sent to our servers.</p>
        <p>Saved problems are kept only in this browser’s local storage. You can delete them from the Saved tab or by clearing this site’s data in your browser.</p>
      </section>
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">With an account</h3>
        <p>We keep your email address, your name if you give one, your password as a one-way hash, the problems you save, and how many problems you solve each day. We count photo readings by the hour to enforce limits. Cloudflare stores this data for us.</p>
        <p>A cookie keeps you signed in for up to 30 days. It is used for nothing else. To slow down password guessing, we keep scrambled codes made from IP and email addresses, usually for about a day.</p>
        <p>You can delete your account, and everything in it, on the <Link to="/account" className="text-primary hover:underline">Account page</Link>. Cloudflare’s short-term recovery copies expire on their own, within 30 days at most.</p>
      </section>
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">Photos</h3>
        <p>If you choose to read a photo, a smaller copy and any notes you typed with it go to Cloudflare’s AI service to be turned into a circuit. We do not keep the photo. Leave names and other personal details out of the picture.</p>
      </section>
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">Visits and hosting</h3>
        <p>We do not run visitor analytics on circuitsage.autodration.com.</p>
        <p>Cloudflare hosts the site and may keep standard server logs, such as IP addresses and request times. Fonts are loaded from Google Fonts; Google receives the font request, including your IP address and browser information.</p>
      </section>
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">Other information</h3>
        <p>There are no ads, and we do not sell your data. If you email support, your email provider and ours handle the message and the details you choose to include.</p>
        <p>Questions about privacy? Visit <Link to="/contact" className="text-primary hover:underline">Contact & Support</Link>.</p>
        <p>{SITE_NAME} is operated by Autodration LLC, Michigan.</p>
      </section>
    </PublicPage>
  );
}