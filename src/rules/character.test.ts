import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIndex } from '../content/registry';
import type { Pack } from '../content/types';
import { makeLookup } from './content-lookup';
import { derive, casterLevel, profBonus, multiclassWarning } from './character';
import { blankCharacter, syncLevels, savesFor, asiSlots } from './factory';

const srd = JSON.parse(readFileSync('public/srd-5.1.json', 'utf8')) as Pack;
const L = makeLookup(buildIndex([srd]));

function make(classes: { name: string; level: number }[], base = { str: 10, dex: 14, con: 14, int: 10, wis: 15, cha: 8 }) {
  const c = blankCharacter('T', false);
  c.classes = classes;
  c.abilities.base = base;
  c.levels = syncLevels(c, L);
  c.saves = savesFor(c.classes, L);
  return c;
}

describe('derived stats', () => {
  it('proficiency bonus', () => {
    expect([1, 4, 5, 8, 9, 13, 17, 20].map(profBonus)).toEqual([2, 2, 3, 3, 4, 5, 6, 6]);
  });
  it('fighter 1 HP is max die + CON', () => {
    const d = derive(make([{ name: 'Fighter', level: 1 }]), L);
    expect(d.maxHp.value).toBe(12);
    expect(d.ac.value).toBe(12);
    expect(d.saves.str.proficient).toBe(true);
  });
  it('average HP on later levels', () => {
    const d = derive(make([{ name: 'Fighter', level: 5 }]), L);
    expect(d.maxHp.value).toBe(10 + 6 * 4 + 2 * 5);
  });
  it('multiclass spell slots use the combined table', () => {
    const c = make([{ name: 'Cleric', level: 3 }, { name: 'Wizard', level: 1 }]);
    expect(casterLevel(c, L)).toBe(4);
    expect(derive(c, L).slots).toEqual([4, 3]);
  });
  it('single-class half casters', () => {
    expect(derive(make([{ name: 'Paladin', level: 1 }]), L).slots).toEqual([]);
    expect(derive(make([{ name: 'Paladin', level: 2 }]), L).slots).toEqual([2]);
    expect(derive(make([{ name: 'Ranger', level: 5 }]), L).slots).toEqual([4, 2]);
  });
  it('multiclass half casters round down', () => {
    const c = make([{ name: 'Paladin', level: 3 }, { name: 'Sorcerer', level: 2 }]);
    expect(casterLevel(c, L)).toBe(3);
  });
  it('warlock pact slots are separate', () => {
    const d = derive(make([{ name: 'Warlock', level: 5 }]), L);
    expect(d.pact).toEqual({ count: 2, level: 3 });
    expect(d.slots).toEqual([]);
  });
  it('overrides win and report calculated value', () => {
    const c = make([{ name: 'Rogue', level: 1 }]);
    c.overrides.ac = 17;
    const d = derive(c, L);
    expect(d.ac.value).toBe(17);
    expect(d.ac.calc).toBe(12);
    expect(d.ac.overridden).toBe(true);
  });
  it('barbarian unarmored defense', () => {
    expect(derive(make([{ name: 'Barbarian', level: 1 }]), L).ac.value).toBe(14);
  });
  it('multiclass warning never blocks', () => {
    expect(multiclassWarning(L.cls('Wizard'), { str: 10, dex: 10, con: 10, int: 9, wis: 10, cha: 10 })).toMatch(/INT 13/);
    expect(multiclassWarning(L.cls('Fighter'), { str: 8, dex: 13, con: 10, int: 9, wis: 10, cha: 10 })).toBeNull();
    const d = derive(make([{ name: 'Cleric', level: 1 }, { name: 'Wizard', level: 1 }]), L);
    expect(d.warnings.some((w) => w.includes('Wizard'))).toBe(true);
  });
  it('ASI slots', () => {
    expect(asiSlots(make([{ name: 'Fighter', level: 6 }]), L)).toEqual([['Fighter', 4], ['Fighter', 6]]);
  });
  it('resources scale with level', () => {
    const d = derive(make([{ name: 'Barbarian', level: 3 }]), L);
    expect(d.resources.find((r) => r.name === 'Rage')?.max).toBe(3);
  });
});
