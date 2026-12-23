import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Header, Stepper, confirmSheet, toast } from '../../components/ui';
import { EntryPicker } from '../../components/Pickers';
import { useEncounters } from '../../store/data';
import { useSettings } from '../../store/settings';
import { useContent, entryKey } from '../../content/registry';
import { crLabel, ordinal } from '../../content/format';
import type { Spell, Item } from '../../content/types';
import type { Encounter, EncounterRun } from '../../types';
import { monsterFromEntry, startRun, runNextRound, totalXp, monsterCount, exportEncounter } from '../../dm/encounter';
import { durationRounds, formatRounds } from '../../play/engine';
import { uid } from '../../lib/id';
import { roll } from '../../lib/dice';
import { showRolls } from '../../components/RollHost';
import { spellDamage } from '../../rules/attacks';

export function EncounterScreen() {
  const { id } = useParams();
  const enc = useEncounters((s) => s.byId(id));
  const loaded = useEncounters((s) => s.loaded);
  const put = useEncounters((s) => s.put);
  const party = useSettings((s) => s.party);
  const nav = useNavigate();
  const [pick, setPick] = useState<null | 'monsters' | 'spells' | 'items'>(null);
  const [lootText, setLootText] = useState('');
  if (!enc) return <><Header title="Encounter" back="/dm" /><div className="empty">{loaded ? 'Encounter not found.' : 'Loading…'}</div></>;
  const save = (patch: Partial<Encounter>) => put({ ...enc, ...patch, updatedAt: Date.now() });

  if (enc.run) return <RunMode enc={enc} save={save} />;

  const xp = totalXp(enc);
  return (
    <>
      <Header title="" back="/dm" actions={<>
        <button className="btn sm" onClick={() => exportEncounter(enc).catch(() => toast('Could not export that file.'))}>Export</button>
        <button className="btn sm pri" disabled={!enc.monsters.length} onClick={() => save({ run: startRun(enc) })}>Run</button>
      </>} />
      <input className="input" style={{ fontSize: 22, fontWeight: 800, marginTop: -8 }} value={enc.name} aria-label="Encounter name" onChange={(e) => save({ name: e.target.value })} />
      <div className="card row sp" style={{ marginTop: 10 }}>
        <span>{monsterCount(enc)} monsters</span>
        <b style={{ fontSize: 20 }}>{xp.toLocaleString()} XP</b>
      </div>
      {party.length > 0 && xp > 0 && <p className="sub">{Math.round(xp / party.length).toLocaleString()} XP each for {party.length} players (levels {party.map((p) => p.level).join(', ')})</p>}

      <div className="lab">Monsters</div>
      {enc.monsters.map((m) => (
        <div className="li" key={m.key}>
          <span>
            {m.packId && m.monsterId ? <Link to={`/lookup/${m.packId}/monsters/${m.monsterId}`} style={{ color: 'var(--ink)', textDecoration: 'none' }}><b>{m.name}</b></Link> : <b>{m.name}</b>}
            <br /><span className="sub">CR {m.cr != null ? crLabel(m.cr) : '?'} · {m.xp} XP · AC {m.ac} · HP {m.hp}</span>
          </span>
          <Stepper label={`${m.name} quantity`} value={m.qty} min={0} max={99} onChange={(q) => save({ monsters: q === 0 ? enc.monsters.filter((x) => x.key !== m.key) : enc.monsters.map((x) => (x.key === m.key ? { ...x, qty: q } : x)) })} />
        </div>
      ))}
      <button className="btn sm" style={{ marginTop: 8 }} onClick={() => setPick('monsters')}>+ Monster</button>

      <div className="lab">Spells</div>
      {enc.spells.map((s) => (
        <div className="li" key={s.id}>
          <span>{s.packId && s.refId ? <Link to={`/lookup/${s.packId}/spells/${s.refId}`} style={{ color: 'var(--ink)', textDecoration: 'none' }}>{s.name}</Link> : s.name} <span className="sub">{s.level ? ordinal(s.level) : 'cantrip'}</span></span>
          <button className="btn sm ghost" aria-label={`Remove ${s.name}`} onClick={() => save({ spells: enc.spells.filter((x) => x.id !== s.id) })}>✕</button>
        </div>
      ))}
      <button className="btn sm" style={{ marginTop: 8 }} onClick={() => setPick('spells')}>+ Spell</button>

      <div className="lab">Loot</div>
      {enc.loot.map((l) => (
        <div className="li" key={l.id}>
          <span>{l.packId && l.refId ? <Link to={`/lookup/${l.packId}/items/${l.refId}`} style={{ color: 'var(--ink)', textDecoration: 'none' }}>{l.name}</Link> : l.name}{l.qty && l.qty > 1 ? ` ×${l.qty}` : ''}</span>
          <button className="btn sm ghost" aria-label={`Remove ${l.name}`} onClick={() => save({ loot: enc.loot.filter((x) => x.id !== l.id) })}>✕</button>
        </div>
      ))}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn sm" onClick={() => setPick('items')}>+ Item</button>
        <input className="input grow" style={{ padding: '6px 10px' }} placeholder="Or type loot, e.g. 120 gp" value={lootText} onChange={(e) => setLootText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && lootText.trim()) { save({ loot: [...enc.loot, { id: uid('l_'), name: lootText.trim() }] }); setLootText(''); } }} />
      </div>

      <div className="lab">Notes</div>
      <textarea className="input" value={enc.notes} placeholder="Setup, tactics, read-aloud text…" onChange={(e) => save({ notes: e.target.value })} />

      <button className="btn sm danger" style={{ marginTop: 16 }} onClick={async () => { if (await confirmSheet(`Delete ${enc.name}?`, 'Delete')) { await useEncounters.getState().remove(enc.id); nav('/dm', { replace: true }); } }}>Delete encounter</button>

      <EntryPicker open={pick === 'monsters'} onClose={() => setPick(null)} kind="monsters" title="Add monsters" multi
        selected={(e) => enc.monsters.some((m) => m.key === e.key)}
        onPick={(e) => {
          const ex = enc.monsters.find((m) => m.key === e.key);
          save({ monsters: ex ? enc.monsters.map((m) => (m === ex ? { ...m, qty: m.qty + 1 } : m)) : [...enc.monsters, monsterFromEntry(e)] });
        }} />
      <EntryPicker open={pick === 'spells'} onClose={() => setPick(null)} kind="spells" title="Add spells" multi
        selected={(e) => enc.spells.some((s) => s.refId === e.data.id && s.packId === e.packId)}
        onPick={(e) => { if (!enc.spells.some((s) => s.refId === e.data.id && s.packId === e.packId)) save({ spells: [...enc.spells, { id: uid('s_'), name: e.displayName, packId: e.packId, refId: e.data.id, level: (e.data as Spell).level }] }); }} />
      <EntryPicker open={pick === 'items'} onClose={() => setPick(null)} kind="items" title="Add loot" multi
        onPick={(e) => save({ loot: [...enc.loot, { id: uid('l_'), name: e.displayName, packId: e.packId, refId: (e.data as Item).id, qty: 1 }] })} />
    </>
  );
}

function RunMode({ enc, save }: { enc: Encounter; save: (p: Partial<Encounter>) => void }) {
  const run = enc.run!;
  const byKey = useContent((s) => s.byKey);
  const [amt, setAmt] = useState(5);
  const setRun = (r: EncounterRun) => save({ run: r });
  const hit = (cid: string, delta: number) => setRun({ ...run, combatants: run.combatants.map((c) => (c.id === cid ? { ...c, hp: Math.max(0, Math.min(c.max, c.hp + delta)) } : c)) });
  const cast = (s: Encounter['spells'][number]) => {
    const spell = s.packId && s.refId ? (byKey.get(entryKey(s.packId, 'spells', s.refId))?.data as Spell | undefined) : undefined;
    const rounds = spell ? durationRounds(spell.duration) : null;
    let effects = run.effects;
    if (spell?.concentration) effects = effects.map((e) => (e.concentration && e.expiredAt === undefined ? { ...e, expiredAt: run.round, rounds: 0 } : e));
    if (rounds !== 0) effects = [...effects, { id: uid('e_'), name: s.name, rounds, concentration: !!spell?.concentration }];
    setRun({ ...run, effects });
    const dmg = spell ? spellDamage(spell, spell.level || 1, 5) : undefined;
    if (dmg) showRolls(s.name, [{ label: `${spell?.damage?.type ?? ''} damage`.trim(), result: roll(dmg) }]);
    else toast(`Cast ${s.name}${rounds ? ` · ${formatRounds(rounds)}` : ''}`);
  };
  const alive = run.combatants.filter((c) => c.hp > 0).length;
  return (
    <>
      <Header title={enc.name} back="/dm" actions={<button className="btn sm" onClick={async () => { if (await confirmSheet('End the encounter? HP tracking resets.', 'End')) save({ run: undefined }); }}>End</button>} />
      <div className="card row sp">
        <div><div className="sub">Run mode</div><b style={{ fontSize: 24 }}>Round {run.round}</b></div>
        <button className="btn pri" onClick={() => setRun(runNextRound(run))}>Next round</button>
      </div>
      {run.effects.length > 0 && (
        <div className="card">
          <b>Effects</b>
          {run.effects.map((e) => (
            <div className="li" key={e.id} style={{ opacity: e.expiredAt !== undefined ? 0.5 : 1 }}>
              <span>{e.concentration && <span className="tag" style={{ marginRight: 6 }}>C</span>}{e.name}</span>
              <span className="row" style={{ gap: 6 }}>
                <span className="sub">{e.expiredAt !== undefined ? 'expired' : e.rounds === null ? 'ongoing' : formatRounds(e.rounds)}</span>
                <button className="btn sm ghost" aria-label={`Remove ${e.name}`} onClick={() => setRun({ ...run, effects: run.effects.filter((x) => x.id !== e.id) })}>✕</button>
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="row sp" style={{ margin: '6px 0' }}>
        <span className="sub">{alive} of {run.combatants.length} standing</span>
        <span className="row" style={{ gap: 6 }}><span className="sub">Amount</span><Stepper label="amount" value={amt} min={1} max={999} onChange={setAmt} /></span>
      </div>
      {run.combatants.map((c) => {
        const m = enc.monsters.find((x) => x.key === c.monsterKey);
        const pct = (c.hp / c.max) * 100;
        return (
          <div className="card" key={c.id} style={{ opacity: c.hp === 0 ? 0.55 : 1 }}>
            <div className="row sp">
              <span>
                {m?.packId && m.monsterId ? <Link to={`/lookup/${m.packId}/monsters/${m.monsterId}`} style={{ color: 'var(--ink)' }}><b>{c.name}</b></Link> : <b>{c.name}</b>}
                <span className="sub"> · AC {c.ac}</span>
              </span>
              <b style={{ fontVariantNumeric: 'tabular-nums' }}>{c.hp}/{c.max}</b>
            </div>
            <div className={`bar ${pct < 35 ? 'low' : ''}`}><i style={{ width: `${pct}%` }} /></div>
            <div className="row" style={{ marginTop: 8, gap: 6 }}>
              <button className="btn sm pri grow" onClick={() => hit(c.id, -amt)}>−{amt}</button>
              <button className="btn sm grow" onClick={() => hit(c.id, amt)}>+{amt}</button>
              <input className="input num" style={{ padding: '6px', width: 64 }} type="number" inputMode="numeric" aria-label={`${c.name} HP`} value={c.hp}
                onChange={(e) => setRun({ ...run, combatants: run.combatants.map((x) => (x.id === c.id ? { ...x, hp: Math.max(0, Number(e.target.value) || 0) } : x)) })} />
            </div>
          </div>
        );
      })}
      {enc.spells.length > 0 && (
        <div className="card">
          <b>Spells</b>
          {enc.spells.map((s) => (
            <div className="li" key={s.id}>
              <span>{s.packId && s.refId ? <Link to={`/lookup/${s.packId}/spells/${s.refId}`} style={{ color: 'var(--ink)', textDecoration: 'none' }}>{s.name}</Link> : s.name}</span>
              <button className="btn sm pri" onClick={() => cast(s)}>Cast</button>
            </div>
          ))}
        </div>
      )}
      {enc.notes && <div className="card" style={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{enc.notes}</div>}
      {enc.loot.length > 0 && <div className="card" style={{ fontSize: 14 }}><b>Loot</b><div>{enc.loot.map((l) => l.name + (l.qty && l.qty > 1 ? ` ×${l.qty}` : '')).join(', ')}</div></div>}
    </>
  );
}
