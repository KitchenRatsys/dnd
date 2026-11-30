import { useEffect, useState } from 'react';
import { Sheet } from '../../components/ui';
import type { Stat } from '../../rules/character';
import { signed } from '../../lib/dice';

/** Shows the math behind a stat; in edit mode also lets the player override it. */
export function StatSheet({ stat, editing, onClose, onOverride, asModifier }: {
  stat: Stat | null;
  editing: boolean;
  onClose: () => void;
  onOverride: (key: string, value: number | undefined) => void;
  asModifier?: boolean;
}) {
  const [v, setV] = useState('');
  useEffect(() => setV(stat ? String(stat.value) : ''), [stat]);
  const fmt = (n: number) => (asModifier ? signed(n) : String(n));
  return (
    <Sheet open={!!stat} onClose={onClose} title={stat?.label}>
      {stat && (
        <>
          {stat.parts.map(([label, n], i) => (
            <div className="li" key={i}><span>{label}</span><span className="v">{i === 0 ? n : signed(n)}</span></div>
          ))}
          <div className="li"><b>Calculated</b><b className="v">{fmt(stat.calc)}</b></div>
          {stat.overridden && <div className="li"><span><span className="gdot" style={{ marginRight: 6 }} />Your value</span><b className="v">{fmt(stat.value)}</b></div>}
          {editing ? (
            <>
              <label className="fld" style={{ marginTop: 12 }}>Override
                <input className="input" type="number" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} autoFocus />
              </label>
              <div className="row">
                {stat.overridden && <button className="btn grow" onClick={() => { onOverride(stat.key, undefined); onClose(); }}>Reset to calculated</button>}
                <button className="btn pri grow" onClick={() => { const n = Number(v); onOverride(stat.key, Number.isFinite(n) && v !== '' && n !== stat.calc ? n : undefined); onClose(); }}>Save</button>
              </div>
            </>
          ) : (
            <>
              {stat.overridden && <button className="btn wide" style={{ marginTop: 10 }} onClick={() => { onOverride(stat.key, undefined); onClose(); }}>Reset to calculated</button>}
              <p className="sub">Tap Edit on the sheet to override any value.</p>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
