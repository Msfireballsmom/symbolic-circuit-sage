import { z } from 'zod';
import { formatQuantity } from './quantity';

/** Browser-local saved items. One validated module so every reader and writer agrees on the shape. */
export const SAVED_STORAGE_KEY = 'circuit-solver-saved-problems';
export const SAVED_TITLE_MAX = 100;
export const SAVED_TEXT_MAX = 4000;
export const SAVED_LIMIT = 200;

const dcComponentSchema = z.object({
  type: z.enum(['resistor', 'voltage_source', 'current_source']),
  value: z.number().finite(),
  nodeA: z.number().int().min(0),
  nodeB: z.number().int().min(0),
});
export type SavedDCComponent = z.infer<typeof dcComponentSchema>;

const savedSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(SAVED_TITLE_MAX),
  description: z.string().max(SAVED_TEXT_MAX),
  category: z.string().max(40).default('DC'),
  /** note = free text only; dc = a DC Nodal netlist; text = Snap & Solve problem text. */
  kind: z.enum(['note', 'dc', 'text']).default('note'),
  savedAt: z.string(),
  dcComponents: z.array(dcComponentSchema).min(1).max(100).optional(),
  problemText: z.string().min(1).max(SAVED_TEXT_MAX).optional(),
}).refine(p => p.kind !== 'dc' || !!p.dcComponents, 'A saved DC circuit needs its components')
  .refine(p => p.kind !== 'text' || !!p.problemText, 'A saved text problem needs its text');
export type SavedProblem = z.infer<typeof savedSchema>;

const UNIT = { resistor: 'Ω', voltage_source: 'V', current_source: 'A' } as const;
const PREFIX = { resistor: 'R', voltage_source: 'V', current_source: 'I' } as const;

/** The name shown for a component: its type letter and its place in the list, e.g. R2. */
export function componentName(type: SavedDCComponent['type'], index: number): string {
  return `${PREFIX[type]}${index + 1}`;
}

/**
 * Swaps the solver's internal names for the ones shown on the page: resistor_2 becomes R2,
 * n2 becomes node 2 (so a node voltage is never mistaken for a source called V2), gnd becomes ground.
 */
export function withComponentNames(text: string): string {
  return withNodeNames(text).replace(/\b(resistor|voltage_source|current_source)_(\d+)\b/g, (_, type: SavedDCComponent['type'], n: string) => `${PREFIX[type]}${n}`);
}

/** n2 becomes node 2 and gnd becomes ground. Used wherever solver text reaches the page. */
export function withNodeNames(text: string): string {
  return text.replace(/\b([Nn])ode n(\d+)\b/g, '$1ode $2').replace(/\bn(\d+)\b/g, 'node $1').replace(/\bgnd\b/g, 'ground');
}

/** Things worth a second look that do not stop the solve. */
export function componentWarnings(components: SavedDCComponent[]): string[] {
  return components.flatMap((c, i) => {
    const name = componentName(c.type, i);
    if (c.type === 'resistor' && c.value === 0) return [`${name} is 0 Ω, so it was treated as a plain wire joining node ${c.nodeA} and node ${c.nodeB}. Check that this is what you meant.`];
    if (c.type === 'current_source' && c.value < 0) return [`${name} is negative, so its ${formatQuantity(-c.value, 'A')} really flows out of node ${c.nodeA} and into node ${c.nodeB}, the reverse of the entered direction.`];
    return [];
  });
}

/** One line per component, in the same naming the DC Nodal sketch uses. */
export function describeDCComponents(components: SavedDCComponent[]): string[] {
  return components.map((c, i) => `${componentName(c.type, i)} = ${c.value} ${UNIT[c.type]}, node ${c.nodeA} → node ${c.nodeB}`);
}

/** Entries that do not validate are dropped rather than repaired or guessed. */
export function readSaved(): SavedProblem[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    const data: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(data)) return [];
    return data.flatMap(entry => {
      if (entry && String((entry as { id?: unknown }).id).startsWith('default-')) return [];
      const parsed = savedSchema.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

/** Returns false when the browser refuses the write (full or blocked storage). */
export function writeSaved(list: SavedProblem[]): boolean {
  try {
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch (error) {
    console.error('[Circuit Sage] saved problems could not be written:', error);
    return false;
  }
}

export type SaveOutcome = { ok: true; saved: SavedProblem } | { ok: false; reason: string };

/** Validates and stores one new item at the top of the list. */
export function addSaved(input: Omit<SavedProblem, 'id' | 'savedAt'>): SaveOutcome {
  const candidate = { ...input, title: input.title.trim(), id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, savedAt: new Date().toISOString() };
  const parsed = savedSchema.safeParse(candidate);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path[0];
    if (field === 'title') return { ok: false, reason: `Give it a name of 1–${SAVED_TITLE_MAX} characters.` };
    if (field === 'dcComponents') return { ok: false, reason: 'Every component needs a number for its value and whole-number nodes (0 or higher) before it can be saved.' };
    if (field === 'description' || field === 'problemText') return { ok: false, reason: `Text must be 1–${SAVED_TEXT_MAX} characters.` };
    return { ok: false, reason: issue.message };
  }
  const existing = readSaved();
  if (existing.length >= SAVED_LIMIT) return { ok: false, reason: `This browser already holds ${SAVED_LIMIT} saved items. Delete one first.` };
  if (!writeSaved([parsed.data, ...existing])) return { ok: false, reason: 'Browser storage is full or blocked, so nothing was saved. Free some space or leave private browsing and try again.' };
  return { ok: true, saved: parsed.data };
}

export const SAVED_BACKUP_FORMAT = 'circuit-sage-saved-backup';

/** JSON backup of every saved item in this browser. */
export function exportSavedBackup(list: SavedProblem[] = readSaved()): string {
  return JSON.stringify({ format: SAVED_BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), items: list }, null, 2);
}

export type ImportOutcome = { ok: true; added: number; skipped: number; invalid: number } | { ok: false; reason: string };

/** Merge a backup file into this browser. Existing items (same id) are kept as they are. */
export function importSavedBackup(text: string): ImportOutcome {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'That file is not a Circuit Sage backup (it is not valid JSON).' };
  }
  const items = Array.isArray(data) ? data
    : data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items) ? (data as { items: unknown[] }).items
    : null;
  if (!items) return { ok: false, reason: 'That file is not a Circuit Sage backup (no saved items found).' };
  const existing = readSaved();
  const ids = new Set(existing.map(p => p.id));
  const added: SavedProblem[] = [];
  let skipped = 0, invalid = 0;
  for (const entry of items) {
    const parsed = savedSchema.safeParse(entry);
    if (!parsed.success) { invalid++; continue; }
    if (ids.has(parsed.data.id)) { skipped++; continue; }
    ids.add(parsed.data.id);
    added.push(parsed.data);
  }
  if (existing.length + added.length > SAVED_LIMIT) return { ok: false, reason: `Importing would exceed the limit of ${SAVED_LIMIT} saved items. Delete some first.` };
  if (added.length && !writeSaved([...added, ...existing])) return { ok: false, reason: 'Browser storage is full or blocked, so nothing was imported.' };
  return { ok: true, added: added.length, skipped, invalid };
}
