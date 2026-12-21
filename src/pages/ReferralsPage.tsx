import { useMemo, useState } from "react";
import PublicPage from "@/components/PublicPage";
import SeoHead from "@/components/SeoHead";
import { Button } from "@/components/ui/button";
import { SOLVER_PATH } from "@/lib/site-config";

const REF_KEY = "circuit-sage-referral";

function referralCode() {
  const existing = localStorage.getItem(REF_KEY);
  if (existing) return existing;
  const created = Math.random().toString(36).slice(2, 8);
  localStorage.setItem(REF_KEY, created);
  return created;
}

export default function ReferralsPage() {
  const code = useMemo(() => referralCode(), []);
  const link = `${window.location.origin}${SOLVER_PATH}?ref=${code}`;
  const [copied, setCopied] = useState(false);

  return (
    <>
      <SeoHead
        title="Invite classmates"
        description="Share Circuit Sage with classmates. The invite link opens the free verified solvers."
        path="/referrals"
      />
      <PublicPage title="Invite classmates">
        <p>Send this link to a classmate. It opens the free solvers. No account is required, and the invite code stays in this browser.</p>
        <p className="font-mono text-foreground break-all">{link}</p>
        <Button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy invite link"}
        </Button>
      </PublicPage>
    </>
  );
}
