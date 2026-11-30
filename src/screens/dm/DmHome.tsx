import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Header, Sheet, Stepper, toast } from '../../components/ui';
import { useEncounters, useCharacters } from '../../store/data';
import { useSettings } from '../../store/settings';
import { monsterCount, newEncounter, parseEncounterFile, totalXp } from '../../dm/encounter';
import { pickJson } from '../../lib/files';
import { uid } from '../../lib/id';
import { totalLevel } from '../../rules/character';

export function DmHome() {
  const encounters = useEncounters((s) => s.items);
  const put = useEncounters((s) => s.put);
  const party = useSettings((s) => s.party);
  const update = useSettings((s) => s.update);
  const chars = useCharacters((s) => s.items);
  const nav = useNavigate();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [level, setLevel] = useState(1);

  const create = async () => {
    const e = newEncounter(`Encounter ${encounters.length + 1}`);
    await put(e);
    nav(`/dm/${e.id}`);
  };
  const importEnc = async () => {
    try {
      const json = await pickJson();
      if (json == null) return;
      const e = parseEncounterFile(json);
      if (!e) return toast('That file is not an encounter from this app.');
      const copy = useEncounters.getState().byId(e.id) ? { ...e, id: uid('enc_') } : e;
      await put({ ...copy, updatedAt: Date.now() });
      toast(`Imported ${e.name}`);
    } catch {
      toast('Could not read that file.');
    }
  };
  const avg = party.length ? (party.reduce((a, p) => a + p.level, 0) / party.length).toFixed(1) : null;

  return (
    <>
      <Header title="DM" actions={<button className="btn sm" onClick={importEnc}>Import</button>} />
      <div className="lab">Party</div>
      <div className="card">
        {party.length === 0 && <p className="sub" style={{ margin: 0 }}>Add your players to plan encounters against.</p>}
        {party.map((m) => (
          <div className="li" key={m.id}>
            <span>{m.name}</span>
            <span className="row" style={{ gap: 6 }}>
              <Stepper label={`${m.name} level`} value={m.level} min={1} max={20} onChange={(lv) => update({ party: party.map((x) => (x.id === m.id ? { ...x, level: lv } : x)) })} />
              <button className="btn sm ghost" aria-label={`Remove ${m.name}`} onClick={() => update({ party: party.filter((x) => x.id !== m.id) })}>✕</button>
            </span>
          </div>
        ))}
        <div className="row sp" style={{ marginTop: 8 }}>
          <span className="sub">{party.length ? `${party.length} player${party.length > 1 ? "s" : ""} · average level ${avg}` : ''}</span>
          <button className="btn sm" onClick={() => { setName(''); setLevel(1); setAdding(true); }}>+ Player</button>
        </div>
      </div>

      <div className="lab">Encounters</div>
      {encounters.length === 0 && <div className="empty">No encounters yet.</div>}
      {[...encounters].sort((a, b) => b.updatedAt - a.updatedAt).map((e) => (
        <Link key={e.id} className="ch" to={`/dm/${e.id}`}>
          <span className="grow">
            <span className="nm">{e.name}</span> {e.run && <span className="tag">Running · round {e.run.round}</span>}<br />
            <span className="sub">{monsterCount(e)} monsters · {totalXp(e).toLocaleString()} XP{e.spells.length ? ` · ${e.spells.length} spell${e.spells.length > 1 ? 's' : ''}` : ''}{e.loot.length ? ` · ${e.loot.length} loot` : ''}</span>
          </span>
          <span className="sub">›</span>
        </Link>
      ))}
      <button className="btn pri wide" onClick={create}>+ New encounter</button>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a player">
        <label className="fld">Name<input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
        <div className="row sp" style={{ marginBottom: 12 }}><span>Level</span><Stepper label="Level" value={level} min={1} max={20} onChange={setLevel} /></div>
        <button className="btn pri wide" onClick={() => { if (name.trim()) update({ party: [...party, { id: uid('p_'), name: name.trim(), level }] }); setAdding(false); }}>Add</button>
        {chars.filter((c) => !c.draft && !party.some((p) => p.name === c.name)).length > 0 && (
          <>
            <div className="lab">Or from your characters</div>
            {chars.filter((c) => !c.draft && !party.some((p) => p.name === c.name)).map((c) => (
              <button key={c.id} className="r" onClick={() => { update({ party: [...party, { id: uid('p_'), name: c.name, level: Math.max(1, totalLevel(c)) }] }); setAdding(false); }}>
                <span>{c.name}</span><span className="sub">level {totalLevel(c)}</span>
              </button>
            ))}
          </>
        )}
      </Sheet>
    </>
  );
}
