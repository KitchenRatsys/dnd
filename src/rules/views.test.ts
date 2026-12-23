import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIndex } from '../content/registry';
import type { Pack, Spell } from '../content/types';
import { makeLookup } from './content-lookup';
import { blankCharacter, syncLevels } from './factory';
import { chosenFeats, classMaxSpellLevel, classSpells, dropFeat, meetsPrerequisite, openAsiSlots, takeFeat } from './views';

const srd = JSON.parse(readFileSync('public/srd-5.1.json', 'utf8')) as Pack;
const entries = buildIndex([srd]);
const L = makeLookup(entries);
const max = (cls: string, levels: number[]) => levels.map((n) => classMaxSpellLevel(L.cls(cls), n));

function fighter(level: number) {
  const c = blankCharacter('T', false);
  c.classes = [{ name: 'Fighter', level }];
  c.levels = syncLevels(c, L);
  return c;
}
const feat = { id: 'f1', name: 'Grappler', text: 'text' };

describe('class spell list', () => {
  it('highest spell level by class level', () => {
    expect(max('Wizard', [1, 2, 3, 5, 17, 20])).toEqual([1, 1, 2, 3, 9, 9]);
    expect(max('Paladin', [1, 2, 4, 5, 9, 13, 17, 20])).toEqual([0, 1, 1, 2, 3, 4, 5, 5]);
    expect(max('Warlock', [1, 3, 9, 10, 11, 13, 15, 17, 20])).toEqual([1, 2, 5, 5, 6, 7, 8, 9, 9]);
    expect(max('Fighter', [5])).toEqual([0]);
  });
  it('holds only that class, grouped by level', () => {
    const list = classSpells(entries, 'Wizard');
    expect(list.map(([lv]) => lv)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const [lv, es] of list) for (const e of es) {
      expect((e.data as Spell).classes).toContain('Wizard');
      expect((e.data as Spell).level).toBe(lv);
    }
    expect(classSpells(entries, 'Wizard', 'firebal').flatMap(([, es]) => es.map((e) => e.name))).toContain('Fireball');
    expect(classSpells(entries, 'Wizard', 'cure wounds')).toEqual([]);
  });
});

describe('feats', () => {
  const s = { str: 13, dex: 10, con: 10, int: 8, wis: 14, cha: 10 };
  it('checks ability prerequisites and leaves the rest unknown', () => {
    expect(meetsPrerequisite(undefined, s)).toBe(true);
    expect(meetsPrerequisite('STR 13', s)).toBe(true);
    expect(meetsPrerequisite('CON 13', s)).toBe(false);
    expect(meetsPrerequisite('Dexterity 13 or higher', s)).toBe(false);
    expect(meetsPrerequisite('Intelligence or Wisdom 13 or higher', s)).toBe(true);
    expect(meetsPrerequisite('Proficiency with heavy armor', s)).toBeUndefined();
    expect(meetsPrerequisite('The ability to cast at least one spell', s)).toBeUndefined();
  });
  it('uses an open improvement first, then adds directly', () => {
    const c = fighter(4);
    expect(openAsiSlots(c, L)).toEqual([{ className: 'Fighter', classLevel: 4 }]);
    const a = takeFeat(c, L, feat);
    expect(a.usedSlot).toBe('Fighter 4');
    const c2 = { ...c, ...a.patch };
    expect(openAsiSlots(c2, L)).toEqual([]);
    const b = takeFeat(c2, L, { ...feat, id: 'f2', name: 'Other' });
    expect(b.usedSlot).toBeUndefined();
    const c3 = { ...c2, ...b.patch };
    expect(chosenFeats(c3).map((f) => f.name)).toEqual(['Grappler', 'Other']);
    const c4 = { ...c3, ...dropFeat(c3, chosenFeats(c3)[0]) };
    expect(chosenFeats(c4).map((f) => f.name)).toEqual(['Other']);
    expect(openAsiSlots(c4, L)).toHaveLength(1);
  });
  it('does not reuse an improvement already spent on scores', () => {
    const c = fighter(4);
    c.levels[3].asi = { kind: 'asi', bonuses: { str: 2 } };
    expect(takeFeat(c, L, feat).usedSlot).toBeUndefined();
  });
});
