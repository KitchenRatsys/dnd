import { useState } from 'react';
import { Sheet, toast } from '../../components/ui';
import { useEncounters } from '../../store/data';
import { useSettings } from '../../store/settings';
import { monsterFromEntry, newEncounter, totalXp } from '../../dm/encounter';
import { uid } from '../../lib/id';
import type { Entry } from '../../content/registry';
import type { Spell } from '../../content/types';
import type { Encounter } from '../../types';

function addTo(enc: Encounter, e: Entry): Encounter {
  if (e.kind === 'monsters') {
    const ex = enc.monsters.find((m) => m.key === e.key);
    return { ...enc, monsters: ex ? enc.monsters.map((m) => (m === ex ? { ...m, qty: m.qty + 1 } : m)) : [...enc.monsters, monsterFromEntry(e as Entry<'monsters'>)] };
  }
  if (e.kind === 'spells') {
    if (enc.spells.some((s) => s.refId === e.data.id && s.packId === e.packId)) return enc;
    return { ...enc, spells: [...enc.spells, { id: uid('s_'), name: e.displayName, packId: e.packId, refId: e.data.id, level: (e.data as Spell).level }] };
  }
  return { ...enc, loot: [...enc.loot, { id: uid('l_'), name: e.displayName, packId: e.packId, refId: e.data.id, qty: 1 }] };
}

export function AddToEncounter({ e }: { e: Entry }) {
  const dm = useSettings((s) => s.dmTools);
  const encounters = useEncounters((s) => s.items);
  const put = useEncounters((s) => s.put);
  const [open, setOpen] = useState(false);
  if (!dm || !['monsters', 'spells', 'items'].includes(e.kind)) return null;
  const add = async (enc: Encounter) => {
    await put({ ...addTo(enc, e), updatedAt: Date.now() });
    toast(`Added ${e.displayName} to ${enc.name}`);
    setOpen(false);
  };
  return (
    <>
      <button className="btn sm" onClick={() => setOpen(true)}>+ Add to encounter</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Add ${e.displayName} to…`}>
        {encounters.map((enc) => (
          <button key={enc.id} className="r" onClick={() => add(enc)}><span>{enc.name}</span><span className="sub">{totalXp(enc).toLocaleString()} XP</span></button>
        ))}
        <button className="btn pri wide" style={{ marginTop: 10 }} onClick={() => add(newEncounter(`Encounter ${encounters.length + 1}`))}>+ New encounter</button>
      </Sheet>
    </>
  );
}
