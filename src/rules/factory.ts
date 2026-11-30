import { ABILITIES, type Ability } from '../content/types';
import type { Character, ClassLevel, LevelRecord } from '../types';
import { uid } from '../lib/id';
import { avgHp, type ContentLookup } from './character';
import { CHAR_COLORS } from './tables';
import { defaultRng } from '../lib/dice';

export function blankCharacter(name = 'New character', draft = true): Character {
  const now = Date.now();
  return {
    id: uid('c_'),
    name,
    createdAt: now,
    updatedAt: now,
    draft,
    wizardStep: draft ? 0 : undefined,
    color: CHAR_COLORS[Math.floor(Math.random() * CHAR_COLORS.length)],
    classes: [],
    levels: [],
    abilities: { method: 'standard', base: Object.fromEntries(ABILITIES.map((a) => [a, 10])) as Record<Ability, number> },
    saves: [],
    skills: [],
    expertise: [],
    languages: '',
    proficiencies: '',
    feats: [],
    features: [],
    spells: [],
    inventory: [],
    coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    notes: '',
    overrides: {},
    resources: [],
  };
}

/**
 * Rebuild level records to match the class list. Keeps HP and ASI choices already recorded for
 * the same class level; new levels get average HP (first character level gets the max die).
 */
export function syncLevels(c: Character, L: ContentLookup, method: 'avg' | 'roll' = 'avg'): LevelRecord[] {
  const out: LevelRecord[] = [];
  c.classes.forEach((x, ci) => {
    const die = L.cls(x.name)?.hitDie ?? 8;
    for (let lv = 1; lv <= x.level; lv++) {
      const existing = c.levels.find((l) => l.className === x.name && l.classLevel === lv);
      if (existing) {
        out.push(existing);
        continue;
      }
      const first = ci === 0 && lv === 1;
      out.push({
        className: x.name,
        classLevel: lv,
        hp: first ? die : method === 'roll' ? defaultRng(die) : avgHp(die),
        hpMethod: first ? 'max' : method,
      });
    }
  });
  // First character level is always the max die of the starting class.
  if (out[0] && out[0].classLevel === 1) {
    const die = L.cls(out[0].className)?.hitDie ?? 8;
    out[0] = { ...out[0], hp: out[0].hpMethod === 'set' ? out[0].hp : die, hpMethod: out[0].hpMethod === 'set' ? 'set' : 'max' };
  }
  return out;
}

/** Saving throws come from the first class only. */
export function savesFor(classes: ClassLevel[], L: ContentLookup): Ability[] {
  return classes[0] ? L.cls(classes[0].name)?.savingThrows ?? [] : [];
}

/** ASI levels this character has reached, as [className, classLevel]. */
export function asiSlots(c: Character, L: ContentLookup): [string, number][] {
  const out: [string, number][] = [];
  for (const x of c.classes) for (const lv of L.cls(x.name)?.asiLevels ?? []) if (lv <= x.level) out.push([x.name, lv]);
  return out;
}

export function touch(c: Character): Character {
  return { ...c, updatedAt: Date.now() };
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
}

export function summary(c: Character): string {
  const cls = c.classes.map((x) => `${x.name} ${x.level}`).join(' / ');
  const race = c.race ? (c.race.subrace ?? c.race.name) : '';
  return [race, cls].filter(Boolean).join(' ') || 'No class yet';
}
