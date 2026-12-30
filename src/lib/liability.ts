/**
 * Liability wording shared by every Autodration LLC app.
 * This file is identical in each app. Change it in all of them together.
 */
export const TERMS_VERSION = "2026-12-30";
export const TERMS_UPDATED = "December 30, 2026";

export type TermsSection = { heading: string; paragraphs: string[] };

export const SHARED_TERMS: TermsSection[] = [
  {
    heading: "Agreement",
    paragraphs: [
      "These terms are an agreement between you and Autodration LLC. By using the app, you agree to them. If you do not agree, do not use the app.",
    ],
  },
  {
    heading: "No warranties",
    paragraphs: [
      "The app is provided “as is” and “as available”, without warranties of any kind, express or implied. This includes any implied warranties of merchantability, fitness for a particular purpose, accuracy, and non-infringement.",
      "Autodration LLC does not promise that the app will be uninterrupted, secure, or free of errors, or that any result is correct.",
    ],
  },
  {
    heading: "Limits on liability",
    paragraphs: [
      "Autodration LLC is not liable for any indirect, incidental, consequential, or punitive damages, or for lost data or lost profits, arising from the app or these terms, even if it was told they were possible.",
      "Autodration LLC’s total liability for all claims about the app or these terms is limited to the greater of the fees you paid for the app in the 12 months before the claim arose, or 50 US dollars.",
    ],
  },
  {
    heading: "Your data and decisions",
    paragraphs: [
      "You are responsible for the information you put in the app, for keeping your own backups, and for the decisions you make. Check every result yourself before you rely on it.",
    ],
  },
  {
    heading: "Indemnity",
    paragraphs: [
      "You agree to defend and indemnify Autodration LLC against claims, losses, and costs, including reasonable attorney fees, that arise from your use of the app, the material you put in it, or your breach of these terms or of the law.",
    ],
  },
  {
    heading: "Michigan law and courts",
    paragraphs: [
      "Michigan law governs these terms, without regard to its conflict-of-laws rules. Any dispute must be brought in the state or federal courts located in Michigan, and you agree to their jurisdiction.",
    ],
  },
  {
    heading: "As far as the law allows",
    paragraphs: [
      "These limits apply to the fullest extent the law allows. Some places do not allow some of them, so parts may not apply to you. Nothing here limits a right or a liability that the law says cannot be limited. If one part cannot be enforced, the rest still applies.",
    ],
  },
];
