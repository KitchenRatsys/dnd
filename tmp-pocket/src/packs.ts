export type Spell = {
  name: string;
  level: number;
  school: string;
  classes: string[];
  text: string;
};

export type Pack = {
  id: string;
  name: string;
  abbreviation: string;
  spells: Spell[];
};

export type PackResult = { pack: Pack | null; problems: string[] };

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

export function checkPack(input: any): PackResult {
  if (input?.format !== 'dnd-pack/1') {
    return { pack: null, problems: ['This file is not a source pack.'] };
  }
  const missing = ['id', 'name', 'abbreviation'].filter((field) => !isText(input[field]));
  if (missing.length > 0) {
    return { pack: null, problems: missing.map((field) => `The pack has no "${field}".`) };
  }

  const problems: string[] = [];
  const spells: Spell[] = [];
  const list: any[] = Array.isArray(input.spells) ? input.spells : [];

  list.forEach((spell, index) => {
    if (!isText(spell?.name) || !Number.isInteger(spell.level) || !isText(spell.school)) {
      const label = isText(spell?.name) ? spell.name : `Spell ${index + 1}`;
      problems.push(`${label} was skipped: it needs a name, level and school.`);
      return;
    }
    spells.push({
      name: spell.name,
      level: spell.level,
      school: spell.school,
      classes: Array.isArray(spell.classes) ? spell.classes : [],
      text: isText(spell.text) ? spell.text : '',
    });
  });

  const { id, name, abbreviation } = input;
  return { pack: { id, name, abbreviation, spells }, problems };
}

export type SpellEntry = { key: string; packId: string; source: string; spell: Spell };

export function findSpells(packs: Pack[], search: string, packId: string): SpellEntry[] {
  const wanted = search.trim().toLowerCase();
  return packs
    .filter((pack) => packId === 'all' || pack.id === packId)
    .flatMap((pack) =>
      pack.spells.map((spell, index) => ({
        key: `${pack.id}/${index}`,
        packId: pack.id,
        source: pack.abbreviation,
        spell,
      })),
    )
    .filter((entry) => entry.spell.name.toLowerCase().includes(wanted))
    .sort((a, b) => a.spell.name.localeCompare(b.spell.name));
}
