export const MAX_PROBLEM_CHARS = 8000;
export const MAX_SHARE_CHARS = 12000;
export const MAX_COMPONENTS = 40;

const POLLUTION_KEYS = new Set(["__proto__", "prototype", "constructor"]);

export function rejectOversizedText(text: string, limit = MAX_PROBLEM_CHARS) {
  if (typeof text !== "string") throw new Error("Problem text must be a string.");
  if (text.length > limit) throw new Error(`Input exceeds ${limit} characters. Shorten the problem and try again.`);
  return text;
}

export function hasPrototypePollution(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== "object") return false;
  for (const key of Object.keys(value as object)) {
    if (POLLUTION_KEYS.has(key)) return true;
    if (hasPrototypePollution((value as Record<string, unknown>)[key], depth + 1)) return true;
  }
  return false;
}

export function safeJsonParse(text: string): unknown {
  const parsed = JSON.parse(text) as unknown;
  if (hasPrototypePollution(parsed)) throw new Error("Rejected unsafe object keys.");
  return parsed;
}

/** Homework hyphenation: 12-V, 1-kΩ, 10-µF. Bounded replacements only. */
export function normalizeHomeworkText(text: string) {
  return text
    .replace(/(\d)\s*-\s*(V|A|W|F|H|Hz)\b/gi, "$1 $2")
    .replace(/(\d)\s*-\s*([kKmMuµμnNpP]?)\s*(Ω|ohms?|F|H)/g, "$1 $2$3");
}
