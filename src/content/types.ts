/**
 * Source pack format "dnd-pack/1". Documented for pack authors in docs/pack-format.md.
 * The built-in SRD is shipped in this same format.
 */
export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
export const ABILITY_NAMES: Record<Ability, string> = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

export interface Named { id: string; name: string }
export interface TextBlock { name: string; text: string }

export interface Spell extends Named {
  level: number; // 0 = cantrip
  school: string;
  classes: string[];
  castingTime: string;
  range: string;
  components: string[];
  material?: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  text: string;
  higherLevels?: string;
  attack?: 'melee' | 'ranged';
  save?: { ability: Ability; onSuccess?: string };
  /** Damage by slot level (leveled spells) or by character level (cantrips). */
  damage?: { type?: string; bySlot?: Record<string, string>; byCharacterLevel?: Record<string, string> };
  /** Healing by slot level; "MOD" in the expression is replaced by the spellcasting modifier. */
  heal?: Record<string, string>;
}

export interface MonsterAction extends TextBlock {
  attackBonus?: number;
  damage?: { dice: string; type?: string }[];
  dc?: { ability: Ability; value: number };
}

export interface Monster extends Named {
  size: string;
  type: string;
  subtype?: string;
  alignment?: string;
  ac: number;
  acNote?: string;
  hp: number;
  hitDice?: string;
  speed: string;
  abilities: Record<Ability, number>;
  saves?: Partial<Record<Ability, number>>;
  skills?: Record<string, number>;
  vulnerabilities?: string;
  resistances?: string;
  immunities?: string;
  conditionImmunities?: string;
  senses?: string;
  languages?: string;
  cr: number;
  xp: number;
  traits?: TextBlock[];
  actions?: MonsterAction[];
  reactions?: TextBlock[];
  legendary?: MonsterAction[];
  text?: string;
}

export interface Item extends Named {
  /** Broad type used by filters: weapon, armor, gear, tool, mount, potion, ring, rod, scroll, staff, wand, wondrous. */
  type: string;
  magic?: boolean;
  rarity?: string;
  attunement?: boolean;
  cost?: string;
  weight?: number;
  text?: string;
  weapon?: {
    category: 'simple' | 'martial';
    range: 'melee' | 'ranged';
    damage: string;
    damageType: string;
    versatile?: string;
    properties: string[];
    normalRange?: number;
    longRange?: number;
  };
  armor?: { category: 'light' | 'medium' | 'heavy' | 'shield'; base: number; dexBonus: boolean; maxDex?: number; strMin?: number; stealthDisadvantage?: boolean };
}

export interface LevelFeature extends TextBlock { level: number }

export interface ClassResource {
  name: string;
  recharge: 'short' | 'long' | 'dawn';
  /** Max uses by class level (index 0 = level 1), or derived from an ability modifier, or a multiple of class level. */
  max: number[] | { ability: Ability; min?: number } | { perLevel: number };
  /** Level at which the resource starts recharging on a short rest (e.g. Font of Inspiration). */
  shortRestFromLevel?: number;
}

export interface ClassDef extends Named {
  hitDie: number;
  savingThrows: Ability[];
  skillChoices: { count: number; from: string[] };
  proficiencies: string[];
  multiclass?: { abilities: Ability[]; any?: boolean; min: number; proficiencies: string[] };
  spellcasting?: {
    ability: Ability;
    progression: 'full' | 'half' | 'third' | 'pact';
    prepares: boolean;
    /** Index 0 = class level 1 */
    cantripsKnown?: number[];
    spellsKnown?: number[];
    /** Warlock-style slots: count and slot level by class level. */
    pactSlots?: { count: number; level: number }[];
  };
  subclassLevel: number;
  subclassTitle: string;
  asiLevels: number[];
  features: LevelFeature[];
  resources?: ClassResource[];
  startingEquipment?: string[];
  text?: string;
}

export interface Subclass extends Named {
  class: string; // class name
  text?: string;
  features: LevelFeature[];
}

export interface Race extends Named {
  speed: number;
  size: string;
  abilityBonuses: Partial<Record<Ability, number>>;
  abilityChoice?: { count: number; amount: number; exclude?: Ability[] };
  traits: TextBlock[];
  languages?: string;
  skills?: string[];
  subraces?: { name: string; abilityBonuses: Partial<Record<Ability, number>>; traits: TextBlock[]; text?: string }[];
  text?: string;
}

export interface Background extends Named {
  skills: string[];
  tools?: string[];
  languages?: string;
  equipment?: string[];
  feature: TextBlock;
  text?: string;
}

export interface Feat extends Named { prerequisite?: string; text: string }
export interface Rule extends Named { category?: string; text: string }
export interface Condition extends Named { text: string }

export interface PackMeta {
  format: 'dnd-pack/1';
  id: string;
  name: string;
  abbreviation: string;
  version: string;
  author?: string;
  license?: string;
  url?: string;
  description?: string;
}

export interface PackContent {
  spells?: Spell[];
  monsters?: Monster[];
  items?: Item[];
  classes?: ClassDef[];
  subclasses?: Subclass[];
  races?: Race[];
  backgrounds?: Background[];
  feats?: Feat[];
  rules?: Rule[];
  conditions?: Condition[];
}

export type Pack = PackMeta & PackContent;

export const KINDS = ['spells', 'monsters', 'items', 'classes', 'subclasses', 'races', 'backgrounds', 'feats', 'rules', 'conditions'] as const;
export type Kind = (typeof KINDS)[number];
export type EntryOf<K extends Kind> = NonNullable<PackContent[K]>[number];
