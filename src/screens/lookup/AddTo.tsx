import { useState } from 'react';
import { Sheet, toast } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { useCharacters } from '../../store/data';
import { saveCharacter } from '../../store/characters';
import { summary } from '../../rules/factory';
import { inventoryFromItem } from '../../rules/starters';
import { uid } from '../../lib/id';
import type { Entry } from '../../content/registry';
import type { Spell, Feat, ClassDef, Subclass, Race, Background, Rule } from '../../content/types';
import type { Character } from '../../types';
import { ordinal } from '../../content/format';

const ADDABLE = ['spells', 'items', 'feats', 'classes', 'subclasses', 'races', 'backgrounds', 'rules', 'conditions'];

function addEntry(c: Character, e: Entry): [Character, string] {
  switch (e.kind) {
    case 'spells': {
      const s = e.data as Spell;
      if (c.spells.some((x) => x.name === s.name)) return [c, `${c.name} already has ${s.name}`];
      const src = c.classes.find((x) => s.classes.includes(x.name))?.name;
      return [{ ...c, spells: [...c.spells, { name: s.name, id: s.id, packId: e.packId, level: s.level, prepared: s.level > 0 ? true : undefined, source: src }] }, `Added ${s.name} to ${c.name}'s spells`];
    }
    case 'items': {
      const ex = c.inventory.find((i) => i.ref?.id === e.data.id && i.ref.packId === e.packId);
      return [{ ...c, inventory: ex ? c.inventory.map((i) => (i === ex ? { ...i, qty: i.qty + 1 } : i)) : [...c.inventory, inventoryFromItem(e as Entry<'items'>, e.name)] }, `Added ${e.name} to ${c.name}'s gear`];
    }
    case 'feats':
      return [{ ...c, feats: [...c.feats, { id: uid('f_'), name: e.name, text: (e.data as Feat).text, source: e.abbr }] }, `Added feat ${e.name}`];
    default: {
      // Any other entry becomes a feature with its text, e.g. a class feature, a trait or a rule to remember.
      const d = e.data as ClassDef & Subclass & Race & Background & Rule;
      const text = d.text ?? d.feature?.text ?? (d.features ? d.features.map((f) => `**${f.name}** (${ordinal(f.level)}). ${f.text}`).join('\n\n') : '') ?? '';
      return [{ ...c, features: [...c.features, { id: uid('f_'), name: e.name, text, source: e.abbr }] }, `Added ${e.name} to ${c.name}'s features`];
    }
  }
}

export function AddToCharacter({ e }: { e: Entry }) {
  const chars = useCharacters((s) => s.items);
  const [open, setOpen] = useState(false);
  if (!ADDABLE.includes(e.kind)) return null;
  return (
    <>
      <button className="btn sm" onClick={() => setOpen(true)}>+ Add to character</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Add ${e.displayName} to…`}>
        {chars.length === 0 && <div className="empty">No characters yet.</div>}
        {chars.map((c) => (
          <button key={c.id} className="ch" onClick={async () => { const [next, msg] = addEntry(c, e); if (next !== c) await saveCharacter(next); toast(msg); setOpen(false); }}>
            <Avatar c={c} /><span className="grow"><span className="nm">{c.name}</span><br /><span className="sub">{summary(c)}</span></span>
          </button>
        ))}
      </Sheet>
    </>
  );
}
