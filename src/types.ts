import type { Ability, ClassResource, Item } from './content/types';

export interface Base {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export type ScoreMethod = 'standard' | 'pointbuy' | 'roll' | 'manual';
export type HpMethod = 'max' | 'avg' | 'roll' | 'set';

/** A class the character has levels in, in the order they were taken. */
export interface ClassLevel {
  name: string; // class name, used to look the class up in enabled packs
  packId?: string;
  level: number;
  subclass?: string;
}

/** One gained level, so HP and ASI choices can be shown and edited. */
export interface LevelRecord {
  className: string;
  classLevel: number;
  hp: number; // hit points gained before CON
  hpMethod: HpMethod;
  asi?: AsiChoice;
}

export type AsiChoice =
  | { kind: 'asi'; bonuses: Partial<Record<Ability, number>> }
  | { kind: 'feat'; feat: string; text?: string };

export interface SpellRef {
  name: string;
  id?: string;
  packId?: string;
  level: number;
  prepared?: boolean;
  /** Class the spell is cast with (for multiclass casters). */
  source?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  qty: number;
  weight?: number;
  equipped?: boolean;
  attuned?: boolean;
  notes?: string;
  ref?: { packId: string; id: string };
  /** Snapshot of weapon/armor data so the sheet keeps working if the pack is turned off. */
  weapon?: Item['weapon'];
  armor?: Item['armor'];
  magicBonus?: number;
}

export interface Feature {
  id: string;
  name: string;
  text?: string;
  source?: string;
}

export interface CustomResource {
  id: string;
  name: string;
  max: number;
  recharge: 'short' | 'long' | 'dawn' | 'none';
}

/** Values the player typed over the calculated ones. Keys: str..cha, ac, maxHp, initiative, speed, prof,
 * passive, spellDc, spellAtk, save:<ability>, skill:<Skill name>. */
export type Overrides = Record<string, number>;

export interface Character extends Base {
  draft: boolean;
  wizardStep?: number;
  portrait?: string;
  color: string;
  race?: { name: string; packId?: string; subrace?: string; chosen?: Partial<Record<Ability, number>> };
  background?: { name: string; packId?: string };
  alignment?: string;
  classes: ClassLevel[];
  levels: LevelRecord[];
  abilities: { method: ScoreMethod; base: Record<Ability, number>; rolled?: number[] };
  saves: Ability[];
  skills: string[];
  expertise: string[];
  languages: string;
  proficiencies: string;
  feats: Feature[];
  features: Feature[];
  spells: SpellRef[];
  inventory: InventoryItem[];
  coins: { cp: number; sp: number; ep: number; gp: number; pp: number };
  notes: string;
  overrides: Overrides;
  resources: CustomResource[];
  play?: import('./play/types').PlayState;
}

export interface Template extends Base {
  character: Character;
}

export interface EncounterMonster {
  key: string; // `${packId}/monsters/${id}` or a custom id
  name: string;
  packId?: string;
  monsterId?: string;
  qty: number;
  cr?: number;
  xp: number;
  hp: number;
  ac: number;
}

export interface EncounterRef { id: string; name: string; packId?: string; refId?: string; level?: number; qty?: number }

export interface Combatant { id: string; name: string; monsterKey: string; hp: number; max: number; ac: number }

export interface EncounterRun {
  round: number;
  combatants: Combatant[];
  effects: import('./play/types').Effect[];
}

export interface Encounter extends Base {
  monsters: EncounterMonster[];
  spells: EncounterRef[];
  loot: EncounterRef[];
  notes: string;
  run?: EncounterRun;
}

export interface PartyMember { id: string; name: string; level: number }

export type { ClassResource };
