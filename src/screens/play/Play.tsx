import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Header, Seg, Sheet, Stepper, confirmSheet, toast } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { Icon } from '../../components/Icon';
import { DiceResult } from '../../components/DiceResult';
import { showRolls } from '../../components/RollHost';
import { useCharacter } from '../characters/Sheet';
import { useLookup } from '../../rules/content-lookup';
import { derive, type Derived } from '../../rules/character';
import { summary } from '../../rules/factory';
import { weaponAttacks, spellDamage, spellHeal, type Attack } from '../../rules/attacks';
import { useContent, entryKey } from '../../content/registry';
import { ordinal } from '../../content/format';
import type { Spell, Condition } from '../../content/types';
import { roll, rollD20, rollDamage, signed, type Adv, type RollResult } from '../../lib/dice';
import { uid } from '../../lib/id';
import { useSettings } from '../../store/settings';
import type { Character, SpellRef, CustomResource } from '../../types';
import { act, activeConcentration, addTemp, damage, dawn, durationRounds, formatRounds, freshPlay, heal, longRest, lowestSlot, nextRound, removeEffect, rewind, shortRest, spendSlot, startEffect } from '../../play/engine';
import type { PlayState } from '../../play/types';

export function Play() {
  const [c, save, loaded] = useCharacter();
  const L = useLookup();
  const d = useMemo(() => (c ? derive(c, L) : null), [c, L]);
  const [amt, setAmt] = useState(5);
  const [concDc, setConcDc] = useState<number | null>(null);
  if (!c || !d) return <><Header title="Play" back="/characters" /><div className="empty">{loaded ? 'Character not found.' : 'Loading…'}</div></>;

  const p: PlayState = { ...freshPlay(d), ...c.play } as PlayState;
  const set = (next: PlayState) => save({ ...c, play: next });
  const max = d.maxHp.value;
  const pct = Math.max(0, Math.min(100, (p.hp / max) * 100));
  const conc = activeConcentration(p);

  return (
    <>
      <Header title="" back={`/characters/${c.id}`} actions={<Link className="btn sm" to={`/characters/${c.id}`}>Sheet</Link>} />
      <div className="row" style={{ marginTop: -8, marginBottom: 10 }}>
        <Avatar c={c} />
        <div className="grow"><span className="nm">{c.name}</span> {p.inspiration && <span className="tag gold">★ Inspired</span>}<br /><span className="sub">{summary(c)} · AC {d.ac.value}</span></div>
        <button className={`btn sm ${p.inspiration ? 'pri' : ''}`} onClick={() => set(act(p, (s) => { s.inspiration = !s.inspiration; }, p.inspiration ? 'Used inspiration' : 'Gained inspiration'))} aria-pressed={p.inspiration}>
          <Icon name="star" className={`ico ${p.inspiration ? 'filled' : ''}`} /> Insp.
        </button>
      </div>

      {/* Rounds and effects */}
      <div className="card">
        <div className="row sp">
          <div><div className="sub">Combat</div><b style={{ fontSize: 24 }}>Round {p.round}</b></div>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn" disabled={!p.history.length} onClick={() => set(rewind(p))}><Icon name="undo" /> Rewind</button>
            <button className="btn pri" onClick={() => set(nextRound(p))}>Next round</button>
          </div>
        </div>
        {p.effects.length === 0 && <p className="sub" style={{ marginBottom: 0 }}>No active effects</p>}
        {p.effects.map((e) => (
          <div className="li" key={e.id} style={{ opacity: e.expiredAt !== undefined ? 0.5 : 1 }}>
            <span>{e.concentration && <span className="tag" style={{ marginRight: 6 }}>C</span>}{e.name}</span>
            <span className="row" style={{ gap: 6 }}>
              <span className="sub">{e.expiredAt !== undefined ? 'expired' : e.rounds === null ? 'ongoing' : formatRounds(e.rounds)}</span>
              <button className="btn sm ghost" aria-label={`Remove ${e.name}`} onClick={() => set(removeEffect(p, e.id))}>✕</button>
            </span>
          </div>
        ))}
        <AddEffect onAdd={(name, rounds, concentration) => set(act(p, (s) => { const ended = startEffect(s, { name, rounds, concentration }); if (ended) s.log.unshift({ id: uid('l_'), round: s.round, at: Date.now(), text: `${ended} ended (new concentration)` }); }, `Started ${name}`))} />
      </div>

      {/* Hit points */}
      <div className="card">
        <div className="row sp" style={{ alignItems: 'flex-end' }}>
          <div><div className="sub">Hit points</div><div className="hpbig">{p.hp}<span style={{ fontSize: 22, color: 'var(--mut)' }}> / {max}</span></div></div>
          <div style={{ textAlign: 'right' }}><div className="sub">Temp</div><b style={{ fontSize: 22 }}>{p.temp}</b></div>
        </div>
        <div className={`bar ${pct < 35 ? 'low' : ''}`} style={{ height: 10 }}><i style={{ width: `${pct}%` }} /></div>
        <div className="row" style={{ marginTop: 12, gap: 8 }}>
          <button className="btn" aria-label="Less" onClick={() => setAmt(Math.max(1, amt - 1))}>−</button>
          <input className="input num" style={{ width: 56, fontWeight: 700, fontSize: 18 }} type="number" inputMode="numeric" aria-label="Amount" value={amt} onChange={(e) => setAmt(Math.max(0, Number(e.target.value) || 0))} />
          <button className="btn" aria-label="More" onClick={() => setAmt(amt + 1)}>+</button>
          <button className="btn pri grow" onClick={() => { const r = damage(p, amt); set(r.state); if (r.concentrationDc) setConcDc(r.concentrationDc); if (r.dropped) toast(`${c.name} drops to 0 HP`); }}>Damage</button>
          <button className="btn grow" onClick={() => set(heal(p, amt, max))}>Heal</button>
        </div>
        <button className="btn sm" style={{ marginTop: 8 }} onClick={() => set(addTemp(p, amt))}>+{amt} temp HP</button>
        {p.hp === 0 && <DeathSaves p={p} set={set} />}
        {conc && (
          <div className="row" style={{ marginTop: 12, fontSize: 14 }}>
            <span className="tag">Concentrating</span><span className="grow">{conc.name}</span>
            <button className="btn sm" onClick={() => set(act(p, (s) => { const e = s.effects.find((x) => x.id === conc.id)!; e.expiredAt = s.round; e.rounds = 0; }, `Ended ${conc.name}`))}>End</button>
          </div>
        )}
      </div>

      <Slots c={c} d={d} p={p} set={set} />
      <Attacks c={c} d={d} p={p} set={set} />
      <Spells c={c} d={d} p={p} set={set} />
      <Resources c={c} d={d} p={p} set={set} save={save} />
      <Conditions p={p} set={set} />
      <Rests d={d} p={p} set={set} />
      <DiceTray onRoll={(text, r) => set(act(p, () => {}, text, `${r.total} (${r.expr})`))} />
      <Log p={p} />

      <Sheet open={concDc !== null} onClose={() => setConcDc(null)} title="Concentration check">
        <p>You're concentrating on <b>{conc?.name}</b>. Make a CON save, DC <b>{concDc}</b>.</p>
        <div className="row">
          <button className="btn grow" onClick={() => { showRolls('Concentration save', [{ label: `CON save vs DC ${concDc}`, result: rollD20(d.saves.con.value) }]); setConcDc(null); }}>Roll CON save {signed(d.saves.con.value)}</button>
          <button className="btn pri grow" onClick={() => { if (conc) set(act(damage(p, 0).state, (s) => { const e = s.effects.find((x) => x.id === conc.id); if (e) { e.expiredAt = s.round; e.rounds = 0; } }, `Lost concentration on ${conc.name}`)); setConcDc(null); }}>Failed: end it</button>
        </div>
      </Sheet>
    </>
  );
}

type P = { c: Character; d: Derived; p: PlayState; set: (p: PlayState) => void };

function DeathSaves({ p, set }: { p: PlayState; set: (p: PlayState) => void }) {
  const mark = (k: 'success' | 'fail', n: number) => set(act(p, (s) => { s.deathSaves = { ...s.deathSaves, [k]: s.deathSaves[k] === n ? n - 1 : n }; }, `Death save ${k === 'success' ? 'success' : 'failure'}`));
  return (
    <>
      <div className="lab">Death saves</div>
      {(['success', 'fail'] as const).map((k) => (
        <div className="row" key={k} style={{ marginTop: 6 }}>
          <span className="sub" style={{ width: 64 }}>{k === 'success' ? 'Success' : 'Failure'}</span>
          <div className="pips">{[1, 2, 3].map((n) => <button key={n} aria-label={`${k} ${n}`} className={`pip ${k === 'success' ? 'grn' : 'red'} ${p.deathSaves[k] >= n ? '' : 'u'}`} onClick={() => mark(k, n)} />)}</div>
        </div>
      ))}
      <button className="btn sm" style={{ marginTop: 8 }} onClick={() => {
        const r = roll('1d20');
        const n = r.total;
        showRolls('Death save', [{ label: n === 20 ? 'Natural 20: regain 1 HP' : n === 1 ? 'Natural 1: two failures' : n >= 10 ? 'Success' : 'Failure', result: r }]);
        set(act(p, (s) => {
          if (n === 20) { s.hp = 1; s.deathSaves = { success: 0, fail: 0 }; }
          else if (n === 1) s.deathSaves.fail = Math.min(3, s.deathSaves.fail + 2);
          else if (n >= 10) s.deathSaves.success = Math.min(3, s.deathSaves.success + 1);
          else s.deathSaves.fail = Math.min(3, s.deathSaves.fail + 1);
        }, `Death save: rolled ${n}`));
      }}>Roll death save</button>
      {p.deathSaves.fail >= 3 && <p style={{ color: 'var(--ac)', fontWeight: 700 }}>Three failures. The character dies.</p>}
      {p.deathSaves.success >= 3 && <p style={{ color: 'var(--ok)', fontWeight: 700 }}>Stable at 0 HP.</p>}
    </>
  );
}

function Slots({ d, p, set }: P) {
  const levels = d.slots.map((n, i) => [i + 1, n] as const).filter(([, n]) => n > 0);
  if (!levels.length && !d.pact) return null;
  const toggle = (lv: number, i: number) => set(act(p, (s) => {
    const used = [...s.slotsUsed];
    const u = used[lv - 1] ?? 0;
    used[lv - 1] = i < u ? i : i + 1;
    s.slotsUsed = used;
  }));
  return (
    <div className="card">
      <div className="row sp"><b>Spell slots</b><span className="sub">tap to spend</span></div>
      {levels.map(([lv, n]) => (
        <div className="row" style={{ marginTop: 8 }} key={lv}>
          <span className="sub" style={{ width: 40 }}>{ordinal(lv)}</span>
          <div className="pips">{Array.from({ length: n }, (_, i) => <button key={i} className={`pip ${i < n - (p.slotsUsed[lv - 1] ?? 0) ? '' : 'u'}`} aria-label={`${ordinal(lv)} slot ${i + 1}`} onClick={() => toggle(lv, n - 1 - i)} />)}</div>
        </div>
      ))}
      {d.pact && (
        <div className="row" style={{ marginTop: 8 }}>
          <span className="sub" style={{ width: 40 }}>Pact</span>
          <div className="pips">{Array.from({ length: d.pact.count }, (_, i) => <button key={i} className={`pip ${i < d.pact!.count - p.pactUsed ? '' : 'u'}`} aria-label={`Pact slot ${i + 1}`} onClick={() => set(act(p, (s) => { s.pactUsed = i < d.pact!.count - p.pactUsed ? p.pactUsed + 1 : p.pactUsed - 1; }))} />)}</div>
          <span className="sub">{ordinal(d.pact.level)} level · short rest</span>
        </div>
      )}
    </div>
  );
}

function Attacks({ c, d, p, set }: P) {
  const critMode = useSettings((s) => s.critMode);
  const [adv, setAdv] = useState<Adv>('normal');
  const attacks = useMemo(() => weaponAttacks(c, d), [c, d]);
  const attack = (a: Attack) => {
    const atk = rollD20(a.bonus, adv);
    const crit = atk.natural === 20;
    const dmg = rollDamage(a.damage, crit, critMode);
    showRolls(a.name, [{ label: `Attack${adv !== 'normal' ? ` (${adv === 'adv' ? 'advantage' : 'disadvantage'})` : ''}${atk.dice.length > 1 ? ` [${atk.dice.join(', ')}]` : ''}`, result: atk, crit }, { label: `${a.damageType} damage${crit ? ' (crit)' : ''}`, result: dmg, crit }]);
    set(act(p, () => {}, `${a.name}: ${atk.total} to hit, ${dmg.total} ${a.damageType}${crit ? ' (critical)' : ''}`));
  };
  return (
    <div className="card">
      <div className="row sp"><b>Attacks</b><span className="sub">attack and damage together</span></div>
      <Seg<Adv> label="Advantage" value={adv} onChange={setAdv} options={[['normal', 'Normal'], ['adv', 'Advantage'], ['dis', 'Disadvantage']]} />
      {attacks.map((a) => (
        <div className="li" key={a.id}>
          <span>{a.name}<br /><span className="sub">{a.damage} {a.damageType}{a.note ? ` · ${a.note}` : ''}</span></span>
          <button className="btn sm pri" onClick={() => attack(a)}>{signed(a.bonus)} · Roll</button>
        </div>
      ))}
    </div>
  );
}

function Spells({ c, d, p, set }: P) {
  const byKey = useContent((s) => s.byKey);
  const entries = useContent((s) => s.entries);
  const critMode = useSettings((s) => s.critMode);
  const [upcast, setUpcast] = useState<{ ref: SpellRef; spell: Spell } | null>(null);
  const list = c.spells.filter((s) => s.level === 0 || s.prepared !== false).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  if (!list.length) return null;
  const resolve = (ref: SpellRef): Spell | undefined =>
    (ref.id && ref.packId ? (byKey.get(entryKey(ref.packId, 'spells', ref.id))?.data as Spell | undefined) : undefined)
    ?? (entries.find((e) => e.kind === 'spells' && e.name === ref.name)?.data as Spell | undefined);
  const caster = (ref: SpellRef) => d.casters.find((x) => x.className === ref.source) ?? d.casters[0];

  const cast = async (ref: SpellRef, spell: Spell | undefined, level: number) => {
    const lvl = spell?.level ?? ref.level;
    // Use a slot of exactly the requested level (Cast passes the lowest available; Upcast passes the chosen one).
    const found = lvl === 0 ? null : lowestSlot(p, d, level);
    const slot = found && found.level === level ? found : null;
    let noSlot = false;
    if (lvl > 0 && !slot) {
      const ok = await confirmSheet(`No ${ordinal(level)}-level slots left. Cast ${ref.name} anyway?`, 'Cast anyway');
      if (!ok) return;
      noSlot = true;
    }
    const cs = caster(ref);
    const rolls: { label: string; result: RollResult; crit?: boolean }[] = [];
    let crit = false;
    if (spell?.attack && cs) {
      const atk = rollD20(cs.attack.value);
      crit = atk.natural === 20;
      rolls.push({ label: 'Spell attack', result: atk, crit });
    }
    const dmg = spell ? spellDamage(spell, level, d.level) : undefined;
    if (dmg) rolls.push({ label: `${spell?.damage?.type ?? ''} damage${spell?.save && cs ? ` · DC ${cs.dc.value} ${spell.save.ability.toUpperCase()}` : ''}`.trim(), result: rollDamage(dmg, crit, critMode), crit });
    const healExpr = spell && cs ? spellHeal(spell, level, d.mods[cs.ability]) : undefined;
    if (healExpr) rolls.push({ label: 'Healing (apply it yourself)', result: roll(healExpr) });
    const rounds = spell ? durationRounds(spell.duration) : null;
    set(act(p, (s) => {
      if (slot) spendSlot(s, slot.level, slot.pact);
      if (spell && rounds !== 0) {
        const ended = startEffect(s, { name: spell.name, rounds, concentration: spell.concentration, source: 'cast' });
        if (ended) s.log.unshift({ id: uid('l_'), round: s.round, at: Date.now(), text: `${ended} ended (concentration moved to ${spell.name})` });
      }
    }, `Cast ${ref.name}${lvl > 0 ? ` at ${ordinal(level)} level` : ''}${noSlot ? ' with no slot left' : ''}${slot?.pact ? ' (pact slot)' : ''}`,
      rolls.map((r) => `${r.label}: ${r.result.total}`).join(' · ') || undefined));
    if (rolls.length) showRolls(ref.name, rolls);
    else toast(`Cast ${ref.name}${spell?.save && cs ? ` · DC ${cs.dc.value} ${spell.save.ability.toUpperCase()} save` : ''}`);
  };

  const maxSlot = Math.max(d.slots.length, d.pact?.level ?? 0);
  return (
    <div className="card">
      <div className="row sp"><b>Spells</b><span className="sub">Cast uses the lowest slot</span></div>
      {list.map((ref) => {
        const spell = resolve(ref);
        const lvl = spell?.level ?? ref.level;
        const low = lvl > 0 ? lowestSlot(p, d, lvl) : null;
        return (
          <div className="li" key={ref.name}>
            <span>
              {spell?.concentration && <span className="tag" style={{ marginRight: 4 }}>C</span>}{ref.name}
              <br /><span className="sub">{lvl === 0 ? 'cantrip' : ordinal(lvl)}{spell ? ` · ${spell.castingTime}` : ''}{lvl > 0 && !low ? ' · no slots' : ''}</span>
            </span>
            <span className="row" style={{ gap: 4 }}>
              {lvl > 0 && lvl < maxSlot && <button className="btn sm" onClick={() => spell && setUpcast({ ref, spell })} disabled={!spell}>Upcast</button>}
              <button className="btn sm pri" onClick={() => cast(ref, spell, low?.level ?? lvl)}>Cast</button>
            </span>
          </div>
        );
      })}
      <Sheet open={!!upcast} onClose={() => setUpcast(null)} title={`Upcast ${upcast?.ref.name ?? ''}`}>
        {upcast && Array.from({ length: maxSlot - upcast.spell.level }, (_, i) => upcast.spell.level + 1 + i).map((lv) => {
          const left = (d.slots[lv - 1] ?? 0) - (p.slotsUsed[lv - 1] ?? 0) + (d.pact?.level === lv ? d.pact.count - p.pactUsed : 0);
          return <button key={lv} className="r" onClick={() => { const u = upcast; setUpcast(null); cast(u.ref, u.spell, lv); }}><span>{ordinal(lv)}-level slot</span><span className="sub">{left} left</span></button>;
        })}
      </Sheet>
    </div>
  );
}

function Resources({ c, d, p, set, save }: P & { save: (c: Character) => void }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<CustomResource>({ id: '', name: '', max: 1, recharge: 'long' });
  const list = d.resources;
  const use = (name: string, maxN: number, delta: number) => set(act(p, (s) => { s.resourcesUsed[name] = Math.max(0, Math.min(maxN, (s.resourcesUsed[name] ?? 0) + delta)); }, delta > 0 ? `Used ${name}` : `Regained ${name}`));
  return (
    <div className="card">
      <div className="row sp"><b>Resources</b><button className="btn sm" onClick={() => { setDraft({ id: uid('r_'), name: '', max: 1, recharge: 'long' }); setAdding(true); }}>+ Custom</button></div>
      {list.length === 0 && <p className="sub" style={{ marginBottom: 0 }}>No class resources. Add your own with a recharge rule.</p>}
      {list.map((r) => {
        const left = r.max - (p.resourcesUsed[r.name] ?? 0);
        const custom = c.resources.find((x) => x.name === r.name);
        return (
          <div className="li" key={`${r.className}${r.name}`}>
            <span>{r.name}<br /><span className="sub">{r.recharge === 'short' ? 'short rest' : r.recharge === 'long' ? 'long rest' : 'dawn'}{custom ? ' · custom' : ''}</span></span>
            <span className="row" style={{ gap: 6 }}>
              {r.max <= 8 && r.max < 99
                ? <div className="pips">{Array.from({ length: r.max }, (_, i) => <button key={i} className={`pip ${i < left ? '' : 'u'}`} style={{ width: 24, height: 24 }} aria-label={`${r.name} ${i + 1}`} onClick={() => use(r.name, r.max, i < left ? 1 : -1)} />)}</div>
                : <Stepper label={r.name} value={left} min={0} max={r.max} onChange={(v) => use(r.name, r.max, left - v)} />}
              {custom && <button className="btn sm ghost" aria-label={`Delete ${r.name}`} onClick={() => save({ ...c, resources: c.resources.filter((x) => x.id !== custom.id) })}>✕</button>}
            </span>
          </div>
        );
      })}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Custom resource">
        <label className="fld">Name<input className="input" value={draft.name} placeholder="e.g. Wand of Magic Missiles charges" onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
        <label className="fld">Uses<input className="input" type="number" inputMode="numeric" value={draft.max} onChange={(e) => setDraft({ ...draft, max: Math.max(1, Number(e.target.value) || 1) })} /></label>
        <div className="sub">Recharges on</div>
        <Seg<CustomResource['recharge']> label="Recharge" value={draft.recharge} onChange={(recharge) => setDraft({ ...draft, recharge })} options={[['short', 'Short rest'], ['long', 'Long rest'], ['dawn', 'Dawn']]} />
        <button className="btn pri wide" onClick={() => { if (draft.name.trim()) save({ ...c, resources: [...c.resources, { ...draft, name: draft.name.trim() }] }); setAdding(false); }}>Add</button>
      </Sheet>
    </div>
  );
}

function Conditions({ p, set }: { p: PlayState; set: (p: PlayState) => void }) {
  const entries = useContent((s) => s.entries);
  const names = useMemo(() => [...new Set([...entries.filter((e) => e.kind === 'conditions').map((e) => (e.data as Condition).name), 'Exhaustion'])].sort(), [entries]);
  return (
    <div className="card">
      <b>Conditions</b>
      <div className="chips" style={{ marginTop: 8 }}>
        {names.map((n) => {
          const on = p.conditions.includes(n);
          return <button key={n} className={`chip ${on ? 'on' : ''}`} onClick={() => set(act(p, (s) => { s.conditions = on ? s.conditions.filter((x) => x !== n) : [...s.conditions, n]; }, on ? `No longer ${n.toLowerCase()}` : `Now ${n.toLowerCase()}`))}>{n}</button>;
        })}
      </div>
    </div>
  );
}

function Rests({ d, p, set }: { d: Derived; p: PlayState; set: (p: PlayState) => void }) {
  const spendHd = (die: number) => {
    const r = roll(`1d${die}${d.mods.con >= 0 ? '+' : ''}${d.mods.con}`);
    const gain = Math.max(0, r.total);
    showRolls('Hit die', [{ label: `d${die} + CON`, result: r }]);
    set(act(p, (s) => { s.hitDiceUsed[die] = (s.hitDiceUsed[die] ?? 0) + 1; s.hp = Math.min(d.maxHp.value, s.hp + gain); }, `Spent a d${die} hit die`, `+${gain} HP`));
  };
  return (
    <div className="card">
      <b>Rests</b>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn grow" onClick={() => set(shortRest(p, d))}>Short rest</button>
        <button className="btn grow" onClick={async () => { if (await confirmSheet('Take a long rest? HP, spell slots and resources are restored.', 'Long rest')) set(longRest(p, d)); }}>Long rest</button>
        <button className="btn sm" onClick={() => set(dawn(p, d))}>Dawn</button>
      </div>
      <div className="lab">Hit dice</div>
      {d.hitDice.map((h) => {
        const left = h.count - (p.hitDiceUsed[h.die] ?? 0);
        return <div className="li" key={h.die}><span>d{h.die} <span className="sub">{h.className}</span></span><span className="row" style={{ gap: 6 }}><span className="v">{left}/{h.count}</span><button className="btn sm" disabled={left <= 0} onClick={() => spendHd(h.die)}>Spend</button></span></div>;
      })}
    </div>
  );
}

function DiceTray({ onRoll }: { onRoll: (text: string, r: RollResult) => void }) {
  const [adv, setAdv] = useState<Adv>('normal');
  const [expr, setExpr] = useState('');
  const [last, setLast] = useState<{ r: RollResult; n: number; label: string } | null>(null);
  const go = (label: string, r: RollResult) => { setLast({ r, label, n: (last?.n ?? 0) + 1 }); onRoll(`Rolled ${label}`, r); };
  return (
    <div className="card">
      <div className="row sp"><b>Dice</b><span className="sub">plain dice</span></div>
      <Seg<Adv> label="d20 mode" value={adv} onChange={setAdv} options={[['normal', 'Normal'], ['adv', 'Adv'], ['dis', 'Dis']]} />
      <div className="dice">
        {[4, 6, 8, 10, 12, 20, 100].map((n) => (
          <button key={n} onClick={() => go(`d${n}`, n === 20 ? rollD20(0, adv) : roll(`1d${n}`))}>d{n}</button>
        ))}
        <button onClick={() => go('2d6', roll('2d6'))}>2d6</button>
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <input className="input grow" placeholder="e.g. 3d8+2" value={expr} onChange={(e) => setExpr(e.target.value)} aria-label="Dice expression"
          onKeyDown={(e) => { if (e.key === 'Enter') { try { go(expr, roll(expr)); } catch { toast(`Can't read "${expr}"`); } } }} />
        <button className="btn" onClick={() => { try { go(expr, roll(expr)); } catch { toast(`Can't read "${expr}"`); } }}>Roll</button>
      </div>
      {last && <div style={{ marginTop: 10 }}><DiceResult result={last.r} nonce={last.n} label={last.label} /></div>}
    </div>
  );
}

function AddEffect({ onAdd }: { onAdd: (name: string, rounds: number | null, concentration: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [rounds, setRounds] = useState(10);
  const [conc, setConc] = useState(false);
  return (
    <>
      <button className="btn sm" style={{ marginTop: 8 }} onClick={() => setOpen(true)}>+ Effect</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Add an effect">
        <label className="fld">Name<input className="input" value={name} placeholder="e.g. Bless (from Aldric)" onChange={(e) => setName(e.target.value)} /></label>
        <div className="row sp"><span>Duration (rounds)</span><Stepper label="rounds" value={rounds} min={0} max={9999} onChange={setRounds} /></div>
        <div className="chips" style={{ margin: '8px 0' }}>
          {[[1, '1 round'], [10, '1 min'], [100, '10 min'], [600, '1 hour'], [0, 'No limit']].map(([r, t]) => <button key={t} className={`chip ${rounds === r ? 'on' : ''}`} onClick={() => setRounds(r as number)}>{t}</button>)}
        </div>
        <label className="row" style={{ gap: 8, margin: '8px 0' }}><input type="checkbox" checked={conc} onChange={(e) => setConc(e.target.checked)} /> Concentration</label>
        <button className="btn pri wide" onClick={() => { if (name.trim()) onAdd(name.trim(), rounds === 0 ? null : rounds, conc); setOpen(false); setName(''); }}>Start</button>
      </Sheet>
    </>
  );
}

function Log({ p }: { p: PlayState }) {
  const [all, setAll] = useState(false);
  const list = all ? p.log : p.log.slice(0, 8);
  return (
    <div className="card">
      <div className="row sp"><b>Session log</b><span className="sub">{p.log.length} entries</span></div>
      {list.length === 0 && <p className="sub" style={{ marginBottom: 0 }}>Nothing yet.</p>}
      {list.map((l) => (
        <div className="li" key={l.id} style={{ fontSize: 14 }}>
          <span>{l.text}{l.detail && <><br /><span className="sub">{l.detail}</span></>}</span>
          <span className="sub">R{l.round}</span>
        </div>
      ))}
      {p.log.length > 8 && <button className="btn sm ghost" onClick={() => setAll(!all)}>{all ? 'Show less' : 'Show all'}</button>}
    </div>
  );
}
