import { ABILITIES, ABILITY_NAMES, type Ability, type ClassDef, type Spell } from '../content/types';
import type { Character } from '../types';
import type { Entry } from '../content/registry';
import { asiSlots } from './factory';
import type { ContentLookup } from './character';

/** Highest spell level a class can cast at a given class level, ignoring other classes. 0 = none yet. */
export function classMaxSpellLevel(def: ClassDef | undefined, level: number): number {
  const sc = def?.spellcasting;
  if (!sc) return 0;
  switch (sc.progression) {
    case 'full': return Math.min(9, Math.ceil(level / 2));
    case 'half': return level < 2 ? 0 : Math.min(5, Math.floor((level - 1) / 4) + 1);
    case 'third': return level < 3 ? 0 : Math.min(4, Math.floor((level - 1) / 6) + 1);
    // From level 11, Mystic Arcanum grants one spell each of 6th to 9th level.
    case 'pact': return level >= 11 ? Math.min(9, Math.floor((level + 1) / 2)) : sc.pactSlots?.[level - 1]?.level ?? 0;
  }
}

/** A class's spells grouped by level, lowest first. */
export function classSpells(entries: Entry[], className: string, query = ''): [number, Entry<'spells'>[]][] {
  const q = query.trim().toLowerCase();
  const by = new Map<number, Entry<'spells'>[]>();
  for (const e of entries as Entry<'spells'>[]) {
    if (e.kind !== 'spells') continue;
    const s = e.data as Spell;
    if (!s.classes.some((n) => n.toLowerCase() === className.toLowerCase())) continue;
    if (q && !e.displayName.toLowerCase().includes(q)) continue;
    by.set(s.level, [...(by.get(s.level) ?? []), e]);
  }
  return [...by].sort(([a], [b]) => a - b);
}

/**
 * Whether ability scores meet a feat's prerequisite text, e.g. "STR 13" or "Intelligence or Wisdom 13".
 * Undefined when the text names something that can't be checked, such as "Proficiency with heavy armor".
 */
export function meetsPrerequisite(text: string | undefined, scores: Record<Ability, number>): boolean | undefined {
  if (!text?.trim()) return true;
  let rest = text;
  const named: Ability[] = [];
  for (const a of ABILITIES) {
    const re = new RegExp(`\\b(${a}|${ABILITY_NAMES[a]})\\b`, 'gi');
    if (re.test(rest)) named.push(a);
    rest = rest.replace(re, '');
  }
  const mins = rest.match(/\d+/g) ?? [];
  const leftover = rest.replace(/\d+|\b(or|and|higher|a|an|of|at|least|score|minimum)\b|[^a-z]/gi, '');
  if (!named.length || mins.length !== 1 || leftover) return undefined;
  const min = Number(mins[0]);
  return /\bor\b(?!\s+higher)/i.test(text) ? named.some((a) => scores[a] >= min) : named.every((a) => scores[a] >= min);
}

export interface ChosenFeat { id: string; name: string; text?: string; from?: string; slot?: { className: string; classLevel: number } }

/** Every feat the character has: those taken at level-ups and those added directly. */
export function chosenFeats(c: Character): ChosenFeat[] {
  return [
    ...c.levels.flatMap((l) => (l.asi?.kind === 'feat'
      ? [{ id: `${l.className}${l.classLevel}`, name: l.asi.feat, text: l.asi.text, from: `${l.className} ${l.classLevel}`, slot: { className: l.className, classLevel: l.classLevel } }]
      : [])),
    ...c.feats.map((f) => ({ id: f.id, name: f.name, text: f.text })),
  ];
}

/** Ability score improvement levels the player has reached but not used yet. */
export function openAsiSlots(c: Character, L: ContentLookup): { className: string; classLevel: number }[] {
  return asiSlots(c, L)
    .map(([className, classLevel]) => ({ className, classLevel }))
    .filter((s) => c.levels.some((l) => {
      if (l.className !== s.className || l.classLevel !== s.classLevel) return false;
      return !l.asi || (l.asi.kind === 'asi' && !Object.values(l.asi.bonuses).some(Boolean));
    }));
}

/** Take a feat, using the first open improvement if there is one. */
export function takeFeat(c: Character, L: ContentLookup, feat: { id: string; name: string; text: string; source?: string }): { patch: Partial<Character>; usedSlot?: string } {
  const slot = openAsiSlots(c, L)[0];
  if (!slot) return { patch: { feats: [...c.feats, feat] } };
  return {
    patch: { levels: c.levels.map((l) => (l.className === slot.className && l.classLevel === slot.classLevel ? { ...l, asi: { kind: 'feat', feat: feat.name, text: feat.text } } : l)) },
    usedSlot: `${slot.className} ${slot.classLevel}`,
  };
}

export function dropFeat(c: Character, f: ChosenFeat): Partial<Character> {
  if (f.slot) return { levels: c.levels.map((l) => (l.className === f.slot!.className && l.classLevel === f.slot!.classLevel ? { ...l, asi: undefined } : l)) };
  return { feats: c.feats.filter((x) => x.id !== f.id) };
}
