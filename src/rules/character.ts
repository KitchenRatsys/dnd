import { ABILITIES, type Ability, type ClassDef, type Race, type Subclass, type Background } from '../content/types';
import type { Character } from '../types';
import { FULL_CASTER_SLOTS, SKILLS } from './tables';

export interface ContentLookup {
  cls(name: string): ClassDef | undefined;
  race(name: string): Race | undefined;
  subclass(className: string, name: string): Subclass | undefined;
  background(name: string): Background | undefined;
}

export interface Stat {
  key: string;
  label: string;
  value: number;
  calc: number;
  parts: [string, number][];
  overridden: boolean;
  note?: string;
}

export const mod = (score: number) => Math.floor((score - 10) / 2);
export const profBonus = (level: number) => Math.ceil(Math.max(1, level) / 4) + 1;
export const totalLevel = (c: Pick<Character, 'classes'>) => c.classes.reduce((a, x) => a + x.level, 0);

function stat(c: Character, key: string, label: string, parts: [string, number][], note?: string): Stat {
  const calc = parts.reduce((a, [, v]) => a + v, 0);
  const o = c.overrides[key];
  return { key, label, value: o ?? calc, calc, parts, overridden: o !== undefined, note };
}

/** Racial bonuses: race + subrace + player-chosen (e.g. half-elf). */
export function racialBonuses(c: Character, L: ContentLookup): Record<Ability, number> {
  const out = Object.fromEntries(ABILITIES.map((a) => [a, 0])) as Record<Ability, number>;
  if (!c.race) return out;
  const r = L.race(c.race.name);
  const sub = r?.subraces?.find((s) => s.name === c.race?.subrace);
  for (const src of [r?.abilityBonuses, sub?.abilityBonuses, c.race.chosen]) for (const [k, v] of Object.entries(src ?? {})) out[k as Ability] += v ?? 0;
  return out;
}

export function asiBonuses(c: Character): Record<Ability, number> {
  const out = Object.fromEntries(ABILITIES.map((a) => [a, 0])) as Record<Ability, number>;
  for (const l of c.levels) if (l.asi?.kind === 'asi') for (const [k, v] of Object.entries(l.asi.bonuses)) out[k as Ability] += v ?? 0;
  return out;
}

/** Multiclass prerequisite check. Returns a warning string or null. Never blocks. */
export function multiclassWarning(cls: ClassDef | undefined, scores: Record<Ability, number>): string | null {
  const mc = cls?.multiclass;
  if (!cls || !mc || mc.abilities.length === 0) return null;
  const ok = mc.any ? mc.abilities.some((a) => scores[a] >= mc.min) : mc.abilities.every((a) => scores[a] >= mc.min);
  if (ok) return null;
  const need = mc.abilities.map((a) => a.toUpperCase()).join(mc.any ? ' or ' : ' and ');
  return `${cls.name} multiclassing needs ${need} ${mc.min}+.`;
}

export interface CasterInfo {
  className: string;
  ability: Ability;
  dc: Stat;
  attack: Stat;
  prepares: boolean;
  cantrips?: number;
  known?: number;
  preparedMax?: number;
}

export interface Derived {
  level: number;
  prof: Stat;
  scores: Record<Ability, Stat>;
  mods: Record<Ability, number>;
  saves: Record<Ability, Stat & { proficient: boolean }>;
  skills: (Stat & { ability: Ability; proficient: boolean; expertise: boolean })[];
  ac: Stat;
  maxHp: Stat;
  initiative: Stat;
  speed: Stat;
  passive: Stat;
  hitDice: { die: number; count: number; className: string }[];
  casters: CasterInfo[];
  slots: number[]; // slots for spell levels 1..9 (index 0 = 1st)
  pact?: { count: number; level: number };
  resources: { name: string; max: number; recharge: 'short' | 'long' | 'dawn'; className: string }[];
  warnings: string[];
}

export function casterLevel(c: Character, L: ContentLookup): number {
  const casters = c.classes.map((x) => ({ x, def: L.cls(x.name) })).filter((y) => y.def?.spellcasting && y.def.spellcasting.progression !== 'pact');
  if (casters.length === 1) {
    const { x, def } = casters[0];
    const p = def!.spellcasting!.progression;
    if (p === 'full') return x.level;
    if (p === 'half') return x.level < 2 ? 0 : Math.ceil(x.level / 2);
    return x.level < 3 ? 0 : Math.ceil(x.level / 3);
  }
  return casters.reduce((a, { x, def }) => {
    const p = def!.spellcasting!.progression;
    return a + (p === 'full' ? x.level : p === 'half' ? Math.floor(x.level / 2) : Math.floor(x.level / 3));
  }, 0);
}

export function derive(c: Character, L: ContentLookup): Derived {
  const level = Math.max(totalLevel(c), 0);
  const warnings: string[] = [];
  const prof = stat(c, 'prof', 'Proficiency bonus', [[`Level ${level}`, profBonus(level)]]);
  const racial = racialBonuses(c, L);
  const asi = asiBonuses(c);
  const scores = {} as Record<Ability, Stat>;
  const mods = {} as Record<Ability, number>;
  for (const a of ABILITIES) {
    const parts: [string, number][] = [['Base score', c.abilities.base[a]]];
    if (racial[a]) parts.push(['Racial bonus', racial[a]]);
    if (asi[a]) parts.push(['Ability score increases', asi[a]]);
    scores[a] = stat(c, a, a.toUpperCase(), parts);
    mods[a] = mod(scores[a].value);
  }
  const pb = prof.value;
  const saves = {} as Derived['saves'];
  for (const a of ABILITIES) {
    const p = c.saves.includes(a);
    const parts: [string, number][] = [[`${a.toUpperCase()} modifier`, mods[a]]];
    if (p) parts.push(['Proficiency', pb]);
    saves[a] = { ...stat(c, `save:${a}`, `${a.toUpperCase()} save`, parts), proficient: p };
  }
  const skills = SKILLS.map(([name, ab]) => {
    const p = c.skills.includes(name);
    const e = c.expertise.includes(name);
    const parts: [string, number][] = [[`${ab.toUpperCase()} modifier`, mods[ab]]];
    if (p || e) parts.push([e ? 'Expertise (double proficiency)' : 'Proficiency', e ? pb * 2 : pb]);
    return { ...stat(c, `skill:${name}`, name, parts), ability: ab, proficient: p || e, expertise: e };
  });

  // Armor class
  const armor = c.inventory.find((i) => i.equipped && i.armor && i.armor.category !== 'shield');
  const shield = c.inventory.find((i) => i.equipped && i.armor?.category === 'shield');
  const acParts: [string, number][] = [];
  const classNames = c.classes.map((x) => x.name);
  if (armor?.armor) {
    acParts.push([armor.name, armor.armor.base]);
    if (armor.armor.dexBonus) {
      const d = armor.armor.maxDex != null ? Math.min(mods.dex, armor.armor.maxDex) : mods.dex;
      acParts.push([`DEX modifier${armor.armor.maxDex != null ? ` (max ${armor.armor.maxDex})` : ''}`, d]);
    }
    if (armor.magicBonus) acParts.push(['Magic bonus', armor.magicBonus]);
  } else {
    acParts.push(['Unarmored', 10], ['DEX modifier', mods.dex]);
    if (classNames.includes('Barbarian')) acParts.push(['Unarmored Defense (CON)', mods.con]);
    else if (classNames.includes('Monk') && !shield) acParts.push(['Unarmored Defense (WIS)', mods.wis]);
  }
  if (shield?.armor) acParts.push([shield.name, shield.armor.base + (shield.magicBonus ?? 0)]);
  const ac = stat(c, 'ac', 'Armor class', acParts);

  // Hit points
  const hpParts: [string, number][] = [];
  const gained = c.levels.reduce((a, l) => a + l.hp, 0);
  if (c.levels.length) hpParts.push([`Hit dice (${c.levels.map((l) => l.hp).join(' + ')})`, gained]);
  if (level) hpParts.push([`CON modifier × ${level}`, mods.con * level]);
  const race = c.race ? L.race(c.race.name) : undefined;
  const sub = race?.subraces?.find((s) => s.name === c.race?.subrace);
  if ([...(race?.traits ?? []), ...(sub?.traits ?? [])].some((t) => t.name === 'Dwarven Toughness')) hpParts.push([`Dwarven Toughness × ${level}`, level]);
  if ([...c.feats.map((f) => f.name), ...c.levels.map((l) => (l.asi?.kind === 'feat' ? l.asi.feat : ''))].includes('Tough')) hpParts.push([`Tough × ${level}`, level * 2]);
  const maxHp = stat(c, 'maxHp', 'Max HP', hpParts.length ? hpParts : [['No levels yet', 0]]);
  if (c.levels.length !== level) warnings.push(`HP is recorded for ${c.levels.length} of ${level} levels.`);

  const initiative = stat(c, 'initiative', 'Initiative', [['DEX modifier', mods.dex]]);
  const speed = stat(c, 'speed', 'Speed', [[race ? `${race.name} speed` : 'Base speed', race?.speed ?? 30]]);
  const perception = skills.find((s) => s.label === 'Perception')!;
  const passive = stat(c, 'passive', 'Passive Perception', [['Base', 10], ['Perception', perception.value]]);

  const hitDice: Derived['hitDice'] = [];
  for (const x of c.classes) {
    const d = L.cls(x.name)?.hitDie ?? 8;
    const h = hitDice.find((y) => y.die === d);
    if (h) { h.count += x.level; h.className += `, ${x.name}`; } else hitDice.push({ die: d, count: x.level, className: x.name });
  }

  // Spellcasting
  const casters: CasterInfo[] = [];
  let pact: Derived['pact'];
  for (const x of c.classes) {
    const def = L.cls(x.name);
    const sc = def?.spellcasting;
    if (!sc) continue;
    if ((sc.progression === 'half' && x.level < 2) || (sc.progression === 'third' && x.level < 3)) continue;
    const m = mods[sc.ability];
    const i = x.level - 1;
    const suffix = c.classes.filter((y) => L.cls(y.name)?.spellcasting).length > 1 ? `:${x.name}` : '';
    casters.push({
      className: x.name,
      ability: sc.ability,
      prepares: sc.prepares,
      dc: stat(c, `spellDc${suffix}`, `${x.name} spell save DC`, [['Base', 8], ['Proficiency', pb], [`${sc.ability.toUpperCase()} modifier`, m]]),
      attack: stat(c, `spellAtk${suffix}`, `${x.name} spell attack`, [['Proficiency', pb], [`${sc.ability.toUpperCase()} modifier`, m]]),
      cantrips: sc.cantripsKnown?.[i] || undefined,
      known: sc.spellsKnown?.[i] || undefined,
      preparedMax: sc.prepares ? Math.max(1, m + (sc.progression === 'half' ? Math.floor(x.level / 2) : x.level)) : undefined,
    });
    if (sc.progression === 'pact' && sc.pactSlots?.[i]?.count) pact = sc.pactSlots[i];
  }
  const cl = casterLevel(c, L);
  const slots = [...(FULL_CASTER_SLOTS[Math.min(cl, 20)] ?? [])];

  // Resources
  const resources: Derived['resources'] = [];
  for (const x of c.classes) {
    for (const r of L.cls(x.name)?.resources ?? []) {
      let max = 0;
      if (Array.isArray(r.max)) max = r.max[x.level - 1] ?? 0;
      else if ('ability' in r.max) max = Math.max(r.max.min ?? 0, mods[r.max.ability]);
      else max = r.max.perLevel * x.level;
      if (max <= 0) continue;
      const recharge = r.shortRestFromLevel && x.level >= r.shortRestFromLevel ? 'short' : r.recharge;
      resources.push({ name: r.name, max, recharge, className: x.name });
    }
  }
  for (const r of c.resources) if (r.recharge !== 'none') resources.push({ name: r.name, max: r.max, recharge: r.recharge, className: 'Custom' });

  // Multiclass warnings
  if (c.classes.length > 1) {
    const finals = Object.fromEntries(ABILITIES.map((a) => [a, scores[a].value])) as Record<Ability, number>;
    for (const x of c.classes) {
      const w = multiclassWarning(L.cls(x.name), finals);
      if (w) warnings.push(w);
    }
  }

  return { level, prof, scores, mods, saves, skills, ac, maxHp, initiative, speed, passive, hitDice, casters, slots, pact, resources, warnings };
}

/** Average HP for a level: half the die plus one (5e fixed value). */
export const avgHp = (die: number) => Math.floor(die / 2) + 1;
