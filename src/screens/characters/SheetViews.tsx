import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Seg, Toggle, toast } from '../../components/ui';
import { Fold } from '../../components/Fold';
import { Markdown } from '../../components/Markdown';
import { EntryPicker } from '../../components/Pickers';
import { findByName, useContent, useEntries, type Entry } from '../../content/registry';
import { useLookup } from '../../rules/content-lookup';
import type { Derived, Stat } from '../../rules/character';
import { chosenFeats, classMaxSpellLevel, classSpells, dropFeat, meetsPrerequisite, openAsiSlots, takeFeat } from '../../rules/views';
import { ABILITIES, type Ability, type Feat, type LevelFeature, type Spell } from '../../content/types';
import { ordinal } from '../../content/format';
import { signed } from '../../lib/dice';
import { uid } from '../../lib/id';
import type { Character, SpellRef } from '../../types';
import { SpellView } from '../lookup/Detail';

export type TabProps = { c: Character; d: Derived; editing: boolean; update: (p: Partial<Character>) => void; tap: (s: Stat, mod?: boolean) => void };

const bonusText = (b: Partial<Record<Ability, number>>) => Object.entries(b).filter(([, v]) => v).map(([k, v]) => `${k.toUpperCase()} ${signed(v!)}`).join(', ');
const levelName = (lv: number) => (lv === 0 ? 'Cantrips' : `${ordinal(lv)} level`);

// ---------- Spells

const spellFacts = (s: Spell) => `${s.castingTime} · ${s.range}`;
const SpellTags = ({ s }: { s: Spell }) => (<>{s.concentration && <span className="tag g fx-tag">Conc.</span>}{s.ritual && <span className="tag g fx-tag">Ritual</span>}</>);

export function SpellsTab(props: TabProps) {
  const { c, d, tap } = props;
  const L = useLookup();
  const listClasses = c.classes.filter((x) => L.cls(x.name)?.spellcasting);
  const [view, setView] = useState<'mine' | 'list'>(c.spells.length || !listClasses.length ? 'mine' : 'list');
  return (
    <>
      {d.casters.map((x) => (
        <div key={x.className}>
          {d.casters.length > 1 && <div className="lab">{x.className}</div>}
          <button className="li" onClick={() => tap(x.dc)}><span>Spell save DC</span><span className="v">{x.dc.value}{x.dc.overridden && <span className="gdot" />}</span></button>
          <button className="li" onClick={() => tap(x.attack, true)}><span>Spell attack</span><span className="v">{signed(x.attack.value)}{x.attack.overridden && <span className="gdot" />}</span></button>
          <div className="sub" style={{ padding: '6px 2px' }}>{[x.cantrips && `${x.cantrips} cantrips`, x.known && `${x.known} spells known`, x.preparedMax && `prepare ${x.preparedMax}`].filter(Boolean).join(' · ')}</div>
        </div>
      ))}
      {listClasses.length > 0 && (
        <Seg label="Spells shown" value={view} onChange={setView}
          options={[['mine', `My spells (${c.spells.length})`], ['list', listClasses.length === 1 ? `${listClasses[0].name} list` : 'Class lists']]} />
      )}
      {view === 'list' && listClasses.length > 0
        ? <ClassSpellList {...props} classes={listClasses} />
        : <MySpells {...props} onBrowse={listClasses.length ? () => setView('list') : undefined} />}
    </>
  );
}

function MySpells({ c, d, editing, update, onBrowse }: TabProps & { onBrowse?: () => void }) {
  const entries = useContent((s) => s.entries);
  const byKey = useContent((s) => s.byKey);
  const [open, setOpen] = useState(false);
  const byLevel = new Map<number, SpellRef[]>();
  for (const s of [...c.spells].sort((a, b) => a.name.localeCompare(b.name))) byLevel.set(s.level, [...(byLevel.get(s.level) ?? []), s]);
  const slotsAt = (lv: number) => (d.slots[lv - 1] ?? 0) + (d.pact?.level === lv ? d.pact.count : 0);
  return (
    <>
      {[...byLevel.keys()].sort((a, b) => a - b).map((lv) => (
        <div key={lv}>
          <div className="lab">{levelName(lv)}{lv > 0 && slotsAt(lv) ? ` · ${slotsAt(lv)} slots` : ''}</div>
          {byLevel.get(lv)!.map((ref) => {
            const e = byKey.get(`${ref.packId}/spells/${ref.id}`) ?? findByName(entries, 'spells', ref.name);
            const s = e?.data as Spell | undefined;
            return (
              <Fold key={ref.name} title={ref.name} sub={s && spellFacts(s)} tags={s && <SpellTags s={s} />}
                lead={lv > 0 && (
                  <button className="btn sm ghost fx-dot" aria-pressed={!!ref.prepared} aria-label={`${ref.name} prepared`} onClick={() => update({ spells: c.spells.map((x) => (x === ref ? { ...x, prepared: !x.prepared } : x)) })}>
                    <span className={`dot ${ref.prepared ? 'f' : ''}`} />
                  </button>
                )}
                action={editing && <button className="btn sm ghost" aria-label={`Remove ${ref.name}`} onClick={() => update({ spells: c.spells.filter((x) => x !== ref) })}>✕</button>}>
                {s ? <SpellView s={s} /> : <p className="sub">No details available. This spell's source may be turned off.</p>}
              </Fold>
            );
          })}
        </div>
      ))}
      {c.spells.length === 0 && <div className="empty">No spells yet.</div>}
      {c.spells.some((s) => s.level > 0) && <p className="sub"><span className="dot f" />prepared. Tap the dot to change it.</p>}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn sm" onClick={onBrowse ?? (() => setOpen(true))}>+ Add spells</button>
        <Link className="btn sm" to="/lookup/c/spells">Browse in Lookup</Link>
      </div>
      <EntryPicker open={open} onClose={() => setOpen(false)} kind="spells" title="Add spells" multi
        selected={(e) => c.spells.some((s) => s.name === e.name)}
        onPick={(e) => update(toggleSpell(c, e))} />
    </>
  );
}

function toggleSpell(c: Character, e: Entry<'spells'>, source?: string): Partial<Character> {
  const s = e.data as Spell;
  if (c.spells.some((x) => x.name === s.name)) return { spells: c.spells.filter((x) => x.name !== s.name) };
  return { spells: [...c.spells, { name: s.name, id: s.id, packId: e.packId, level: s.level, prepared: s.level > 0 ? true : undefined, source }] };
}

function ClassSpellList({ c, update, classes }: TabProps & { classes: Character['classes'] }) {
  const L = useLookup();
  const entries = useContent((s) => s.entries);
  const [picked, setPicked] = useState(classes[0].name);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const cls = classes.find((x) => x.name === picked) ?? classes[0];
  const max = classMaxSpellLevel(L.cls(cls.name), cls.level);
  const groups = useMemo(() => classSpells(entries, cls.name, q), [entries, cls.name, q]);
  const shown = groups.filter(([lv]) => all || (lv === 0 ? max > 0 : lv <= max));
  const hidden = groups.filter((g) => !shown.includes(g)).reduce((n, [, es]) => n + es.length, 0);
  return (
    <>
      {classes.length > 1 && (
        <div className="chips" style={{ marginBottom: 10 }}>
          {classes.map((x) => <button key={x.name} className={`chip ${x === cls ? 'on' : ''}`} aria-pressed={x === cls} onClick={() => setPicked(x.name)}>{x.name}</button>)}
        </div>
      )}
      <input className="search" type="search" placeholder={`Search ${cls.name.toLowerCase()} spells`} value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Search ${cls.name} spells`} />
      <div className="row sp">
        <span className="sub">{max > 0 ? `${cls.name} ${cls.level} casts up to ${ordinal(max)} level` : `${cls.name} ${cls.level} has no spellcasting yet`}</span>
        <span className="row" style={{ gap: 8 }}><span className="sub">All levels</span><Toggle on={all} onChange={setAll} label="Show spells of all levels" /></span>
      </div>
      {shown.map(([lv, list]) => (
        <div key={lv}>
          <div className="lab">{levelName(lv)} · {list.length}{lv > max ? ' · not available yet' : ''}</div>
          {list.map((e) => {
            const s = e.data as Spell;
            const has = c.spells.some((x) => x.name === s.name);
            return (
              <Fold key={e.key} title={e.displayName} sub={spellFacts(s)} tags={<SpellTags s={s} />} dim={lv > max}
                action={<button className={`btn sm fx-add ${has ? 'on' : ''}`} aria-pressed={has} aria-label={has ? `Remove ${s.name} from my spells` : `Add ${s.name} to my spells`} onClick={() => update(toggleSpell(c, e, cls.name))}>{has ? '✓' : '+'}</button>}>
                <SpellView s={s} />
              </Fold>
            );
          })}
        </div>
      ))}
      {shown.length === 0 && <div className="empty">{q ? 'No spells match.' : hidden ? 'Turn on All levels to look ahead.' : `No ${cls.name.toLowerCase()} spells in your sources.`}</div>}
      {q && hidden > 0 && <button className="btn sm" style={{ marginTop: 10 }} onClick={() => setAll(true)}>Show {hidden} more at higher levels</button>}
    </>
  );
}

// ---------- Class

export function ClassTab({ c, d }: TabProps) {
  const L = useLookup();
  const entries = useContent((s) => s.entries);
  if (!c.classes.length) return <div className="empty">No class yet.</div>;
  return (
    <>
      {c.classes.map((x) => {
        const def = L.cls(x.name);
        const e = findByName(entries, 'classes', x.name);
        const sub = x.subclass ? L.subclass(x.name, x.subclass) : undefined;
        const features: (LevelFeature & { from?: string })[] = [
          ...(def?.features ?? []),
          ...(sub?.features ?? []).map((f) => ({ ...f, from: x.subclass })),
        ].sort((a, b) => a.level - b.level);
        const now = features.filter((f) => f.level <= x.level);
        const later = features.filter((f) => f.level > x.level);
        const asiNote = (f: LevelFeature) => {
          if (!/ability score improvement/i.test(f.name)) return undefined;
          const asi = c.levels.find((l) => l.className === x.name && l.classLevel === f.level)?.asi;
          return asi?.kind === 'feat' ? asi.feat : asi ? bonusText(asi.bonuses) : undefined;
        };
        const row = (f: LevelFeature & { from?: string }, i: number) => (
          <Fold key={`${f.level}${f.name}${i}`} title={f.name} sub={[`${ordinal(f.level)} level`, f.from, asiNote(f)].filter(Boolean).join(' · ')}><Markdown text={f.text} /></Fold>
        );
        const resources = d.resources.filter((r) => r.className === x.name);
        return (
          <section key={x.name}>
            <div className="row sp" style={{ marginTop: 10 }}>
              <h2 className="vh">{x.name} {x.level}</h2>
              {e && <Link className="btn sm" to={`/lookup/${e.packId}/classes/${e.data.id}`}>Full entry</Link>}
            </div>
            {!def && <p className="sub">No details available. This class is custom, or its source is turned off.</p>}
            {def && (
              <>
                <div className="li"><span>{def.subclassTitle}</span><span className="v">{x.subclass ?? (x.level >= def.subclassLevel ? 'Not chosen' : `At level ${def.subclassLevel}`)}</span></div>
                <div className="li"><span>Hit die</span><span className="v">d{def.hitDie}</span></div>
                {resources.map((r) => <div className="li" key={r.name}><span>{r.name}</span><span className="v">{r.max} <span className="sub">per {r.recharge === 'dawn' ? 'dawn' : `${r.recharge} rest`}</span></span></div>)}
                <div className="lab">Your features · {now.length}</div>
                {now.map(row)}
                {later.length > 0 && (
                  <details className="later">
                    <summary className="btn sm">Coming up · {later.length}</summary>
                    {later.map(row)}
                  </details>
                )}
              </>
            )}
          </section>
        );
      })}
    </>
  );
}

// ---------- Feats

export function FeatsTab({ c, d, editing, update }: TabProps) {
  const L = useLookup();
  const all = useEntries('feats');
  const [q, setQ] = useState('');
  const chosen = chosenFeats(c);
  const open = openAsiSlots(c, L);
  const scores = Object.fromEntries(ABILITIES.map((a) => [a, d.scores[a].value])) as Record<Ability, number>;
  const available = all
    .filter((e) => !chosen.some((f) => f.name.toLowerCase() === e.name.toLowerCase()))
    .map((e) => ({ e, feat: e.data as Feat, met: meetsPrerequisite((e.data as Feat).prerequisite, scores) }))
    .sort((a, b) => Number(a.met === false) - Number(b.met === false));
  const shown = available.filter(({ e }) => e.displayName.toLowerCase().includes(q.trim().toLowerCase()));
  const take = (e: Entry<'feats'>) => {
    const { patch, usedSlot } = takeFeat(c, L, { id: uid('f_'), name: e.name, text: (e.data as Feat).text, source: e.abbr });
    update(patch);
    toast(usedSlot ? `Took ${e.name} with your ${usedSlot} improvement` : `Added ${e.name}`);
  };
  return (
    <>
      <div className="lab">Your feats · {chosen.length}</div>
      {chosen.map((f) => {
        const pre = (all.find((e) => e.name.toLowerCase() === f.name.toLowerCase())?.data as Feat | undefined)?.prerequisite;
        return (
          <Fold key={f.id} title={f.name} sub={[f.from && `Taken at ${f.from}`, pre && `Needs ${pre}`].filter(Boolean).join(' · ') || undefined}
            action={editing && <button className="btn sm ghost" aria-label={`Remove ${f.name}`} onClick={() => update(dropFeat(c, f))}>✕</button>}>
            {f.text ? <Markdown text={f.text} /> : <p className="sub">No description.</p>}
          </Fold>
        );
      })}
      {chosen.length === 0 && <p className="sub">None yet.</p>}
      {open.length > 0 && <div className="card" style={{ fontSize: 14, marginTop: 10 }}>You haven't used your {open.map((s) => `${s.className} ${s.classLevel}`).join(', ')} improvement. The next feat you add will use it.</div>}

      <div className="lab">Available feats · {available.length}</div>
      {available.length > 8 && <input className="search" type="search" placeholder="Search feats" aria-label="Search feats" value={q} onChange={(e) => setQ(e.target.value)} />}
      {shown.map(({ e, feat, met }) => (
        <Fold key={e.key} title={e.displayName} dim={met === false}
          sub={feat.prerequisite && <span style={met === false ? { color: 'var(--gold)' } : undefined}>{met === false ? '⚠ ' : ''}Needs {feat.prerequisite}</span>}
          action={<button className="btn sm fx-add" aria-label={`Add ${e.name}`} onClick={() => take(e)}>+</button>}>
          <Markdown text={feat.text} />
        </Fold>
      ))}
      {available.length > 0 && shown.length === 0 && <div className="empty">No feats match.</div>}
      <p className="sub">{all.length <= 1 ? 'The built-in rules include only one feat. ' : ''}<Link to="/sources">Add a source pack</Link> for more, or add a custom feat from the Core tab.</p>
    </>
  );
}

// ---------- Race and background

export function OriginTab({ c }: TabProps) {
  const L = useLookup();
  const race = c.race ? L.race(c.race.name) : undefined;
  const sub = race?.subraces?.find((s) => s.name === c.race?.subrace);
  const bg = c.background ? L.background(c.background.name) : undefined;
  const bonuses: Partial<Record<Ability, number>> = {};
  for (const src of [race?.abilityBonuses, sub?.abilityBonuses, c.race?.chosen]) for (const [k, v] of Object.entries(src ?? {})) bonuses[k as Ability] = (bonuses[k as Ability] ?? 0) + (v ?? 0);
  return (
    <>
      <h2 className="vh" style={{ marginTop: 10 }}>{c.race ? c.race.subrace ?? c.race.name : 'No race yet'}</h2>
      {c.race && !race && <p className="sub">No details available. This race is custom, or its source is turned off.</p>}
      {race && (
        <>
          <div className="li"><span>Ability scores</span><span className="v">{bonusText(bonuses) || '—'}</span></div>
          <div className="li"><span>Size and speed</span><span className="v">{race.size} · {race.speed} ft.</span></div>
          {[...race.traits, ...(sub?.traits ?? [])].map((t, i) => <Fold key={`${t.name}${i}`} title={t.name}><Markdown text={t.text} /></Fold>)}
          {race.languages && <Fold title="Languages"><Markdown text={race.languages} /></Fold>}
          {(sub?.text ?? race.text) && <Fold title={`About ${sub?.name ?? race.name}`}><Markdown text={sub?.text ?? race.text} /></Fold>}
        </>
      )}
      <h2 className="vh" style={{ marginTop: 22 }}>{c.background ? `${c.background.name} background` : 'No background yet'}</h2>
      {c.background && !bg && <p className="sub">No details available. This background is custom, or its source is turned off.</p>}
      {bg && (
        <>
          <div className="li"><span>Skills</span><span className="sub" style={{ textAlign: 'right' }}>{bg.skills.join(', ')}</span></div>
          {bg.tools?.length ? <div className="li"><span>Tools</span><span className="sub" style={{ textAlign: 'right' }}>{bg.tools.join(', ')}</span></div> : null}
          {bg.languages && <div className="li"><span>Languages</span><span className="sub" style={{ textAlign: 'right' }}>{bg.languages}</span></div>}
          <Fold title={bg.feature.name}><Markdown text={bg.feature.text} /></Fold>
          {bg.text && <Fold title={`About ${bg.name}`}><Markdown text={bg.text} /></Fold>}
        </>
      )}
    </>
  );
}
