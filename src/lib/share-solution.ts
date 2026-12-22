export interface SharedSolution {
  title: string;
  steps: string[];
  results?: { label: string; value: string }[];
  inputs?: string[];
  verification: "verified" | "unverified";
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(text: string) {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

export function encodeSharedSolution(data: SharedSolution): string {
  return toBase64Url(encoder.encode(JSON.stringify(data)));
}

export function decodeSharedSolution(payload: string): SharedSolution | null {
  try {
    if (payload.length > 12000) return null;
    const parsed = JSON.parse(decoder.decode(fromBase64Url(payload))) as SharedSolution;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    if (Object.prototype.hasOwnProperty.call(parsed, "__proto__") || Object.prototype.hasOwnProperty.call(parsed, "prototype")) return null;
    if (typeof parsed.title !== "string" || !Array.isArray(parsed.steps)) return null;
    if (parsed.steps.length > 400) return null;
    return {
      title: parsed.title,
      steps: parsed.steps.map(String),
      results: Array.isArray(parsed.results) ? parsed.results : undefined,
      inputs: Array.isArray(parsed.inputs) ? parsed.inputs.map(String) : undefined,
      verification: parsed.verification === "verified" ? "verified" : "unverified",
    };
  } catch {
    return null;
  }
}

export function sharedSolutionUrl(data: SharedSolution, origin = window.location.origin) {
  return `${origin}/share#${encodeSharedSolution(data)}`;
}
