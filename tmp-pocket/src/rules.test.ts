import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { derive, modifier, proficiencyBonus } from './rules';

describe('modifier', () => {
  it('is zero for an average score', () => {
    expect(modifier(10)).toBe(0);
    expect(modifier(11)).toBe(0);
  });

  it('goes up one for every two points', () => {
    expect(modifier(12)).toBe(1);
    expect(modifier(20)).toBe(5);
  });

  it('rounds down, even below ten', () => {
    expect(modifier(9)).toBe(-1);
    expect(modifier(7)).toBe(-2);
  });
});

describe('proficiencyBonus', () => {
  it('steps up at levels 5, 9, 13 and 17', () => {
    expect([1, 4, 5, 8, 9, 13, 17, 20].map(proficiencyBonus)).toEqual([2, 2, 3, 3, 4, 5, 6, 6]);
  });
});

describe('derive', () => {
  const find = (character: ReturnType<typeof newCharacter>, key: string) =>
    derive(character).find((stat) => stat.key === key)!;

  it('works out hit points for a level 3 fighter', () => {
    const fighter = { ...newCharacter(), level: 3 };
    // 10 for level 1, 6 + 6 for levels 2 and 3, +1 CON three times
    expect(find(fighter, 'maxHp').value).toBe(25);
  });

  it('lets an override win but remembers the calculated value', () => {
    const armored = { ...newCharacter(), overrides: { ac: 18 } };
    expect(find(armored, 'ac')).toMatchObject({ value: 18, calculated: 12, overridden: true });
  });
});
