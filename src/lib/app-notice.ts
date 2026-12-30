import type { TermsSection } from "./liability";

export const APP_NOTICE: TermsSection = {
  heading: "For education only",
  paragraphs: [
    "Circuit Sage is for education only. Its results can be wrong, and it is not a substitute for review by a qualified engineer.",
    "Do not use it for safety-critical work or for live electrical work.",
  ],
};

/** The main point, shown where people first agree to the Terms. */
export const AGREE_POINT =
  "Circuit Sage is for education only, and its results can be wrong. Do not use it for safety-critical or live electrical work.";
