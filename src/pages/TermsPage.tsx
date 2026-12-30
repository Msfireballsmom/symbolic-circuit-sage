import PublicPage from '@/components/PublicPage';
import { APP_NOTICE } from '@/lib/app-notice';
import { SHARED_TERMS, TERMS_UPDATED, type TermsSection } from '@/lib/liability';
import { SITE_NAME } from '@/lib/site-config';

function section({ heading, paragraphs }: TermsSection) {
  return (
    <section key={heading} className="space-y-2">
      <h3 className="text-base font-semibold text-foreground">{heading}</h3>
      {paragraphs.map((text) => <p key={text}>{text}</p>)}
    </section>
  );
}

export default function TermsPage() {
  return (
    <PublicPage title="Terms of Use" updated={TERMS_UPDATED}>
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">A study aid, not a substitute for your work</h3>
        <p>{SITE_NAME} is a study aid. Check results against your own work and follow your school’s academic-integrity rules.</p>
        <p>Certified answers are shown only inside the tested scope and are withheld otherwise. Tested scope is not full course coverage, and no tool is error-free.</p>
      </section>
      {section(APP_NOTICE)}
      {SHARED_TERMS.map(section)}
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">Responsible use and changes</h3>
        <p>Do not misuse the service, including scraping it, attacking it, or attempting to disrupt it or access information without permission.</p>
        <p>These terms may change. The last-updated date above indicates the current version.</p>
        <p>{SITE_NAME} is operated by Autodration LLC, Michigan.</p>
      </section>
    </PublicPage>
  );
}