import { describe, expect, it } from 'vitest';
import { validatePack } from './validate';
import { buildIndex } from './registry';
import type { Pack } from './types';

const base = { format: 'dnd-pack/1', id: 'frost-isles', name: 'Frost Isles', abbreviation: 'FI', version: '1.2.0' };

describe('pack validation', () => {
  it('rejects packs without required metadata', () => {
    const { pack, report } = validatePack({ name: 'x' });
    expect(pack).toBeNull();
    expect(report.errors.length).toBeGreaterThan(0);
  });
  it('skips bad entries with a warning and fills ids', () => {
    const { pack, report } = validatePack({
      ...base,
      spells: [{ name: 'Frostwake Arrow', level: 1, school: 'Evocation' }, { name: 'Skald of the North', school: 'Abjuration' }],
    });
    expect(pack?.spells).toHaveLength(1);
    expect(pack?.spells?.[0].id).toBe('frostwake-arrow');
    expect(pack?.spells?.[0].concentration).toBe(false);
    expect(report.warnings[0]).toMatch(/Skald of the North.*level/);
    expect(report.skipped).toBe(1);
  });
  it('reserves the SRD id', () => {
    expect(validatePack({ ...base, id: 'srd-5.1' }).pack).toBeNull();
  });
});

describe('index', () => {
  it('suffixes duplicate names with the pack abbreviation', () => {
    const srd = { ...base, id: 'srd-5.1', abbreviation: 'SRD', items: [{ id: 'longbow', name: 'Longbow', type: 'weapon' }] } as Pack;
    const fi = { ...base, items: [{ id: 'longbow', name: 'Longbow', type: 'weapon' }, { id: 'ice', name: 'Ice Pick', type: 'weapon' }] } as Pack;
    const names = buildIndex([srd, fi]).map((e) => e.displayName);
    expect(names).toEqual(['Ice Pick', 'Longbow', 'Longbow (FI)']);
  });
});
