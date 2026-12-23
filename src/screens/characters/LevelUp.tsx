import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OnBack } from '../../lib/back';
import { Header, toast } from '../../components/ui';
import { Markdown } from '../../components/Markdown';
import { useEntries } from '../../content/registry';
import { useLookup } from '../../rules/content-lookup';
import { avgHp, derive, multiclassWarning } from '../../rules/character';
import { savesFor } from '../../rules/factory';
import { ABILITIES, type Ability, type ClassDef, type Subclass } from '../../content/types';
import { ordinal } from '../../content/format';
import { defaultRng, signed } from '../../lib/dice';
import { useSettings } from '../../store/settings';
import type { AsiChoice, Character, LevelRecord } from '../../types';
import { HpChoice } from './HpLevels';
import { AsiEditor } from './AsiChoice';
import { useCharacter } from './Sheet';

type Step = 'class' | 'hp' | 'subclass' | 'asi' | 'review';

export function LevelUp() {
  const [c, save, loaded] = useCharacter();
  const L = useLookup();
  const nav = useNavigate();
  const avgDefault = useSettings((s) => s.rules.averageHpOnLevelUp);
  const classes = useEntries('classes');
  const subclasses = useEntries('subclasses');
  const [clsName, setClsName] = useState<string | null>(c?.classes.length === 1 ? c.classes[0].name : null);
  const [rec, setRec] = useState<LevelRecord | null>(null);
  const [subclass, setSubclass] = useState<string | undefined>();
  const [asi, setAsi] = useState<AsiChoice | undefined>();
  const [step, setStep] = useState<Step>(c?.classes.length === 1 ? 'hp' : 'class');
  const d = useMemo(() => (c ? derive(c, L) : null), [c, L]);
  const rolledDefault = useMemo(() => defaultRng((clsName && L.cls(clsName)?.hitDie) || 8), [clsName, L]);
  if (!c || !d) return <><Header title="Level up" back /><div className="empty">{loaded ? 'Character not found.' : 'Loading…'}</div></>;

  const def = clsName ? L.cls(clsName) : undefined;
  const existing = c.classes.find((x) => x.name === clsName);
  const newLevel = (existing?.level ?? 0) + 1;
  const die = def?.hitDie ?? 8;
  const record: LevelRecord = rec && rec.className === clsName ? rec : avgDefault
    ? { className: clsName ?? '', classLevel: newLevel, hp: avgHp(die), hpMethod: 'avg' }
    : { className: clsName ?? '', classLevel: newLevel, hp: rolledDefault, hpMethod: 'roll' };
  const needsSub = !!def && newLevel === def.subclassLevel && !existing?.subclass;
  const needsAsi = !!def && def.asiLevels.includes(newLevel);
  const steps: Step[] = ['class', 'hp', ...(needsSub ? (['subclass'] as Step[]) : []), ...(needsAsi ? (['asi'] as Step[]) : []), 'review'];
  const idx = steps.indexOf(step);
  const next = () => setStep(steps[Math.min(idx + 1, steps.length - 1)]);
  const back = () => (idx > 0 ? setStep(steps[idx - 1]) : nav(-1));
  const newFeatures = def?.features.filter((f) => f.level === newLevel) ?? [];
  const sub = existing?.subclass ?? subclass;
  const subFeatures = sub && clsName ? L.subclass(clsName, sub)?.features.filter((f) => f.level === newLevel) ?? [] : [];
  const scores = Object.fromEntries(ABILITIES.map((a) => [a, d.scores[a].value])) as Record<Ability, number>;

  const apply = async () => {
    if (!clsName) return;
    const classesNext: Character['classes'] = existing
      ? c.classes.map((x) => (x.name === clsName ? { ...x, level: newLevel, subclass: x.subclass ?? subclass } : x))
      : [...c.classes, { name: clsName, level: 1, subclass, packId: classes.find((e) => e.name === clsName)?.packId }];
    const r: LevelRecord = { ...record, className: clsName, classLevel: newLevel, asi: needsAsi ? asi : undefined };
    const first = c.levels.length === 0;
    if (first) Object.assign(r, { hp: die, hpMethod: 'max' });
    const next: Character = { ...c, classes: classesNext, levels: [...c.levels, r], saves: c.saves.length ? c.saves : savesFor(classesNext, L) };
    if (next.play) next.play = { ...next.play, hp: next.play.hp + (derive(next, L).maxHp.value - d.maxHp.value) };
    await save(next);
    toast(`${c.name} is now level ${d.level + 1}`);
    nav(`/characters/${c.id}`, { replace: true });
  };

  return (
    <>
      {idx > 0 && <OnBack run={back} />}
      <Header title={`Level ${d.level + 1}`} back actions={<span className="sub">{idx + 1} of {steps.length}</span>} />
      <div className="prog">{steps.map((s, i) => <i key={s} className={i <= idx ? 'on' : ''} />)}</div>

      {step === 'class' && (
        <>
          <div className="lab">Which class gains the level?</div>
          {c.classes.map((x) => (
            <button key={x.name} className={`opt ${clsName === x.name ? 'on' : ''}`} onClick={() => setClsName(x.name)}>
              <b>{x.name} {x.level} → {x.level + 1}</b><span className="sub">{x.subclass ?? ''}</span>
            </button>
          ))}
          <div className="lab">Or multiclass into</div>
          <div className="g2">
            {classes.filter((e) => !c.classes.some((x) => x.name === e.name)).map((e) => {
              const w = multiclassWarning(e.data as ClassDef, scores);
              const w0 = c.classes[0] ? multiclassWarning(L.cls(c.classes[0].name), scores) : null;
              return (
                <button key={e.key} className={`tpl ${clsName === e.name ? 'opt on' : ''}`} style={{ marginBottom: 0 }} onClick={() => setClsName(e.name)}>
                  <b>{e.displayName}</b><br /><span className="sub" style={{ color: w || w0 ? 'var(--gold)' : undefined }}>{w || w0 ? '⚠ requirement not met' : `d${(e.data as ClassDef).hitDie}`}</span>
                </button>
              );
            })}
          </div>
          {clsName && !existing && (multiclassWarning(def, scores) || (c.classes[0] && multiclassWarning(L.cls(c.classes[0].name), scores))) && (
            <div className="card warn" style={{ marginTop: 10, fontSize: 14 }}>⚠ {[multiclassWarning(def, scores), c.classes[0] && multiclassWarning(L.cls(c.classes[0].name), scores)].filter(Boolean).join(' ')} You can still take it.</div>
          )}
        </>
      )}

      {step === 'hp' && def && (
        <>
          <div className="card"><b>{clsName} {newLevel}</b> <span className="sub">hit die d{die}</span></div>
          <div className="lab">Hit points gained (before CON {signed(d.mods.con)})</div>
          <HpChoice die={die} rec={record} onChange={setRec} first={c.levels.length === 0} />
          <p className="sub">You gain {Math.max(1, record.hp + d.mods.con)} HP this level.</p>
          {(newFeatures.length > 0 || subFeatures.length > 0) && <div className="lab">New at this level</div>}
          {[...newFeatures, ...subFeatures].map((f) => <details key={f.name} className="card" style={{ padding: '10px 14px' }}><summary><b>{f.name}</b></summary><Markdown text={f.text} /></details>)}
        </>
      )}

      {step === 'subclass' && def && (
        <>
          <div className="lab">Choose your {def.subclassTitle.toLowerCase()}</div>
          {subclasses.filter((s) => (s.data as Subclass).class === clsName).map((s) => (
            <button key={s.key} className={`opt ${subclass === s.name ? 'on' : ''}`} onClick={() => setSubclass(s.name)}>
              <b>{s.displayName}</b><span className="sub">{((s.data as Subclass).text ?? '').slice(0, 140)}…</span>
            </button>
          ))}
          <label className="fld">Or type one<input className="input" value={subclasses.some((s) => s.name === subclass) ? '' : subclass ?? ''} onChange={(e) => setSubclass(e.target.value || undefined)} /></label>
        </>
      )}

      {step === 'asi' && (
        <>
          <div className="lab">Ability score improvement or feat</div>
          <AsiEditor value={asi} onChange={setAsi} />
        </>
      )}

      {step === 'review' && (
        <>
          <div className="lab">Review</div>
          <div className="li"><span>Class</span><span className="v">{clsName} {newLevel}</span></div>
          <div className="li"><span>Hit points</span><span className="v">+{Math.max(1, (c.levels.length === 0 ? die : record.hp) + d.mods.con)} ({record.hpMethod === 'roll' ? 'rolled' : record.hpMethod === 'set' ? 'set' : 'average'})</span></div>
          {needsSub && <div className="li"><span>{def!.subclassTitle}</span><span className="v">{subclass ?? 'choose later'}</span></div>}
          {needsAsi && <div className="li"><span>Improvement</span><span className="v">{asi?.kind === 'feat' ? asi.feat : asi?.kind === 'asi' ? Object.entries(asi.bonuses).map(([k, v]) => `${k.toUpperCase()} +${v}`).join(', ') || 'choose later' : 'choose later'}</span></div>}
          {[...newFeatures, ...subFeatures].length > 0 && <div className="li"><span>New features</span><span className="sub" style={{ textAlign: 'right' }}>{[...newFeatures, ...subFeatures].map((f) => f.name).join(', ')}</span></div>}
          {def?.spellcasting && <p className="sub">New spells? Add them on the Spells tab after levelling up.</p>}
        </>
      )}

      <div className="row" style={{ marginTop: 18 }}>
        <button className="btn" onClick={back}>Back</button>
        {step === 'review'
          ? <button className="btn pri grow" onClick={apply}>Level up</button>
          : <button className="btn pri grow" disabled={step === 'class' && !clsName} onClick={next}>Next</button>}
      </div>
      {step !== 'review' && step !== 'class' && <p className="sub center">{ordinal(newLevel)} level {clsName}</p>}
    </>
  );
}
