import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { OnBack } from '../../lib/back';
import { Header, Seg, Stepper, toast } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { EntryPicker } from '../../components/Pickers';
import { useCharacters } from '../../store/data';
import { saveCharacter } from '../../store/characters';
import { useEntries, type Entry } from '../../content/registry';
import { useLookup } from '../../rules/content-lookup';
import { derive, multiclassWarning, profBonus, racialBonuses, totalLevel, asiBonuses, mod } from '../../rules/character';
import { asiSlots, savesFor, syncLevels } from '../../rules/factory';
import { inventoryFromItem } from '../../rules/starters';
import { ALIGNMENTS, POINT_BUY_BUDGET, POINT_BUY_COST, SKILLS, STANDARD_ARRAY } from '../../rules/tables';
import { ABILITIES, type Ability, type ClassDef, type Race, type Background, type Spell, type Subclass } from '../../content/types';
import { pickImage } from '../../lib/files';
import { roll, signed } from '../../lib/dice';
import { ordinal } from '../../content/format';
import type { Character, ScoreMethod } from '../../types';
import { HpLevels } from './HpLevels';
import { AsiEditor } from './AsiChoice';
import { Markdown } from '../../components/Markdown';
import { BackgroundView, ClassView, RaceView } from '../lookup/Detail';

const keepInView = (el: HTMLElement) => requestAnimationFrame(() => { const top = el.getBoundingClientRect().top; if (top < 60) window.scrollBy({ top: top - 70 }); });
const bonusText = (b: Partial<Record<Ability, number>>) => Object.entries(b).map(([k, v]) => `${k.toUpperCase()} ${signed(v!)}`).join(', ');

const STEPS = ['Basics', 'Race', 'Class and level', 'Ability scores', 'Background', 'Skills', 'Spells', 'Equipment'];

export function Wizard() {
  const { id } = useParams();
  const nav = useNavigate();
  const stored = useCharacters((s) => s.byId(id));
  const loaded = useCharacters((s) => s.loaded);
  const [c, setC] = useState<Character | undefined>(stored);
  useEffect(() => { if (!c && stored) setC(stored); }, [stored, c]);
  const L = useLookup();
  if (!c) return <><Header title="Character" back="/characters" /><div className="empty">{loaded ? 'Character not found.' : 'Loading…'}</div></>;

  const step = Math.min(c.wizardStep ?? 0, STEPS.length - 1);
  const update = (patch: Partial<Character>) => {
    const next = { ...c, ...patch };
    setC(next);
    saveCharacter(next);
  };
  const go = (s: number) => {
    if (s >= STEPS.length) return finish();
    update({ wizardStep: Math.max(0, s) });
    window.scrollTo(0, 0);
  };
  const finish = async () => {
    const final: Character = { ...c, draft: false, wizardStep: undefined, name: c.name.trim() || 'Unnamed hero' };
    await saveCharacter(final);
    toast(`${final.name} is ready`);
    nav(`/characters/${c.id}`, { replace: true });
  };

  return (
    <>
      {step > 0 && <OnBack run={() => go(step - 1)} />}
      <Header title={STEPS[step]} back="/characters" actions={<span className="sub">Step {step + 1} of {STEPS.length}</span>} />
      <div className="prog">{STEPS.map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
      {step === 0 && <Basics c={c} update={update} />}
      {step === 1 && <RaceStep c={c} update={update} />}
      {step === 2 && <ClassStep c={c} update={update} L={L} />}
      {step === 3 && <AbilityStep c={c} update={update} />}
      {step === 4 && <BackgroundStep c={c} update={update} />}
      {step === 5 && <SkillsStep c={c} update={update} />}
      {step === 6 && <SpellsStep c={c} update={update} />}
      {step === 7 && <EquipmentStep c={c} update={update} />}
      <div className="row" style={{ marginTop: 18 }}>
        {step > 0 && <button className="btn" onClick={() => go(step - 1)}>Back</button>}
        <button className="btn ghost grow" onClick={() => go(step + 1)}>{step === STEPS.length - 1 ? 'Skip and finish' : 'Skip'}</button>
        <button className="btn pri grow" onClick={() => go(step + 1)}>{step === STEPS.length - 1 ? 'Create character' : 'Next'}</button>
      </div>
      {step < STEPS.length - 1 && <button className="btn ghost wide" style={{ marginTop: 6 }} onClick={finish}>Finish now, fill the rest in on the sheet</button>}
    </>
  );
}

type StepProps = { c: Character; update: (p: Partial<Character>) => void };

function Basics({ c, update }: StepProps) {
  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <Avatar c={{ ...c, name: c.name || '?' }} large onClick={async () => { const p = await pickImage(); if (p) update({ portrait: p }); }} />
        <div className="sub">Tap to add a portrait</div>
      </div>
      <label className="fld">Name<input className="input" value={c.name} placeholder="Character name" onChange={(e) => update({ name: e.target.value })} autoFocus /></label>
      <label className="fld">Alignment
        <select className="input" value={c.alignment ?? ''} onChange={(e) => update({ alignment: e.target.value || undefined })}>
          <option value="">Not set</option>
          {ALIGNMENTS.map((a) => <option key={a}>{a}</option>)}
        </select>
      </label>
    </>
  );
}

function RaceStep({ c, update }: StepProps) {
  const races = useEntries('races');
  const r = races.find((e) => e.name === c.race?.name)?.data as Race | undefined;
  const chosen = c.race?.chosen ?? {};
  return (
    <>
      {races.map((e) => {
        const d = e.data as Race;
        const on = c.race?.name === d.name;
        return (
          <div key={e.key} className={`opt ${on ? 'on' : ''}`}>
            <button className="opt-head" aria-expanded={on} onClick={(ev) => { if (!on) { update({ race: { name: d.name, packId: e.packId, subrace: d.subraces?.[0]?.name } }); keepInView(ev.currentTarget); } }}>
              <b>{e.displayName}</b>
              <span className="sub">{bonusText(d.abilityBonuses)}{d.abilityChoice ? `, +${d.abilityChoice.amount} to ${d.abilityChoice.count} others` : ''} · speed {d.speed} ft.</span>
            </button>
            {on && (
              <div className="fold">
                {d.abilityChoice && (
                  <>
                    <div className="lab" style={{ marginTop: 0 }}>Choose {d.abilityChoice.count} abilities for +{d.abilityChoice.amount}</div>
                    <div className="chips">
                      {ABILITIES.filter((a) => !d.abilityChoice!.exclude?.includes(a)).map((a) => (
                        <button key={a} className={`chip ${chosen[a] ? 'on' : ''}`} onClick={() => {
                          const cur = Object.keys(chosen).filter((k) => chosen[k as Ability]) as Ability[];
                          const next = cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a].slice(-d.abilityChoice!.count);
                          update({ race: { ...c.race!, chosen: Object.fromEntries(next.map((x) => [x, d.abilityChoice!.amount])) } });
                        }}>{a.toUpperCase()}</button>
                      ))}
                    </div>
                  </>
                )}
                {d.subraces && d.subraces.length > 0 && (
                  <>
                    <div className="lab" style={d.abilityChoice ? undefined : { marginTop: 0 }}>Subrace</div>
                    {d.subraces.map((s) => {
                      const son = c.race?.subrace === s.name;
                      return (
                        <div key={s.name} className={`sr ${son ? 'on' : ''}`}>
                          <button className="opt-head" aria-pressed={son} onClick={() => update({ race: { ...c.race!, subrace: s.name } })}>
                            <b>{s.name}</b> <span className="sub">{bonusText(s.abilityBonuses)}</span>
                          </button>
                          {son && (
                            <div style={{ marginTop: 6 }}>
                              {s.text && <Markdown text={s.text} />}
                              {s.traits.map((t) => <div key={t.name}><b style={{ display: 'inline' }}>{t.name}.</b> <Markdown text={t.text} /></div>)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <button className={`sr ${!c.race?.subrace ? 'on' : ''}`} aria-pressed={!c.race?.subrace} onClick={() => update({ race: { ...c.race!, subrace: undefined } })}><b>No subrace</b></button>
                  </>
                )}
                <div className="lab">What {e.displayName.toLowerCase()} characters get</div>
                <RaceView r={d} subraces={false} />
              </div>
            )}
          </div>
        );
      })}
      <label className="fld" style={{ marginTop: 12 }}>Or type a custom race
        <input className="input" value={r ? '' : c.race?.name ?? ''} placeholder="e.g. Aasimar" onChange={(e) => update({ race: e.target.value ? { name: e.target.value } : undefined })} />
      </label>
    </>
  );
}

function ClassStep({ c, update, L }: StepProps & { L: ReturnType<typeof useLookup> }) {
  const classes = useEntries('classes');
  const subclasses = useEntries('subclasses');
  const [adding, setAdding] = useState(c.classes.length === 0);
  const total = totalLevel(c);
  const d = useMemo(() => derive(c, L), [c, L]);
  const finals = Object.fromEntries(ABILITIES.map((a) => [a, d.scores[a].value])) as Record<Ability, number>;
  const setClasses = (classes: Character['classes']) => {
    const next = { ...c, classes };
    update({ classes, levels: syncLevels(next, L), saves: savesFor(classes, L) });
  };
  return (
    <>
      <div className="card row sp"><span>{c.name || 'Character'} · total level</span><b style={{ fontSize: 22 }}>{total} <span className="sub">prof {signed(profBonus(total || 1))}</span></b></div>
      {c.classes.map((x, i) => {
        const def = L.cls(x.name);
        const warn = c.classes.length > 1 ? multiclassWarning(def, finals) : null;
        const subs = subclasses.filter((s) => (s.data as Subclass).class === x.name);
        const canSub = def && x.level >= def.subclassLevel;
        return (
          <div className="card" key={x.name}>
            <div className="row sp">
              <div><b>{x.name}</b>{i === 0 && <> <span className="tag g">Starting class</span></>}
                <div className="sub">{canSub ? (x.subclass ?? `Pick a ${def!.subclassTitle.toLowerCase()}`) : def ? `${def.subclassTitle} at level ${def.subclassLevel}` : ''}</div>
              </div>
              <Stepper label={`${x.name} level`} value={x.level} min={0} max={20} onChange={(lv) => setClasses(lv === 0 ? c.classes.filter((_, j) => j !== i) : c.classes.map((y, j) => (j === i ? { ...y, level: lv, subclass: def && lv < def.subclassLevel ? undefined : y.subclass } : y)))} />
            </div>
            {canSub && (
              <div className="chips" style={{ marginTop: 8 }}>
                {subs.map((s) => <button key={s.key} className={`chip ${x.subclass === s.name ? 'on' : ''}`} onClick={() => setClasses(c.classes.map((y, j) => (j === i ? { ...y, subclass: s.name } : y)))}>{s.displayName}</button>)}
                <input className="input" style={{ maxWidth: 180, padding: '6px 10px' }} placeholder="Other…" value={subs.some((s) => s.name === x.subclass) ? '' : x.subclass ?? ''} onChange={(e) => setClasses(c.classes.map((y, j) => (j === i ? { ...y, subclass: e.target.value || undefined } : y)))} />
              </div>
            )}
            {warn && <div className="sub" style={{ color: 'var(--gold)', marginTop: 6 }}>⚠ {warn} You can still take it.</div>}
            {def && (
              <details open={c.classes.length === 1 && i === 0} style={{ marginTop: 8 }}>
                <summary className="sub">What a {x.name.toLowerCase()} gets</summary>
                <div style={{ marginTop: 8, fontSize: 14 }}><ClassView c={def} /></div>
              </details>
            )}
          </div>
        );
      })}
      {adding || c.classes.length === 0 ? (
        <>
          <div className="lab">{c.classes.length ? 'Add a class (multiclass)' : 'Choose a class'}</div>
          <div className="g2">
            {classes.filter((e) => !c.classes.some((x) => x.name === e.name)).map((e) => {
              const def = e.data as ClassDef;
              const warn = c.classes.length ? multiclassWarning(def, finals) : null;
              return (
                <button key={e.key} className="tpl" onClick={() => { setClasses([...c.classes, { name: def.name, packId: e.packId, level: 1 }]); setAdding(false); }}>
                  <b>{e.displayName}</b><br /><span className="sub">d{def.hitDie}{warn ? ' · ⚠ requirement' : ''}</span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <button className="btn wide" onClick={() => setAdding(true)}>+ Add another class</button>
      )}
      {c.levels.length > 0 && (
        <>
          <div className="lab">Hit points · {d.maxHp.value} max</div>
          <HpLevels levels={c.levels} L={L} onChange={(levels) => update({ levels })} />
          <p className="sub">Defaults to average. Roll or set any level.</p>
        </>
      )}
      {d.slots.length > 0 && <p className="sub">Spell slots: {d.slots.map((n, i) => `${n}×${ordinal(i + 1)}`).join(', ')}{c.classes.length > 1 ? ' (multiclass spellcaster table)' : ''}</p>}
      {d.pact && <p className="sub">Pact slots: {d.pact.count}×{ordinal(d.pact.level)}</p>}
    </>
  );
}

function AbilityStep({ c, update }: StepProps) {
  const L = useLookup();
  const racial = racialBonuses(c, L);
  const asi = asiBonuses(c);
  const method = c.abilities.method;
  const base = c.abilities.base;
  const setBase = (b: Record<Ability, number>, extra: Partial<Character['abilities']> = {}) => update({ abilities: { ...c.abilities, ...extra, base: b } });
  const cost = ABILITIES.reduce((a, k) => a + (POINT_BUY_COST[base[k]] ?? (base[k] > 15 ? 9 + (base[k] - 15) * 2 : 0)), 0);
  const pool = method === 'standard' ? STANDARD_ARRAY : method === 'roll' ? c.abilities.rolled ?? [] : [];
  const setMethod = (m: ScoreMethod) => {
    if (m === 'pointbuy') setBase(Object.fromEntries(ABILITIES.map((a) => [a, 8])) as Record<Ability, number>, { method: m });
    else if (m === 'standard') setBase(Object.fromEntries(ABILITIES.map((a, i) => [a, STANDARD_ARRAY[i]])) as Record<Ability, number>, { method: m });
    else update({ abilities: { ...c.abilities, method: m } });
  };
  const rollAll = () => {
    const rolled = ABILITIES.map(() => roll('4d6kh3').total).sort((a, b) => b - a);
    setBase(Object.fromEntries(ABILITIES.map((a, i) => [a, rolled[i]])) as Record<Ability, number>, { rolled, method: 'roll' });
  };
  const slots = asiSlots(c, L);
  const used = pool.length ? ABILITIES.map((a) => base[a]) : [];
  const dupes = pool.length ? used.filter((v, i) => used.indexOf(v) !== i || !pool.includes(v)).length > 0 : false;
  return (
    <>
      <Seg<ScoreMethod> label="Score method" value={method} onChange={setMethod} options={[['standard', 'Standard'], ['pointbuy', 'Point buy'], ['roll', 'Roll 4d6'], ['manual', 'Manual']]} />
      {method === 'pointbuy' && <div className={`card ${cost > POINT_BUY_BUDGET ? 'warn' : ''}`}>Points spent: <b>{cost}</b> / {POINT_BUY_BUDGET}{cost > POINT_BUY_BUDGET && ' · over budget (allowed)'}</div>}
      {method === 'roll' && <button className="btn wide" onClick={rollAll} style={{ marginBottom: 8 }}>{c.abilities.rolled ? 'Roll again' : 'Roll 4d6, drop lowest ×6'}</button>}
      {method === 'roll' && c.abilities.rolled && <p className="sub">Rolled: {c.abilities.rolled.join(', ')}. Assign them below.</p>}
      {dupes && <p className="sub" style={{ color: 'var(--gold)' }}>⚠ Some values are used twice or aren't in the set. That's allowed.</p>}
      {ABILITIES.map((a) => {
        const final = base[a] + racial[a] + asi[a];
        return (
          <div className="li" key={a}>
            <span><b>{a.toUpperCase()}</b></span>
            <span className="row" style={{ gap: 8 }}>
              {pool.length ? (
                <select className="input" style={{ width: 80 }} aria-label={`${a} score`} value={base[a]} onChange={(e) => setBase({ ...base, [a]: Number(e.target.value) })}>
                  {[...new Set([...pool, base[a]])].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              ) : method === 'pointbuy' ? (
                <Stepper label={a} value={base[a]} min={8} max={15} onChange={(v) => setBase({ ...base, [a]: v })} />
              ) : (
                <input className="input num" type="number" inputMode="numeric" aria-label={`${a} score`} value={base[a]} onChange={(e) => setBase({ ...base, [a]: Number(e.target.value) || 0 })} />
              )}
              <span className="sub" style={{ width: 54, textAlign: 'center' }}>{racial[a] ? `race ${signed(racial[a])}` : ''}{asi[a] ? ` asi ${signed(asi[a])}` : ''}</span>
              <b style={{ width: 64, textAlign: 'right' }}>{final} <span className="sub">{signed(mod(final))}</span></b>
            </span>
          </div>
        );
      })}
      <p className="sub">Racial bonuses are shown separately from the base score. Nothing here is restricted.</p>
      {slots.length > 0 && (
        <>
          <div className="lab">Ability score improvements from your levels</div>
          {slots.map(([cls, lv]) => {
            const rec = c.levels.find((l) => l.className === cls && l.classLevel === lv);
            return (
              <div className="card" key={`${cls}${lv}`}>
                <b>{cls} {lv}</b>
                <AsiEditor value={rec?.asi} onChange={(asiChoice) => update({ levels: c.levels.map((l) => (l === rec ? { ...l, asi: asiChoice } : l)) })} />
              </div>
            );
          })}
        </>
      )}
    </>
  );
}

function BackgroundStep({ c, update }: StepProps) {
  const bgs = useEntries('backgrounds');
  const L = useLookup();
  const pick = (b: Background, packId?: string) => {
    const old = c.background ? L.background(c.background.name) : undefined;
    const skills = [...new Set([...c.skills.filter((s) => !old?.skills.includes(s)), ...b.skills])];
    update({ background: { name: b.name, packId }, skills });
  };
  return (
    <>
      {bgs.map((e) => {
        const b = e.data as Background;
        const on = c.background?.name === b.name;
        return (
          <div key={e.key} className={`opt ${on ? 'on' : ''}`}>
            <button className="opt-head" aria-expanded={on} onClick={(ev) => { if (!on) { pick(b, e.packId); keepInView(ev.currentTarget); } }}>
              <b>{e.displayName}</b><span className="sub">{b.skills.join(', ')} · {b.feature.name}</span>
            </button>
            {on && <div className="fold"><BackgroundView b={b} /></div>}
          </div>
        );
      })}
      <label className="fld" style={{ marginTop: 12 }}>Or type a custom background
        <input className="input" value={bgs.some((e) => e.name === c.background?.name) ? '' : c.background?.name ?? ''} placeholder="e.g. Sailor" onChange={(e) => update({ background: e.target.value ? { name: e.target.value } : undefined })} />
      </label>
    </>
  );
}

function SkillsStep({ c, update }: StepProps) {
  const L = useLookup();
  const cls = c.classes[0] ? L.cls(c.classes[0].name) : undefined;
  const bg = c.background ? L.background(c.background.name) : undefined;
  const race = c.race ? L.race(c.race.name) : undefined;
  const fixed = new Set([...(bg?.skills ?? []), ...(race?.skills ?? [])]);
  const fromClass = c.skills.filter((s) => !fixed.has(s));
  const toggle = (s: string) => update({ skills: c.skills.includes(s) ? c.skills.filter((x) => x !== s) : [...c.skills, s] });
  return (
    <>
      {cls && <div className="card">{cls.name}: choose {cls.skillChoices.count} · picked {fromClass.length}{fromClass.length > cls.skillChoices.count ? ' (more than usual, allowed)' : ''}</div>}
      {SKILLS.map(([s, a]) => {
        const src = fixed.has(s) ? (bg?.skills.includes(s) ? 'background' : 'race') : cls?.skillChoices.from.includes(s) ? cls.name : '';
        return (
          <button key={s} className="li" onClick={() => toggle(s)} aria-pressed={c.skills.includes(s)}>
            <span><span className={`dot ${c.skills.includes(s) ? 'f' : ''}`} />{s} <span className="sub">{a.toUpperCase()}</span></span>
            <span className="sub">{src}</span>
          </button>
        );
      })}
      <label className="fld" style={{ marginTop: 12 }}>Languages<input className="input" value={c.languages} placeholder="Common, Elvish" onChange={(e) => update({ languages: e.target.value })} /></label>
      <label className="fld">Other proficiencies<input className="input" value={c.proficiencies || (cls?.proficiencies.join(', ') ?? '')} onChange={(e) => update({ proficiencies: e.target.value })} /></label>
    </>
  );
}

export function useSpellsFor(c: Character) {
  const L = useLookup();
  const d = derive(c, L);
  const maxLevel = Math.max(d.slots.length, d.pact?.level ?? 0);
  const classNames = d.casters.map((x) => x.className);
  return { d, maxLevel, classNames };
}

function SpellsStep({ c, update }: StepProps) {
  const { d, maxLevel, classNames } = useSpellsFor(c);
  const [open, setOpen] = useState(false);
  if (!classNames.length) return <div className="empty">No spellcasting classes. Skip ahead, or add spells later from the sheet or Lookup.</div>;
  const has = (e: Entry<'spells'>) => c.spells.some((s) => s.name === e.name);
  const toggle = (e: Entry<'spells'>) => {
    const s = e.data as Spell;
    update({ spells: has(e) ? c.spells.filter((x) => x.name !== e.name) : [...c.spells, { name: s.name, id: s.id, packId: e.packId, level: s.level, prepared: s.level > 0 ? true : undefined, source: classNames.find((n) => s.classes.includes(n)) }] });
  };
  return (
    <>
      {d.casters.map((x) => (
        <div className="card" key={x.className}>
          <b>{x.className}</b> <span className="sub">DC {x.dc.value} · attack {signed(x.attack.value)}</span>
          <div className="sub">{[x.cantrips && `${x.cantrips} cantrips`, x.known && `${x.known} spells known`, x.preparedMax && `prepares ${x.preparedMax} each day`].filter(Boolean).join(' · ')}</div>
        </div>
      ))}
      <button className="btn pri wide" onClick={() => setOpen(true)}>Choose spells (up to {maxLevel ? ordinal(maxLevel) : 'cantrip'} level)</button>
      <div className="lab">{c.spells.length} chosen</div>
      {c.spells.sort((a, b) => a.level - b.level).map((s) => <div className="li" key={s.name}><span>{s.name}</span><span className="sub">{s.level ? ordinal(s.level) : 'cantrip'}</span></div>)}
      <EntryPicker open={open} onClose={() => setOpen(false)} kind="spells" title="Spells" multi
        filter={(e) => (e.data as Spell).level <= maxLevel && (e.data as Spell).classes.some((n) => classNames.includes(n))}
        selected={has} onPick={toggle} />
    </>
  );
}

function EquipmentStep({ c, update }: StepProps) {
  const L = useLookup();
  const [open, setOpen] = useState(false);
  const cls = c.classes[0] ? L.cls(c.classes[0].name) : undefined;
  const bg = c.background ? L.background(c.background.name) : undefined;
  return (
    <>
      {cls?.startingEquipment && (
        <div className="card" style={{ fontSize: 14 }}>
          <b>{cls.name} starting equipment</b>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{cls.startingEquipment.map((s, i) => <li key={i}>{s}</li>)}</ul>
          {bg?.equipment && <div className="sub" style={{ marginTop: 6 }}>{bg.name}: {bg.equipment.join(', ')}</div>}
        </div>
      )}
      <button className="btn pri wide" onClick={() => setOpen(true)}>+ Add items</button>
      {c.inventory.map((it) => (
        <div className="li" key={it.id}>
          <span>{it.name}{it.qty > 1 ? ` ×${it.qty}` : ''}</span>
          <span className="row" style={{ gap: 6 }}>
            {(it.armor) && <button className={`chip ${it.equipped ? 'on' : ''}`} onClick={() => update({ inventory: c.inventory.map((x) => (x.id === it.id ? { ...x, equipped: !x.equipped } : x)) })}>{it.equipped ? 'Worn' : 'Wear'}</button>}
            <button className="btn sm ghost" aria-label={`Remove ${it.name}`} onClick={() => update({ inventory: c.inventory.filter((x) => x.id !== it.id) })}>✕</button>
          </span>
        </div>
      ))}
      <label className="fld" style={{ marginTop: 12 }}>Gold (gp)<input className="input" type="number" inputMode="numeric" value={c.coins.gp} onChange={(e) => update({ coins: { ...c.coins, gp: Number(e.target.value) || 0 } })} /></label>
      <EntryPicker open={open} onClose={() => setOpen(false)} kind="items" title="Add items" multi
        selected={(e) => c.inventory.some((i) => i.ref?.id === e.data.id && i.ref.packId === e.packId)}
        onPick={(e) => {
          const ex = c.inventory.find((i) => i.ref?.id === e.data.id && i.ref.packId === e.packId);
          update({ inventory: ex ? c.inventory.map((i) => (i === ex ? { ...i, qty: i.qty + 1 } : i)) : [...c.inventory, inventoryFromItem(e, e.name)] });
        }} />
    </>
  );
}
