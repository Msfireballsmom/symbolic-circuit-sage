import { useMemo } from "react";
import { Link } from "react-router-dom";
import PublicPage from "@/components/PublicPage";
import SeoHead from "@/components/SeoHead";
import { decodeSharedSolution } from "@/lib/share-solution";
import { SOLVER_PATH } from "@/lib/site-config";

export default function SharePage() {
  const shared = useMemo(() => {
    const hash = window.location.hash.replace(/^#/, "");
    return hash ? decodeSharedSolution(hash) : null;
  }, []);

  return (
    <>
      <SeoHead
        title="Shared solution"
        description="A step-by-step circuit solution shared from Circuit Sage."
        path="/share"
      />
      <PublicPage title="Shared solution">
        {!shared ? (
          <p>This share link is missing or damaged. Open the <Link to={SOLVER_PATH} className="text-primary hover:underline">solvers</Link> and share a finished result.</p>
        ) : (
          <article className="space-y-4">
            <p className="text-xs uppercase tracking-wide text-primary">Solved with Circuit Sage</p>
            <h3 className="text-lg font-semibold text-foreground">{shared.title}</h3>
            <p>Status: {shared.verification === "verified" ? "Verified" : "Unverified"}</p>
            {shared.inputs?.length ? (
              <section>
                <h4 className="font-semibold text-foreground">Inputs used</h4>
                {shared.inputs.map(line => <p key={line} className="font-mono text-xs">{line}</p>)}
              </section>
            ) : null}
            {shared.results?.length ? (
              <section>
                <h4 className="font-semibold text-foreground">Results</h4>
                <ul className="font-mono text-xs space-y-1">
                  {shared.results.map(row => <li key={row.label}>{row.label}: {row.value}</li>)}
                </ul>
              </section>
            ) : null}
            <section>
              <h4 className="font-semibold text-foreground">Steps</h4>
              {shared.steps.map((step, index) => <p key={`${index}-${step}`} className="font-mono text-xs">{step}</p>)}
            </section>
            <p className="text-xs">Solved with Circuit Sage — check the steps against your own work.</p>
          </article>
        )}
      </PublicPage>
    </>
  );
}
