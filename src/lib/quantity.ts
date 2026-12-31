/** Strict case-sensitive SI parsing. A bare number uses the field's named unit. */
export function parseQuantity(text: string, unit: string): number {
  const match = text.trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*([GMkmunpμµ]?)([A-Za-zΩω]*)$/);
  if (!match) throw new Error(`Invalid ${unit || 'dimensionless'} quantity: ${text || 'missing value'}`);
  const [, number, prefix, suffix] = match;
  const aliases: Record<string, string[]> = { Ω: ['Ω', 'ω', 'ohm', 'ohms'], V: ['V'], A: ['A'], F: ['F'], H: ['H'], s: ['s'], Hz: ['Hz'], W: ['W'] };
  if (suffix && !(aliases[unit] ?? [unit]).includes(suffix)) throw new Error(`Expected ${unit || 'dimensionless'}, received ${suffix}.`);
  const multipliers: Record<string, number> = { '': 1, G: 1e9, M: 1e6, k: 1e3, m: 1e-3, u: 1e-6, μ: 1e-6, µ: 1e-6, n: 1e-9, p: 1e-12 };
  const value = Number(number) * multipliers[prefix];
  if (!Number.isFinite(value)) throw new Error('Quantity must be finite.');
  return value;
}

export interface FieldRule {
  /** Field name shown in error messages, e.g. "Frequency (Hz)". */
  label: string;
  /** Unit passed to parseQuantity ('' for dimensionless). */
  unit: string;
  /** Reject values below zero (resistances, inductances, capacitances, frequencies, times). */
  positive?: boolean;
  /** Allow exactly zero (e.g. L = 0 or C = 0 in AC means "omit this element"). */
  allowZero?: boolean;
}

/**
 * Parse one labelled solver field. Accepts SI prefixes (k, M, m, u, µ, n, p, G)
 * and an optional unit suffix. Errors name the field and say what is wrong.
 */
export function parseField(text: string | number, rule: FieldRule): number {
  const raw = String(text ?? '').trim();
  if (!raw) throw new Error(`${rule.label} is empty. Enter a number${rule.unit ? ` in ${rule.unit}` : ''}, for example 1k, 4.7u or 159n.`);
  let value: number;
  try {
    value = parseQuantity(raw, rule.unit);
  } catch {
    throw new Error(`${rule.label}: “${raw}” is not a number I can read. Use digits with an optional prefix (k, M, m, u, µ, n, p)${rule.unit ? ` and unit ${rule.unit}` : ''}, for example 1k, 4.7u or 159n.`);
  }
  if (rule.positive) {
    if (value < 0) throw new Error(`${rule.label} is ${raw}. Enter a ${rule.allowZero ? 'zero or positive' : 'positive'} value; negative ${rule.label.replace(/\s*\(.*\)\s*$/, '')} is not physical here.`);
    if (value === 0 && !rule.allowZero) throw new Error(`${rule.label} is 0. Enter a value greater than zero.`);
  }
  return value;
}

/**
 * Display helper: at most six significant figures, no padded zeros, and scientific
 * notation outside 1e-3…1e6 so a small nonzero value is never shown as 0.0000.
 */
export function formatQuantity(value: number, unit = ''): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const text = abs !== 0 && (abs < 1e-3 || abs >= 1e6)
    ? value.toExponential(5).replace(/\.?0+e/, 'e')
    : String(Number(value.toPrecision(6)));
  return unit ? `${text} ${unit}` : text;
}

const ENG_PREFIXES: [number, string][] = [
  [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'],
];

/**
 * Engineering-notation display with SI prefixes and up to `sig` significant figures:
 * 0.004 A → "4 mA", 0.02498 W → "24.98 mW", 8 → "8 V". Values below 1e-12 keep
 * scientific notation; exact zero is "0".
 */
export function formatEngineering(value: number, unit = '', sig = 4): string {
  if (!Number.isFinite(value)) return '—';
  const suffix = unit ? ` ${unit}` : '';
  if (value === 0) return `0${suffix}`;
  const abs = Math.abs(value);
  if (abs < 1e-12 || abs >= 1e12) return `${Number(value.toPrecision(sig)).toExponential(sig - 1).replace(/\.?0+e/, 'e')}${suffix}`;
  const [scale, prefix] = ENG_PREFIXES.find(([s]) => abs >= s * (1 - 1e-12)) ?? [1e-12, 'p'];
  const scaled = value / scale;
  const text = String(Number(scaled.toPrecision(sig)));
  return `${text} ${prefix}${unit}`.replace(/\s+$/, '');
}

/**
 * Join signed terms without "+ -" or "+ -": signedTerm(-5.77, 'sin(t)') → "- 5.77sin(t)".
 * Returns an empty string for a zero coefficient when skipZero is set.
 */
export function signedTerm(value: number, body: string, digits = 4, skipZero = false): string {
  if (skipZero && Math.abs(value) < 5e-5) return '';
  return `${value < 0 ? '- ' : '+ '}${Math.abs(value).toFixed(digits)}${body}`;
}
