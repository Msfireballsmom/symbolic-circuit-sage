import { z } from 'zod';

/** The shape of a saved item, shared by the browser and the Worker so both accept the same things. */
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

export const savedSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().trim().min(1).max(SAVED_TITLE_MAX),
  description: z.string().max(SAVED_TEXT_MAX),
  category: z.string().max(40).default('DC'),
  /** note = free text only; dc = a DC Nodal netlist; text = Snap & Solve problem text. */
  kind: z.enum(['note', 'dc', 'text']).default('note'),
  savedAt: z.string().max(40),
  dcComponents: z.array(dcComponentSchema).min(1).max(100).optional(),
  problemText: z.string().min(1).max(SAVED_TEXT_MAX).optional(),
}).refine(p => p.kind !== 'dc' || !!p.dcComponents, 'A saved DC circuit needs its components')
  .refine(p => p.kind !== 'text' || !!p.problemText, 'A saved text problem needs its text');
export type SavedProblem = z.infer<typeof savedSchema>;
