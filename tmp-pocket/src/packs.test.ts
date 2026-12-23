import { describe, expect, it } from 'vitest';
import { checkPack, findSpells, type Pack } from './packs';

const header = { format: 'dnd-pack/1', id: 'test', name: 'Test', abbreviation: 'T' };
const spark = { name: 'Spark', level: 0, school: 'Evocation' };

describe('checkPack', () => {
  it('rejects a file that is not a pack', () => {
    expect(checkPack({ hello: 'world' }).pack).toBeNull();
    expect(checkPack(null).pack).toBeNull();
  });

  it('keeps good spells and reports bad ones', () => {
    const result = checkPack({ ...header, spells: [spark, { name: 'Broken' }] });
    expect(result.pack?.spells.map((spell) => spell.name)).toEqual(['Spark']);
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0]).toContain('Broken');
  });
});

describe('findSpells', () => {
  const pack = (id: string, names: string[]): Pack => ({
    id,
    name: id,
    abbreviation: id,
    spells: names.map((name) => ({ name, level: 1, school: 'Evocation', classes: [], text: '' })),
  });
  const packs = [pack('one', ['Spark', 'Fog']), pack('two', ['Sparkle'])];

  it('searches every pack without caring about capitals', () => {
    expect(findSpells(packs, 'SPARK', 'all').map((e) => e.spell.name)).toEqual(['Spark', 'Sparkle']);
  });

  it('can be limited to one source', () => {
    expect(findSpells(packs, 'spark', 'two').map((e) => e.spell.name)).toEqual(['Sparkle']);
  });
});
