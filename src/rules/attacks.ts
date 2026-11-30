import type { Character } from '../types';
import type { Derived } from './character';
import type { Spell } from '../content/types';

export interface Attack {
  id: string;
  name: string;
  bonus: number;
  damage: string; // dice expression including the modifier
  damageType: string;
  note?: string;
}

const withMod = (dice: string, m: number) => (m === 0 ? dice : `${dice}${m > 0 ? '+' : ''}${m}`);

/** Weapon attacks from inventory (equipped weapons first), assuming proficiency. */
export function weaponAttacks(c: Character, d: Derived): Attack[] {
  const out: Attack[] = [];
  const weapons = c.inventory.filter((i) => i.weapon).sort((a, b) => Number(!!b.equipped) - Number(!!a.equipped));
  for (const w of weapons) {
    const wp = w.weapon!;
    const finesse = wp.properties.some((p) => /finesse/i.test(p));
    const monk = c.classes.some((x) => x.name === 'Monk') && wp.category === 'simple' && !wp.properties.some((p) => /heavy|two-handed/i.test(p));
    const ability = wp.range === 'ranged' ? 'dex' : finesse || monk ? (d.mods.dex >= d.mods.str ? 'dex' : 'str') : 'str';
    const m = d.mods[ability];
    const magic = w.magicBonus ?? 0;
    out.push({
      id: w.id,
      name: w.name,
      bonus: m + d.prof.value + magic,
      damage: withMod(wp.damage, m + magic),
      damageType: wp.damageType.toLowerCase(),
      note: wp.versatile ? `two-handed ${withMod(wp.versatile, m + magic)}` : wp.longRange ? `${wp.normalRange}/${wp.longRange} ft.` : undefined,
    });
  }
  out.push({ id: 'unarmed', name: 'Unarmed strike', bonus: d.mods.str + d.prof.value, damage: String(Math.max(1, 1 + d.mods.str)), damageType: 'bludgeoning' });
  return out;
}

/** Damage expression for a spell at a slot level (or character level for cantrips). */
export function spellDamage(s: Spell, slot: number, charLevel: number): string | undefined {
  if (s.damage?.bySlot) {
    const keys = Object.keys(s.damage.bySlot).map(Number).filter((k) => k <= slot).sort((a, b) => b - a);
    return s.damage.bySlot[String(keys[0] ?? s.level)];
  }
  if (s.damage?.byCharacterLevel) {
    const keys = Object.keys(s.damage.byCharacterLevel).map(Number).filter((k) => k <= Math.max(1, charLevel)).sort((a, b) => b - a);
    return s.damage.byCharacterLevel[String(keys[0] ?? 1)];
  }
  return undefined;
}

export function spellHeal(s: Spell, slot: number, castingMod: number): string | undefined {
  if (!s.heal) return undefined;
  const keys = Object.keys(s.heal).map(Number).filter((k) => k <= slot).sort((a, b) => b - a);
  const expr = s.heal[String(keys[0] ?? s.level)];
  return expr?.replace(/MOD/gi, String(castingMod)).replace(/\s+/g, '').replace(/\+-/g, '-');
}
