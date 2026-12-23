import type { Character } from './character';

export function modifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function proficiencyBonus(level: number): number {
  return Math.ceil(level / 4) + 1;
}

export type Part = { label: string; amount: number };

export type Stat = {
  key: string;
  label: string;
  value: number;
  calculated: number;
  parts: Part[];
  overridden: boolean;
};

const HIT_DICE: Record<string, number> = { Fighter: 10, Rogue: 8, Wizard: 6 };

export const CLASS_NAMES = Object.keys(HIT_DICE);

function makeStat(character: Character, key: string, label: string, parts: Part[]): Stat {
  const calculated = parts.reduce((sum, part) => sum + part.amount, 0);
  const override = character.overrides[key];
  return {
    key,
    label,
    value: override ?? calculated,
    calculated,
    parts,
    overridden: override !== undefined,
  };
}

export function derive(character: Character): Stat[] {
  const { level, abilities } = character;
  const dex = modifier(abilities.dex);
  const con = modifier(abilities.con);
  const hitDie = HIT_DICE[character.className] ?? 8;
  const averageRoll = hitDie / 2 + 1;

  return [
    makeStat(character, 'ac', 'Armor class', [
      { label: 'Unarmored', amount: 10 },
      { label: 'DEX modifier', amount: dex },
    ]),
    makeStat(character, 'maxHp', 'Max HP', [
      { label: `Level 1 (full d${hitDie})`, amount: hitDie },
      { label: `Levels after 1st (${averageRoll} each)`, amount: averageRoll * (level - 1) },
      { label: `CON modifier × ${level}`, amount: con * level },
    ]),
    makeStat(character, 'initiative', 'Initiative', [{ label: 'DEX modifier', amount: dex }]),
    makeStat(character, 'proficiency', 'Proficiency', [
      { label: `Level ${level}`, amount: proficiencyBonus(level) },
    ]),
  ];
}
