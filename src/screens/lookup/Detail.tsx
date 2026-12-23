import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Header } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { Markdown } from '../../components/Markdown';
import { showRolls } from '../../components/RollHost';
import { useContent, useEntries, entryKey, packMeta, SRD_ID, type Entry } from '../../content/registry';
import { KIND_LABEL, crLabel, spellLevel, cap, ordinal } from '../../content/format';
import { ABILITIES, type Kind, type Spell, type Monster, type Item, type ClassDef, type Subclass, type Race, type Background, type Feat, type MonsterAction, type Ability } from '../../content/types';
import { mod, roll, rollD20, rollDamage, signed, type RollResult } from '../../lib/dice';
import { useSettings } from '../../store/settings';

export function Detail({ actions }: { actions?: (e: Entry) => ReactNode }) {
  const { packId = '', kind = '', id = '' } = useParams();
  const key = entryKey(packId, kind as Kind, id);
  const entry = useContent((s) => s.byKey.get(key));
  const ready = useContent((s) => s.ready);
  const fav = useContent((s) => s.favorites.includes(key));
  const toggleFavorite = useContent((s) => s.toggleFavorite);
  if (!entry) return (<><Header title="Not found" back /><div className="empty">{ready ? 'This entry is not available. Its source may be turned off.' : 'Loading…'}</div></>);
  const meta = packMeta(entry.packId);
  return (
    <>
      <Header
        title={entry.displayName}
        back
        actions={
          <button className="btn sm ghost" style={{ color: fav ? 'var(--gold)' : 'var(--mut)' }} onClick={() => toggleFavorite(key)} aria-label={fav ? 'Remove favorite' : 'Add favorite'} aria-pressed={fav}>
            <Icon name="star" className={`ico ${fav ? 'filled' : ''}`} />
          </button>
        }
      />
      <div className="row wrap" style={{ gap: 6, marginTop: -6, marginBottom: 12 }}>
        <span className="tag g">{KIND_LABEL[entry.kind]}</span>
        <span className={`tag ${entry.packId === SRD_ID ? 'g' : ''}`}>{meta?.name ?? entry.abbr} · v{meta?.version ?? '?'}</span>
      </div>
      {actions?.(entry)}
      <Body e={entry} />
    </>
  );
}

function Body({ e }: { e: Entry }) {
  switch (e.kind) {
    case 'spells': return <SpellView s={e.data as Spell} />;
    case 'monsters': return <MonsterView m={e.data as Monster} />;
    case 'items': return <ItemView i={e.data as Item} />;
    case 'classes': return <ClassView c={e.data as ClassDef} />;
    case 'subclasses': return <SubclassView s={e.data as Subclass} />;
    case 'races': return <RaceView r={e.data as Race} />;
    case 'backgrounds': return <BackgroundView b={e.data as Background} />;
    case 'feats': return <>{(e.data as Feat).prerequisite && <Line k="Prerequisite" v={(e.data as Feat).prerequisite} />}<Markdown text={(e.data as Feat).text} /></>;
    default: return <Markdown text={(e.data as { text: string }).text} />;
  }
}

const Line = ({ k, v }: { k: string; v?: ReactNode }) => (v === undefined || v === '' ? null : <div className="li"><span className="muted">{k}</span><span style={{ textAlign: 'right' }}>{v}</span></div>);

export function SpellView({ s }: { s: Spell }) {
  return (
    <>
      <div className="sub" style={{ marginBottom: 6 }}>{spellLevel(s)}{s.ritual ? ' (ritual)' : ''}</div>
      <Line k="Casting time" v={s.castingTime} />
      <Line k="Range" v={s.range} />
      <Line k="Components" v={`${s.components.join(', ')}${s.material ? ` (${s.material})` : ''}`} />
      <Line k="Duration" v={`${s.concentration ? 'Concentration, ' : ''}${s.duration}`} />
      <Line k="Classes" v={s.classes.join(', ')} />
      {s.save && <Line k="Save" v={`${s.save.ability.toUpperCase()}${s.save.onSuccess ? ` · ${s.save.onSuccess} on success` : ''}`} />}
      <div style={{ marginTop: 12 }}><Markdown text={s.text} /></div>
      {s.higherLevels && <><div className="lab">At higher levels</div><Markdown text={s.higherLevels} /></>}
    </>
  );
}

export function MonsterView({ m }: { m: Monster }) {
  const dm = useSettings((s) => s.dmTools);
  const critMode = useSettings((s) => s.critMode);
  const check = (label: string, bonus: number) => showRolls(`${m.name}: ${label}`, [{ label, result: rollD20(bonus) }]);
  const attack = (a: MonsterAction) => {
    const atk = rollD20(a.attackBonus ?? 0);
    const crit = atk.natural === 20;
    const lines: { label: string; result: RollResult; crit?: boolean }[] = [{ label: `Attack${crit ? " (crit!)" : ""}`, result: atk, crit }];
    for (const d of a.damage ?? []) lines.push({ label: `${d.type ?? ''} damage`.trim(), result: rollDamage(d.dice, crit, critMode), crit });
    showRolls(`${m.name}: ${a.name}`, lines);
  };
  const damageOnly = (a: MonsterAction) => showRolls(`${m.name}: ${a.name}`, (a.damage ?? []).map((d) => ({ label: `${d.type ?? ''} damage`.trim(), result: roll(d.dice) })));
  const actionList = (list: MonsterAction[] | undefined, title: string) => list?.length ? (
    <>
      <div className="lab">{title}</div>
      {list.map((a) => (
        <div key={a.name} style={{ marginBottom: 10 }}>
          <div className="row sp"><b>{a.name}</b>
            {dm && a.attackBonus != null && <button className="btn sm pri" onClick={() => attack(a)}>Roll {signed(a.attackBonus)} + damage</button>}
            {dm && a.attackBonus == null && a.damage?.length ? <button className="btn sm" onClick={() => damageOnly(a)}>Roll damage</button> : null}
          </div>
          <Markdown text={a.text} />
        </div>
      ))}
    </>
  ) : null;
  return (
    <>
      <div className="sub" style={{ marginBottom: 8 }}>{m.size} {m.type}{m.subtype ? ` (${m.subtype})` : ''}{m.alignment ? `, ${m.alignment}` : ''}</div>
      <div className="stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
        <div className="st"><b>{m.ac}</b><span>AC{m.acNote ? ` (${m.acNote})` : ''}</span></div>
        <div className="st"><b>{m.hp}</b><span>HP {m.hitDice ? `(${m.hitDice})` : ''}</span></div>
        <div className="st"><b>{crLabel(m.cr)}</b><span>CR · {m.xp.toLocaleString()} XP</span></div>
      </div>
      <div className="g3" style={{ marginBottom: 8 }}>
        {ABILITIES.map((a: Ability) => {
          const v = m.abilities[a];
          const save = m.saves?.[a];
          const inner = (<><div className="k">{a.toUpperCase()}</div><div className="m">{signed(mod(v))}</div><div className="s">{v}{save != null ? ` · save ${signed(save)}` : ''}</div></>);
          return dm ? <button key={a} className="ab" onClick={() => check(`${a.toUpperCase()} check`, mod(v))}>{inner}</button> : <div key={a} className="ab">{inner}</div>;
        })}
      </div>
      <Line k="Speed" v={m.speed} />
      {m.saves && <Line k="Saving throws" v={Object.entries(m.saves).map(([k, v]) => dm ? <button key={k} className="chip" style={{ marginLeft: 4 }} onClick={() => check(`${k.toUpperCase()} save`, v!)}>{k.toUpperCase()} {signed(v!)}</button> : `${k.toUpperCase()} ${signed(v!)} `)} />}
      {m.skills && <Line k="Skills" v={Object.entries(m.skills).map(([k, v]) => dm ? <button key={k} className="chip" style={{ margin: 2 }} onClick={() => check(k, v)}>{k} {signed(v)}</button> : `${k} ${signed(v)} `)} />}
      <Line k="Vulnerabilities" v={m.vulnerabilities} />
      <Line k="Resistances" v={m.resistances} />
      <Line k="Immunities" v={m.immunities} />
      <Line k="Condition immunities" v={m.conditionImmunities} />
      <Line k="Senses" v={m.senses} />
      <Line k="Languages" v={m.languages} />
      {m.traits?.length ? <><div className="lab">Traits</div>{m.traits.map((t) => <div key={t.name}><b>{t.name}.</b> <Markdown text={t.text} /></div>)}</> : null}
      {actionList(m.actions, 'Actions')}
      {m.reactions?.length ? <><div className="lab">Reactions</div>{m.reactions.map((t) => <div key={t.name}><b>{t.name}.</b> <Markdown text={t.text} /></div>)}</> : null}
      {actionList(m.legendary, 'Legendary actions')}
      {m.text && <Markdown text={m.text} />}
      {!dm && <p className="sub">Turn on DM tools in Settings to roll from stat blocks.</p>}
    </>
  );
}

function ItemView({ i }: { i: Item }) {
  return (
    <>
      <Line k="Type" v={cap(i.type)} />
      <Line k="Rarity" v={i.rarity} />
      {i.attunement && <Line k="Attunement" v="Required" />}
      <Line k="Cost" v={i.cost} />
      <Line k="Weight" v={i.weight ? `${i.weight} lb` : undefined} />
      {i.weapon && (
        <>
          <Line k="Weapon" v={`${cap(i.weapon.category)} ${i.weapon.range}`} />
          <Line k="Damage" v={`${i.weapon.damage} ${i.weapon.damageType.toLowerCase()}${i.weapon.versatile ? ` (${i.weapon.versatile} two-handed)` : ''}`} />
          <Line k="Properties" v={i.weapon.properties.join(', ') || '—'} />
          {i.weapon.longRange && <Line k="Range" v={`${i.weapon.normalRange}/${i.weapon.longRange} ft.`} />}
        </>
      )}
      {i.armor && (
        <>
          <Line k="Armor" v={cap(i.armor.category)} />
          <Line k="AC" v={i.armor.category === 'shield' ? `+${i.armor.base}` : `${i.armor.base}${i.armor.dexBonus ? ` + Dex${i.armor.maxDex != null ? ` (max ${i.armor.maxDex})` : ''}` : ''}`} />
          {i.armor.strMin ? <Line k="Strength" v={i.armor.strMin} /> : null}
          {i.armor.stealthDisadvantage && <Line k="Stealth" v="Disadvantage" />}
        </>
      )}
      <div style={{ marginTop: 12 }}><Markdown text={i.text} /></div>
    </>
  );
}

function Features({ list }: { list: { level: number; name: string; text: string }[] }) {
  return (
    <>
      {list.map((f, i) => (
        <details key={i} className="card" style={{ padding: '10px 14px' }}>
          <summary><b>{f.name}</b> <span className="sub">· {ordinal(f.level)} level</span></summary>
          <div style={{ marginTop: 8 }}><Markdown text={f.text} /></div>
        </details>
      ))}
    </>
  );
}

export function ClassView({ c }: { c: ClassDef }) {
  const subs = useEntries('subclasses').filter((e) => (e.data as Subclass).class === c.name);
  return (
    <>
      <Line k="Hit die" v={`d${c.hitDie}`} />
      <Line k="Saving throws" v={c.savingThrows.map((s) => s.toUpperCase()).join(', ')} />
      <Line k="Skills" v={`Choose ${c.skillChoices.count}: ${c.skillChoices.from.join(', ')}`} />
      <Line k="Proficiencies" v={c.proficiencies.join(', ')} />
      {c.spellcasting && <Line k="Spellcasting" v={`${c.spellcasting.ability.toUpperCase()} · ${c.spellcasting.progression} caster`} />}
      <Line k={c.subclassTitle} v={`at level ${c.subclassLevel}${subs.length ? `: ${subs.map((s) => s.displayName).join(', ')}` : ''}`} />
      {c.multiclass && <Line k="Multiclass" v={`${c.multiclass.abilities.map((a) => a.toUpperCase()).join(c.multiclass.any ? ' or ' : ' and ')} ${c.multiclass.min}+`} />}
      {c.text && <Markdown text={c.text} />}
      <div className="lab">Features</div>
      <Features list={c.features} />
    </>
  );
}

function SubclassView({ s }: { s: Subclass }) {
  return (<><Line k="Class" v={s.class} /><div style={{ marginTop: 12 }}><Markdown text={s.text} /></div><div className="lab">Features</div><Features list={s.features} /></>);
}

export function RaceView({ r, subraces = true }: { r: Race; subraces?: boolean }) {
  const b = Object.entries(r.abilityBonuses).map(([k, v]) => `${k.toUpperCase()} ${signed(v!)}`).join(', ');
  return (
    <>
      <Line k="Ability scores" v={[b, r.abilityChoice && `+${r.abilityChoice.amount} to ${r.abilityChoice.count} others`].filter(Boolean).join('; ')} />
      <Line k="Size" v={r.size} />
      <Line k="Speed" v={`${r.speed} ft.`} />
      {r.skills?.length ? <Line k="Skills" v={r.skills.join(', ')} /> : null}
      {r.text && <div style={{ marginTop: 12 }}><Markdown text={r.text} /></div>}
      {r.languages && <><div className="lab">Languages</div><Markdown text={r.languages} /></>}
      {r.traits.length > 0 && <><div className="lab">Traits</div>{r.traits.map((t) => <div key={t.name}><b>{t.name}.</b> <Markdown text={t.text} /></div>)}</>}
      {subraces && r.subraces?.map((s) => (
        <div key={s.name} className="card">
          <b>{s.name}</b> <span className="sub">{Object.entries(s.abilityBonuses).map(([k, v]) => `${k.toUpperCase()} ${signed(v!)}`).join(', ')}</span>
          {s.text && <Markdown text={s.text} />}
          {s.traits.map((t) => <div key={t.name}><b>{t.name}.</b> <Markdown text={t.text} /></div>)}
        </div>
      ))}
    </>
  );
}

export function BackgroundView({ b }: { b: Background }) {
  return (
    <>
      <Line k="Skills" v={b.skills.join(', ')} />
      <Line k="Tools" v={b.tools?.join(', ')} />
      <Line k="Languages" v={b.languages} />
      <Line k="Equipment" v={b.equipment?.join(', ')} />
      {b.text && <Markdown text={b.text} />}
      <div className="lab">Feature: {b.feature.name}</div>
      <Markdown text={b.feature.text} />
    </>
  );
}
