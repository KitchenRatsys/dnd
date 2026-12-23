import type { PlayState } from './play';

export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export type Character = {
  id: string;
  name: string;
  className: string;
  level: number;
  abilities: Record<Ability, number>;
  overrides: Record<string, number>;
  play?: PlayState;
};

export function newCharacter(): Character {
  return {
    id: crypto.randomUUID(),
    name: 'New character',
    className: 'Fighter',
    level: 1,
    abilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
    overrides: {},
  };
}
