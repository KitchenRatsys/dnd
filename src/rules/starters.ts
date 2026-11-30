import type { Ability, Item, Spell } from '../content/types';
import type { Character, InventoryItem } from '../types';
import type { Entry } from '../content/registry';
import { uid } from '../lib/id';
import { blankCharacter, savesFor, syncLevels } from './factory';
import type { ContentLookup } from './character';

interface Starter {
  cls: string;
  name: string;
  race: string;
  subrace?: string;
  chosen?: Partial<Record<Ability, number>>;
  scores: Record<Ability, number>; // standard array, assigned
  skills: string[];
  gear: (string | [string, number])[];
  equip: string[];
  spells?: string[];
  gp: number;
}

const S = (str: number, dex: number, con: number, int: number, wis: number, cha: number) => ({ str, dex, con, int, wis, cha });

/** One level-1 starter per core class, built from SRD content. */
export const STARTERS: Starter[] = [
  { cls: 'Barbarian', name: 'Grukka', race: 'Half-Orc', scores: S(15, 13, 14, 8, 12, 10), skills: ['Athletics', 'Intimidation'], gear: ['Greataxe', ['Handaxe', 2], ["Explorer's Pack", 1], ['Javelin', 4]], equip: [], gp: 10 },
  { cls: 'Bard', name: 'Lyra Vell', race: 'Half-Elf', chosen: { dex: 1, con: 1 }, scores: S(8, 14, 13, 12, 10, 15), skills: ['Performance', 'Persuasion', 'Deception'], gear: ['Rapier', ['Dagger', 1], ['Leather Armor', 1], ["Entertainer's Pack", 1], 'Lute'], equip: ['Leather Armor'], spells: ['Vicious Mockery', 'Light', 'Healing Word', 'Charm Person', 'Faerie Fire', 'Thunderwave'], gp: 10 },
  { cls: 'Cleric', name: 'Brother Aldric', race: 'Dwarf', subrace: 'Hill Dwarf', scores: S(14, 8, 13, 10, 15, 12), skills: ['Insight', 'Medicine'], gear: ['Mace', 'Scale Mail', 'Shield', 'Crossbow, light', ['Crossbow bolt', 20], ["Priest's Pack", 1], 'Amulet'], equip: ['Scale Mail', 'Shield'], spells: ['Sacred Flame', 'Guidance', 'Spare the Dying', 'Cure Wounds', 'Bless', 'Guiding Bolt', 'Shield of Faith'], gp: 10 },
  { cls: 'Druid', name: 'Moss', race: 'Human', scores: S(10, 13, 14, 12, 15, 8), skills: ['Nature', 'Perception'], gear: ['Leather Armor', 'Shield', 'Scimitar', ["Explorer's Pack", 1], 'Sprig of mistletoe'], equip: ['Leather Armor', 'Shield'], spells: ['Produce Flame', 'Shillelagh', 'Entangle', 'Cure Wounds', 'Goodberry'], gp: 10 },
  { cls: 'Fighter', name: 'Sera Holt', race: 'Human', scores: S(15, 13, 14, 8, 12, 10), skills: ['Athletics', 'Perception'], gear: ['Chain Mail', 'Longsword', 'Shield', 'Crossbow, light', ['Crossbow bolt', 20], ["Dungeoneer's Pack", 1]], equip: ['Chain Mail', 'Shield'], gp: 10 },
  { cls: 'Monk', name: 'Ten Willows', race: 'Elf', subrace: 'High Elf', scores: S(10, 15, 13, 12, 14, 8), skills: ['Acrobatics', 'Insight'], gear: ['Shortsword', ['Dart', 10], ["Explorer's Pack", 1]], equip: [], spells: [], gp: 5 },
  { cls: 'Paladin', name: 'Dame Orrin', race: 'Dragonborn', scores: S(15, 8, 13, 10, 12, 14), skills: ['Athletics', 'Persuasion'], gear: ['Chain Mail', 'Longsword', 'Shield', ['Javelin', 5], ["Priest's Pack", 1], 'Emblem'], equip: ['Chain Mail', 'Shield'], gp: 10 },
  { cls: 'Ranger', name: 'Thorne Ashvale', race: 'Elf', subrace: 'High Elf', scores: S(12, 15, 13, 10, 14, 8), skills: ['Nature', 'Stealth', 'Survival'], gear: ['Longbow', ['Arrow', 20], 'Quiver', 'Leather Armor', ['Shortsword', 2], ["Explorer's Pack", 1]], equip: ['Leather Armor'], gp: 10 },
  { cls: 'Rogue', name: 'Mira Quickstep', race: 'Halfling', subrace: 'Lightfoot Halfling', scores: S(8, 15, 14, 12, 10, 13), skills: ['Stealth', 'Sleight of Hand', 'Acrobatics', 'Perception'], gear: ['Rapier', 'Shortbow', ['Arrow', 20], 'Quiver', 'Leather Armor', ['Dagger', 2], ["Thieves' Tools", 1], ["Burglar's Pack", 1]], equip: ['Leather Armor'], gp: 10 },
  { cls: 'Sorcerer', name: 'Ixa Ember', race: 'Tiefling', scores: S(8, 14, 13, 12, 10, 15), skills: ['Arcana', 'Intimidation'], gear: ['Crossbow, light', ['Crossbow bolt', 20], 'Component pouch', ["Dungeoneer's Pack", 1], ['Dagger', 2]], equip: [], spells: ['Fire Bolt', 'Ray of Frost', 'Prestidigitation', 'Light', 'Magic Missile', 'Shield'], gp: 10 },
  { cls: 'Warlock', name: 'Corvin Black', race: 'Tiefling', scores: S(8, 14, 13, 12, 10, 15), skills: ['Arcana', 'Deception'], gear: ['Crossbow, light', ['Crossbow bolt', 20], 'Component pouch', ["Scholar's Pack", 1], 'Leather Armor', ['Dagger', 2]], equip: ['Leather Armor'], spells: ['Eldritch Blast', 'Mage Hand', 'Hellish Rebuke', 'Charm Person'], gp: 10 },
  { cls: 'Wizard', name: 'Pip Tinkerwell', race: 'Gnome', subrace: 'Rock Gnome', scores: S(8, 14, 13, 15, 12, 10), skills: ['Arcana', 'History'], gear: ['Quarterstaff', 'Component pouch', ["Scholar's Pack", 1], 'Spellbook'], equip: [], spells: ['Fire Bolt', 'Mage Hand', 'Light', 'Magic Missile', 'Shield', 'Sleep', 'Mage Armor', 'Detect Magic', 'Burning Hands'], gp: 10 },
];

export function inventoryFromItem(e: Entry<'items'> | undefined, name: string, qty = 1): InventoryItem {
  const it = e?.data as Item | undefined;
  return {
    id: uid('i_'),
    name: it?.name ?? name,
    qty,
    weight: it?.weight,
    ref: e ? { packId: e.packId, id: it!.id } : undefined,
    weapon: it?.weapon,
    armor: it?.armor,
  };
}

export function buildStarter(s: Starter, L: ContentLookup, entries: Entry[]): Character {
  const c = blankCharacter(s.name, false);
  c.race = { name: s.race, subrace: s.subrace, chosen: s.chosen };
  const bg = L.background('Acolyte');
  if (bg) c.background = { name: 'Acolyte' };
  c.classes = [{ name: s.cls, level: 1 }];
  c.abilities = { method: 'standard', base: s.scores };
  c.levels = syncLevels(c, L);
  c.saves = savesFor(c.classes, L);
  c.skills = [...new Set([...s.skills, ...(bg?.skills ?? []), ...(L.race(s.race)?.skills ?? [])])];
  const find = (kind: string, n: string) => entries.find((e) => e.kind === kind && e.name.toLowerCase() === n.toLowerCase());
  c.inventory = s.gear.map((g) => {
    const [n, q] = typeof g === 'string' ? [g, 1] : g;
    const inv = inventoryFromItem(find('items', n) as Entry<'items'> | undefined, n, q);
    inv.equipped = s.equip.includes(n);
    return inv;
  });
  c.coins.gp = s.gp + (bg ? 15 : 0);
  const cls = L.cls(s.cls);
  c.proficiencies = (cls?.proficiencies ?? []).join(', ');
  c.languages = 'Common';
  c.spells = (s.spells ?? []).map((n) => {
    const e = find('spells', n);
    const sp = e?.data as Spell | undefined;
    return { name: n, id: sp?.id, packId: e?.packId, level: sp?.level ?? 0, prepared: (sp?.level ?? 0) > 0 ? true : undefined, source: s.cls };
  });
  if (s.cls === 'Fighter') c.features.push({ id: uid('f_'), name: 'Fighting Style: Defense', text: 'While you are wearing armor, you gain a +1 bonus to AC.', source: 'Fighter 1' });
  if (s.cls === 'Fighter') c.overrides.ac = 19;
  return c;
}
