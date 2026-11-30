import { useState } from 'react';
import { avgHp, type ContentLookup } from '../../rules/character';
import { defaultRng } from '../../lib/dice';
import type { LevelRecord } from '../../types';

/** Per-level hit point choice: average (default), roll, or set. */
export function HpChoice({ die, rec, onChange, first }: { die: number; rec: LevelRecord; onChange: (r: LevelRecord) => void; first?: boolean }) {
  const [setting, setSetting] = useState(false);
  if (first) return <span className="sub">max {die} (first level)</span>;
  return (
    <div className="row" style={{ gap: 4 }}>
      <button className={`chip ${rec.hpMethod === 'avg' ? 'on' : ''}`} onClick={() => onChange({ ...rec, hp: avgHp(die), hpMethod: 'avg' })}>Avg {avgHp(die)}</button>
      <button className={`chip ${rec.hpMethod === 'roll' ? 'on' : ''}`} onClick={() => onChange({ ...rec, hp: defaultRng(die), hpMethod: 'roll' })}>{rec.hpMethod === 'roll' ? `Rolled ${rec.hp}` : `Roll d${die}`}</button>
      {setting || rec.hpMethod === 'set' ? (
        <input className="input num" type="number" inputMode="numeric" aria-label="Set HP" value={rec.hp} min={1} max={die}
          onChange={(e) => onChange({ ...rec, hp: Math.max(0, Number(e.target.value) || 0), hpMethod: 'set' })} onBlur={() => setSetting(false)} autoFocus={setting} />
      ) : (
        <button className="chip" onClick={() => setSetting(true)}>Set</button>
      )}
    </div>
  );
}

export function HpLevels({ levels, L, onChange }: { levels: LevelRecord[]; L: ContentLookup; onChange: (l: LevelRecord[]) => void }) {
  return (
    <>
      {levels.map((rec, i) => {
        const die = L.cls(rec.className)?.hitDie ?? 8;
        return (
          <div className="li" key={`${rec.className}-${rec.classLevel}`}>
            <span>{rec.className} {rec.classLevel} <span className="sub">d{die}</span></span>
            <HpChoice die={die} rec={rec} first={i === 0 && rec.hpMethod === 'max'} onChange={(r) => onChange(levels.map((x, j) => (j === i ? r : x)))} />
          </div>
        );
      })}
    </>
  );
}
