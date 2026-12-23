import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Header, Sheet as BottomSheet, confirmSheet, toast } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { Markdown } from '../../components/Markdown';
import { EntryPicker } from '../../components/Pickers';
import { useCharacters } from '../../store/data';
import { cloneCharacter, exportCharacter, saveAsTemplate, saveCharacter } from '../../store/characters';
import { useLookup } from '../../rules/content-lookup';
import { derive, type Stat } from '../../rules/character';
import { summary } from '../../rules/factory';
import { inventoryFromItem } from '../../rules/starters';
import { ABILITIES } from '../../content/types';
import { pickImage } from '../../lib/files';
import { signed } from '../../lib/dice';
import { uid } from '../../lib/id';
import { useSettings } from '../../store/settings';
import { useSheetTab } from '../../store/nav';
import type { Character, Feature } from '../../types';
import { StatSheet } from './StatSheet';
import { ClassTab, FeatsTab, OriginTab, SpellsTab, type TabProps } from './SheetViews';

const TABS = ['core', 'skills', 'spells', 'class', 'feats', 'origin', 'gear', 'notes'] as const;
type Tab = (typeof TABS)[number];

export function useCharacter(): [Character | undefined, (c: Character) => void, boolean] {
  const { id } = useParams();
  const c = useCharacters((s) => s.byId(id));
  const loaded = useCharacters((s) => s.loaded);
  return [c, saveCharacter, loaded];
}

export function CharacterSheet() {
  const [c, save, loaded] = useCharacter();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(params.get('edit') === '1');
  const remembered = useSheetTab((s) => (c ? s.tabs[c.id] : undefined));
  const tab = TABS.find((t) => t === (params.get('tab') ?? remembered)) ?? 'core';
  const top = useRef<HTMLDivElement>(null);
  const setTab = (t: Tab) => {
    if (c) useSheetTab.getState().set(c.id, t);
    setParams((p) => { p.set('tab', t); return p; }, { replace: true, preventScrollReset: true });
    // When scrolled into a long list, start the next view from its top.
    if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView();
  };
  const [statOpen, setStatOpen] = useState<{ stat: Stat; mod?: boolean } | null>(null);
  const L = useLookup();
  const d = useMemo(() => (c ? derive(c, L) : null), [c, L]);
  const nav = useNavigate();
  useEffect(() => { if (c?.draft) nav(`/characters/${c.id}/wizard`, { replace: true }); }, [c, nav]);
  if (!c || !d) return <><Header title="Character" back="/characters" /><div className="empty">{loaded ? 'Character not found.' : 'Loading…'}</div></>;

  const update = (patch: Partial<Character>) => save({ ...c, ...patch });
  const override = (key: string, value: number | undefined) => {
    const o = { ...c.overrides };
    if (value === undefined) delete o[key]; else o[key] = value;
    update({ overrides: o });
  };
  const tap = (stat: Stat, mod?: boolean) => setStatOpen({ stat, mod });
  const hp = c.play?.hp ?? d.maxHp.value;

  return (
    <div className={editing ? 'editing' : ''}>
      <Header title="" back="/characters" actions={<>
        <button className={`btn sm ${editing ? 'pri' : ''}`} onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit'}</button>
        <Link className="btn sm pri" to={`/characters/${c.id}/play`}>Play</Link>
      </>} />
      <div className="row" style={{ marginTop: -8 }}>
        <Avatar c={c} large onClick={async () => { const p = await pickImage(); if (p) update({ portrait: p }); }} />
        <div className="grow">
          {editing
            ? <input className="input" style={{ fontSize: 20, fontWeight: 800 }} value={c.name} aria-label="Name" onChange={(e) => update({ name: e.target.value })} />
            : <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.1, letterSpacing: '-.02em' }}>{c.name}</h1>}
          <div className="sub">{summary(c)}{c.background ? ` · ${c.background.name}` : ''}</div>
          <div className="sub">HP {hp}/{d.maxHp.value}{c.play?.temp ? ` (+${c.play.temp} temp)` : ''}</div>
        </div>
      </div>
      {editing && <div className="card edit" style={{ fontSize: 14, marginTop: 10 }}><b>Editing.</b> Tap any value to change it. A gold dot marks values you've overridden.</div>}
      {d.warnings.length > 0 && <div className="card warn" style={{ fontSize: 13, marginTop: 10 }}>{d.warnings.map((w) => <div key={w}>⚠ {w}</div>)}</div>}

      <div className="stats">
        <StatBox s={d.ac} label="AC" onTap={tap} />
        <StatBox s={d.maxHp} label="Max HP" onTap={tap} />
        <StatBox s={d.initiative} label="Init" onTap={(s) => tap(s, true)} mod />
        <StatBox s={d.speed} label="Speed" onTap={tap} />
        <StatBox s={d.prof} label="Prof" onTap={(s) => tap(s, true)} mod />
      </div>

      <div ref={top} />
      <div className="tabs fit" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </div>

      {tab === 'core' && <CoreTab c={c} d={d} editing={editing} update={update} tap={tap} />}
      {tab === 'skills' && <SkillsTab c={c} d={d} editing={editing} update={update} tap={tap} />}
      {tab === 'spells' && <SpellsTab key={c.id} c={c} d={d} editing={editing} update={update} tap={tap} />}
      {tab === 'class' && <ClassTab c={c} d={d} editing={editing} update={update} tap={tap} />}
      {tab === 'feats' && <FeatsTab c={c} d={d} editing={editing} update={update} tap={tap} />}
      {tab === 'origin' && <OriginTab c={c} d={d} editing={editing} update={update} tap={tap} />}
      {tab === 'gear' && <GearTab c={c} d={d} editing={editing} update={update} tap={tap} />}
      {tab === 'notes' && <NotesTab c={c} d={d} editing={editing} update={update} tap={tap} />}

      <StatSheet stat={statOpen?.stat ?? null} asModifier={statOpen?.mod} editing={editing} onClose={() => setStatOpen(null)} onOverride={override} />
    </div>
  );
}

function StatBox({ s, label, onTap, mod }: { s: Stat; label: string; onTap: (s: Stat) => void; mod?: boolean }) {
  return (
    <button className={`st ${s.overridden ? 'ovr' : ''}`} onClick={() => onTap(s)} aria-label={`${s.label} ${s.value}`}>
      <b>{mod ? signed(s.value) : s.value}</b><span>{label}</span>
    </button>
  );
}

function CoreTab({ c, d, editing, update, tap }: TabProps) {
  const nav = useNavigate();
  const [tplName, setTplName] = useState<string | null>(null);
  return (
    <>
      <div className="g3">
        {ABILITIES.map((a) => {
          const s = d.scores[a];
          const sv = d.saves[a];
          return (
            <div key={a} style={{ position: 'relative' }}>
              <button className={`ab ${s.overridden ? 'ovr' : ''}`} onClick={() => tap(s)}>
                <div className="k">{a.toUpperCase()}</div>
                <div className="m">{signed(d.mods[a])}</div>
                <div className="s">{s.value}</div>
              </button>
              <button className={`chip ${sv.overridden ? 'ovr' : ''}`} style={{ width: '100%', marginTop: 4, position: 'relative' }} onClick={() => tap(sv, true)}>
                {sv.proficient && <span className="dot f" style={{ margin: '0 4px 0 0' }} />}save {signed(sv.value)}
              </button>
            </div>
          );
        })}
      </div>
      {editing && (
        <>
          <div className="lab">Saving throw proficiencies</div>
          <div className="chips">{ABILITIES.map((a) => <button key={a} className={`chip ${c.saves.includes(a) ? 'on' : ''}`} onClick={() => update({ saves: c.saves.includes(a) ? c.saves.filter((x) => x !== a) : [...c.saves, a] })}>{a.toUpperCase()}</button>)}</div>
        </>
      )}
      <button className="li" onClick={() => tap(d.passive)}><span>Passive Perception</span><span className="v">{d.passive.value}{d.passive.overridden && <span className="gdot" />}</span></button>
      <div className="li"><span>Hit dice</span><span className="v">{d.hitDice.map((h) => `${h.count}d${h.die}`).join(' + ') || '—'}</span></div>
      <EditableLine label="Languages" value={c.languages} editing={editing} onChange={(languages) => update({ languages })} />
      <EditableLine label="Proficiencies" value={c.proficiencies} editing={editing} onChange={(proficiencies) => update({ proficiencies })} />
      {d.resources.length > 0 && <div className="li"><span>Class resources</span><span className="sub" style={{ textAlign: 'right' }}>{d.resources.map((r) => `${r.name} ${r.max}`).join(' · ')}</span></div>}

      <button className="btn pri wide" style={{ marginTop: 12 }} onClick={() => nav(`/characters/${c.id}/levelup`)}>Level up to {d.level + 1}</button>
      {editing && <button className="btn wide" style={{ marginTop: 8 }} onClick={() => { update({ wizardStep: 1 }); nav(`/characters/${c.id}/wizard`); }}>Change race, classes or scores in the wizard</button>}

      <Features c={c} editing={editing} update={update} />

      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn sm grow" onClick={() => exportCharacter(c).catch(() => toast('Could not export that file.'))}>Export .json</button>
        <button className="btn sm grow" onClick={() => setTplName(`${c.name} build`)}>Save as template</button>
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn sm grow" onClick={async () => { const copy = cloneCharacter(c, { name: `${c.name} (copy)` }); await saveCharacter(copy); nav(`/characters/${copy.id}`); }}>Duplicate</button>
        <button className="btn sm grow danger" onClick={async () => { if (await confirmSheet(`Delete ${c.name}? This can't be undone unless you have a backup.`, 'Delete')) { await useCharacters.getState().remove(c.id); nav('/characters', { replace: true }); } }}>Delete</button>
      </div>
      <BottomSheet open={tplName !== null} onClose={() => setTplName(null)} title="Save as template">
        <label className="fld">Template name<input className="input" value={tplName ?? ''} onChange={(e) => setTplName(e.target.value)} /></label>
        <button className="btn pri wide" onClick={async () => { await saveAsTemplate(c, tplName || c.name); setTplName(null); toast('Template saved. Find it under New character.'); }}>Save</button>
      </BottomSheet>
    </>
  );
}

function EditableLine({ label, value, editing, onChange }: { label: string; value: string; editing: boolean; onChange: (v: string) => void }) {
  return editing
    ? <label className="fld" style={{ marginTop: 8 }}>{label}<input className="input" value={value} onChange={(e) => onChange(e.target.value)} /></label>
    : <div className="li"><span>{label}</span><span className="sub" style={{ textAlign: 'right' }}>{value || '—'}</span></div>;
}

function Features({ c, editing, update }: { c: Character; editing: boolean; update: (p: Partial<Character>) => void }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Feature>({ id: '', name: '', text: '' });
  return (
    <>
      {c.features.length > 0 && (
        <details className="card" style={{ padding: '10px 14px' }} open>
          <summary><b>Custom features</b> <span className="sub">· {c.features.length}</span></summary>
          {c.features.map((f) => (
            <div key={f.id} style={{ marginTop: 10 }}>
              <div className="row sp"><b>{f.name}</b>{f.source && <span className="sub">{f.source}</span>}{editing && <button className="btn sm ghost" onClick={() => update({ features: c.features.filter((x) => x.id !== f.id) })}>✕</button>}</div>
              <Markdown text={f.text} />
            </div>
          ))}
        </details>
      )}
      <button className="btn sm" style={{ marginTop: 14 }} onClick={() => { setDraft({ id: uid('f_'), name: '', text: '' }); setAdding(true); }}>+ Custom feature or feat</button>
      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Add a feature">
        <label className="fld">Name<input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
        <label className="fld">Description<textarea className="input" value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} /></label>
        <div className="row">
          <button className="btn grow" onClick={() => { if (draft.name) update({ feats: [...c.feats, draft] }); setAdding(false); }}>Add as feat</button>
          <button className="btn pri grow" onClick={() => { if (draft.name) update({ features: [...c.features, draft] }); setAdding(false); }}>Add as feature</button>
        </div>
      </BottomSheet>
    </>
  );
}

function SkillsTab({ c, d, editing, update, tap }: TabProps) {
  const toggle = (name: string) => {
    if (c.expertise.includes(name)) update({ expertise: c.expertise.filter((x) => x !== name), skills: c.skills.filter((x) => x !== name) });
    else if (c.skills.includes(name)) update({ expertise: [...c.expertise, name] });
    else update({ skills: [...c.skills, name] });
  };
  return (
    <>
      {editing && <p className="sub">Tap the dot to cycle: none → proficient → expertise. Tap the value to override.</p>}
      {d.skills.map((s) => (
        <div className="li" key={s.key}>
          <span className="row" style={{ gap: 0 }}>
            {editing
              ? <button className="btn sm ghost" style={{ padding: '0 6px 0 0' }} onClick={() => toggle(s.label)} aria-label={`Proficiency in ${s.label}`}><span className={`dot ${s.expertise ? 'x' : s.proficient ? 'f' : ''}`} /></button>
              : <span className={`dot ${s.expertise ? 'x' : s.proficient ? 'f' : ''}`} />}
            {s.label} <span className="sub" style={{ marginLeft: 6 }}>{s.ability.toUpperCase()}</span>
          </span>
          <button className="btn sm ghost v" onClick={() => tap(s, true)}>{signed(s.value)}{s.overridden && <span className="gdot" />}</button>
        </div>
      ))}
      <p className="sub"><span className="dot f" />proficient <span className="dot x" style={{ marginLeft: 10 }} />expertise</p>
    </>
  );
}

function GearTab({ c, d, editing, update }: TabProps) {
  const enc = useSettings((s) => s.rules.encumbrance);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');
  const weight = c.inventory.reduce((a, i) => a + (i.weight ?? 0) * i.qty, 0);
  const str = d.scores.str.value;
  const setItem = (id: string, patch: Partial<Character['inventory'][number]>) => update({ inventory: c.inventory.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  return (
    <>
      {c.inventory.map((it) => (
        <div className="li" key={it.id}>
          <span>
            {it.ref ? <Link to={`/lookup/${it.ref.packId}/items/${it.ref.id}`} style={{ color: 'var(--ink)', textDecoration: 'none' }}>{it.name}</Link> : it.name}
            {it.qty > 1 && ` ×${it.qty}`} {it.equipped && <span className="tag g">{it.armor ? 'worn' : 'equipped'}</span>}
            {it.weapon && <div className="sub">{it.weapon.damage} {it.weapon.damageType.toLowerCase()}{it.weapon.properties.length ? ` · ${it.weapon.properties.join(', ')}` : ''}</div>}
          </span>
          {editing ? (
            <span className="row" style={{ gap: 4 }}>
              <button className="btn sm" aria-label="Less" onClick={() => setItem(it.id, { qty: Math.max(1, it.qty - 1) })}>−</button>
              <button className="btn sm" aria-label="More" onClick={() => setItem(it.id, { qty: it.qty + 1 })}>+</button>
              {(it.armor || it.weapon) && <button className={`chip ${it.equipped ? 'on' : ''}`} onClick={() => setItem(it.id, { equipped: !it.equipped })}>{it.armor ? 'Wear' : 'Equip'}</button>}
              <button className="btn sm ghost" aria-label={`Remove ${it.name}`} onClick={() => update({ inventory: c.inventory.filter((x) => x.id !== it.id) })}>✕</button>
            </span>
          ) : (
            <span className="sub">{it.weight ? `${+(it.weight * it.qty).toFixed(2)} lb` : ''}</span>
          )}
        </div>
      ))}
      {c.inventory.length === 0 && <div className="empty">No gear yet.</div>}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn sm" onClick={() => setOpen(true)}>+ Add item</button>
        <input className="input grow" style={{ padding: '6px 10px' }} placeholder="Or type a custom item" value={custom} onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && custom.trim()) { update({ inventory: [...c.inventory, { id: uid('i_'), name: custom.trim(), qty: 1 }] }); setCustom(''); } }} />
      </div>
      <div className="lab">Coins</div>
      <div className="g3" style={{ gridTemplateColumns: 'repeat(5,minmax(0,1fr))' }}>
        {(['cp', 'sp', 'ep', 'gp', 'pp'] as const).map((k) => (
          <label key={k} className="fld" style={{ textAlign: 'center' }}>{k}
            <input className="input" style={{ textAlign: 'center', padding: '8px 4px' }} type="number" inputMode="numeric" value={c.coins[k]} onChange={(e) => update({ coins: { ...c.coins, [k]: Number(e.target.value) || 0 } })} />
          </label>
        ))}
      </div>
      <div className="li"><span>Total weight</span><span className="v">{+weight.toFixed(1)} lb</span></div>
      {enc && (
        <div className={`card ${weight > str * 10 ? 'warn' : ''}`} style={{ fontSize: 14, marginTop: 8 }}>
          Encumbrance: {weight > str * 10 ? 'heavily encumbered (speed −20, disadvantage)' : weight > str * 5 ? 'encumbered (speed −10)' : 'unencumbered'} · carry {str * 15} lb max
        </div>
      )}
      <EntryPicker open={open} onClose={() => setOpen(false)} kind="items" title="Add items" multi
        selected={(e) => c.inventory.some((i) => i.ref?.id === e.data.id && i.ref.packId === e.packId)}
        onPick={(e) => {
          const ex = c.inventory.find((i) => i.ref?.id === e.data.id && i.ref.packId === e.packId);
          update({ inventory: ex ? c.inventory.map((i) => (i === ex ? { ...i, qty: i.qty + 1 } : i)) : [...c.inventory, inventoryFromItem(e, e.name)] });
        }} />
    </>
  );
}

function NotesTab({ c, update }: TabProps) {
  return (
    <>
      <label className="fld">Alignment<input className="input" value={c.alignment ?? ''} onChange={(e) => update({ alignment: e.target.value })} /></label>
      <label className="fld">Notes<textarea className="input" style={{ minHeight: 260 }} value={c.notes} placeholder="Backstory, allies, debts, quest notes…" onChange={(e) => update({ notes: e.target.value })} /></label>
    </>
  );
}

export type { ReactNode };
