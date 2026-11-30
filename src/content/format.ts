import type { Entry } from './registry';
import type { Spell, Monster, Item, ClassDef, Subclass, Race, Rule } from './types';

export const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
export const spellLevel = (s: Pick<Spell, 'level' | 'school'>) => (s.level === 0 ? `${s.school} cantrip` : `${ordinal(s.level)}-level ${s.school.toLowerCase()}`);
export const crLabel = (cr: number) => (cr === 0.125 ? '1/8' : cr === 0.25 ? '1/4' : cr === 0.5 ? '1/2' : String(cr));
export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export const KIND_LABEL: Record<string, string> = {
  spells: 'Spell', monsters: 'Monster', items: 'Item', classes: 'Class', subclasses: 'Subclass', races: 'Race', backgrounds: 'Background', feats: 'Feat', rules: 'Rule', conditions: 'Condition',
};

export function entrySummary(e: Entry): string {
  switch (e.kind) {
    case 'spells': {
      const s = e.data as Spell;
      return [spellLevel(s), s.concentration && 'concentration', s.ritual && 'ritual'].filter(Boolean).join(' · ');
    }
    case 'monsters': {
      const m = e.data as Monster;
      return `${m.size} ${m.type} · CR ${crLabel(m.cr)}`;
    }
    case 'items': {
      const i = e.data as Item;
      return [cap(i.type === 'gear' ? 'adventuring gear' : i.type), i.rarity?.toLowerCase(), i.attunement && 'attunement'].filter(Boolean).join(' · ');
    }
    case 'classes': return `Class · hit die d${(e.data as ClassDef).hitDie}`;
    case 'subclasses': return `${(e.data as Subclass).class} subclass`;
    case 'races': return `Race · speed ${(e.data as Race).speed} ft.`;
    case 'rules': return (e.data as Rule).category ?? 'Rule';
    default: return KIND_LABEL[e.kind];
  }
}
