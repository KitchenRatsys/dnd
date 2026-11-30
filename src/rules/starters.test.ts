import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { buildIndex } from '../content/registry';
import type { Pack } from '../content/types';
import { makeLookup } from './content-lookup';
import { STARTERS, buildStarter } from './starters';
import { derive } from './character';

const srd = JSON.parse(readFileSync('public/srd-5.1.json', 'utf8')) as Pack;
const entries = buildIndex([srd]);
const L = makeLookup(entries);

it('every starter resolves its class, race, items and spells', () => {
  expect(STARTERS).toHaveLength(12);
  for (const s of STARTERS) {
    const c = buildStarter(s, L, entries);
    expect(L.cls(s.cls), s.cls).toBeDefined();
    expect(L.race(s.race), s.race).toBeDefined();
    expect(c.inventory.every((i) => i.ref), `${s.cls} items`).toBe(true);
    expect(c.spells.every((x) => x.id), `${s.cls} spells`).toBe(true);
    const d = derive(c, L);
    expect(d.maxHp.value).toBeGreaterThan(5);
    expect(d.warnings).toEqual([]);
  }
});

it('armor sets AC', () => {
  const cleric = buildStarter(STARTERS.find((s) => s.cls === 'Cleric')!, L, entries);
  expect(derive(cleric, L).ac.value).toBe(14 - 1 + 2); // scale mail + DEX -1 + shield
});
