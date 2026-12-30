import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { AGREE_POINT } from "@/lib/app-notice";
import { TERMS_VERSION } from "@/lib/liability";

const STORAGE_KEY = "circuitsage.terms";

function alreadyAgreed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === TERMS_VERSION;
  } catch {
    return false;
  }
}

/** Shown once, at the top of the page, until the person continues. */
export default function TermsNotice() {
  const pathname = useLocation().pathname;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(!alreadyAgreed());
  }, []);

  // The Terms and Privacy pages stay clear so they can be read first.
  if (!open || pathname === "/terms" || pathname === "/privacy") return null;

  function agree() {
    try {
      window.localStorage.setItem(STORAGE_KEY, TERMS_VERSION);
    } catch {
      // Storage is blocked, so the notice comes back next time.
    }
    setOpen(false);
  }

  return (
    <section aria-label="Terms notice" className="border-b border-border bg-card print:hidden">
      <div className="container flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <p className="max-w-3xl text-sm leading-relaxed">
        By continuing you agree to the{" "}
        <Link to="/terms" className="text-primary underline">Terms</Link>
        . {AGREE_POINT}
      </p>
        <Button type="button" onClick={agree}>Continue</Button>
      </div>
    </section>
  );
}
