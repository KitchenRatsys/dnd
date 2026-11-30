/**
 * Dice expressions: "1d20+5", "2d6 + 1d4 - 1", "4d6kh3", "d8".
 * Terms are dice groups (NdM, optional kh/kl keep) or flat numbers.
 */
export interface DiceTerm {
  kind: 'dice';
  sign: 1 | -1;
  count: number;
  sides: number;
  keep?: { high: boolean; n: number };
}
export interface FlatTerm { kind: 'flat'; sign: 1 | -1; value: number }
export type Term = DiceTerm | FlatTerm;

export interface TermResult { term: Term; rolls: number[]; kept: number[]; total: number }
export interface RollResult { expr: string; terms: TermResult[]; total: number; natural?: number }

export type CritMode = 'double-dice' | 'double-total' | 'max-plus-roll';

const TERM = /([+-]?)\s*(?:(\d*)d(\d+)(?:k([hl])(\d+))?|(\d+))/gi;

export function parseDice(expr: string): Term[] {
  const src = expr.replace(/\s+/g, '');
  if (!src) throw new Error('Empty dice expression');
  const terms: Term[] = [];
  let consumed = 0;
  for (const m of src.matchAll(TERM)) {
    if (m.index !== consumed) throw new Error(`Can't read "${expr}"`);
    consumed += m[0].length;
    const sign = m[1] === '-' ? -1 : 1;
    if (m[6] !== undefined) {
      terms.push({ kind: 'flat', sign, value: Number(m[6]) });
    } else {
      const count = m[2] === '' ? 1 : Number(m[2]);
      const sides = Number(m[3]);
      if (count < 1 || count > 100 || sides < 1 || sides > 1000) throw new Error(`Dice out of range in "${expr}"`);
      const t: DiceTerm = { kind: 'dice', sign, count, sides };
      if (m[4]) t.keep = { high: m[4].toLowerCase() === 'h', n: Math.min(Number(m[5]), count) };
      terms.push(t);
    }
  }
  if (consumed !== src.length || terms.length === 0) throw new Error(`Can't read "${expr}"`);
  return terms;
}

export function isDiceExpr(expr: string): boolean {
  try {
    parseDice(expr);
    return true;
  } catch {
    return false;
  }
}

export type Rng = (sides: number) => number;
export const defaultRng: Rng = (sides) => {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / sides) * sides;
    do crypto.getRandomValues(buf); while (buf[0] >= limit);
    return (buf[0] % sides) + 1;
  }
  return Math.floor(Math.random() * sides) + 1;
};

function rollTerm(term: Term, rng: Rng, opts: { doubleDice?: boolean; maxFirst?: boolean }): TermResult {
  if (term.kind === 'flat') return { term, rolls: [], kept: [], total: term.sign * term.value };
  let rolls = Array.from({ length: term.count }, () => rng(term.sides));
  if (opts.maxFirst) rolls = [...Array(term.count).fill(term.sides), ...rolls];
  else if (opts.doubleDice) rolls = [...rolls, ...Array.from({ length: term.count }, () => rng(term.sides))];
  let kept = rolls;
  if (term.keep) {
    const sorted = [...rolls].sort((a, b) => (term.keep!.high ? b - a : a - b));
    kept = sorted.slice(0, term.keep.n);
  }
  return { term, rolls, kept, total: term.sign * kept.reduce((a, b) => a + b, 0) };
}

export function roll(expr: string, rng: Rng = defaultRng): RollResult {
  const terms = parseDice(expr).map((t) => rollTerm(t, rng, {}));
  const total = terms.reduce((a, t) => a + t.total, 0);
  const first = terms[0];
  const natural = terms.length && first.term.kind === 'dice' && first.term.sides === 20 && first.term.count === 1 ? first.kept[0] : undefined;
  return { expr, terms, total, natural };
}

/** Roll damage, applying the chosen critical-hit rule when crit is true. */
export function rollDamage(expr: string, crit: boolean, mode: CritMode, rng: Rng = defaultRng): RollResult {
  if (!crit) return roll(expr, rng);
  const parsed = parseDice(expr);
  let terms: TermResult[];
  if (mode === 'double-dice') terms = parsed.map((t) => rollTerm(t, rng, { doubleDice: true }));
  else if (mode === 'max-plus-roll') terms = parsed.map((t) => rollTerm(t, rng, { maxFirst: true }));
  else terms = parsed.map((t) => rollTerm(t, rng, {}));
  let total = terms.reduce((a, t) => a + t.total, 0);
  if (mode === 'double-total') total *= 2;
  return { expr, terms, total };
}

/** d20 roll with advantage/disadvantage. */
export type Adv = 'normal' | 'adv' | 'dis';
export function rollD20(bonus: number, adv: Adv = 'normal', rng: Rng = defaultRng): RollResult & { natural: number; dice: number[] } {
  const dice = adv === 'normal' ? [rng(20)] : [rng(20), rng(20)];
  const natural = adv === 'adv' ? Math.max(...dice) : adv === 'dis' ? Math.min(...dice) : dice[0];
  const expr = `1d20${bonus >= 0 ? '+' : ''}${bonus}`;
  const term: DiceTerm = { kind: 'dice', sign: 1, count: 1, sides: 20 };
  return {
    expr,
    natural,
    dice,
    total: natural + bonus,
    terms: [
      { term, rolls: dice, kept: [natural], total: natural },
      { term: { kind: 'flat', sign: bonus < 0 ? -1 : 1, value: Math.abs(bonus) }, rolls: [], kept: [], total: bonus },
    ],
  };
}

/** Average of an expression, rounded down (used for "average HP" and monster damage). */
export function average(expr: string): number {
  return Math.floor(
    parseDice(expr).reduce((a, t) => {
      if (t.kind === 'flat') return a + t.sign * t.value;
      const n = t.keep ? t.keep.n : t.count;
      return a + t.sign * n * ((t.sides + 1) / 2);
    }, 0),
  );
}

export function describe(r: RollResult): string {
  return r.terms
    .map((t, i) => {
      const sign = t.term.sign < 0 ? '−' : i === 0 ? '' : '+';
      if (t.term.kind === 'flat') return t.term.value ? `${sign} ${t.term.value}` : '';
      return `${sign} [${t.rolls.join(', ')}]`;
    })
    .filter(Boolean)
    .join(' ')
    .trim();
}

export const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
export const mod = (score: number) => Math.floor((score - 10) / 2);
