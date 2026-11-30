import { useState } from 'react';
import { ABILITIES, type Ability, type Feat } from '../../content/types';
import { EntryPicker } from '../../components/Pickers';
import type { AsiChoice } from '../../types';

/** Ability score improvement: +2 to one, +1 to two, or a feat. */
export function AsiEditor({ value, onChange }: { value?: AsiChoice; onChange: (v: AsiChoice) => void }) {
  const [pick, setPick] = useState(false);
  const mode = value?.kind === 'feat' ? 'feat' : value?.kind === 'asi' && Object.values(value.bonuses).some((v) => v === 2) ? 'two' : value?.kind === 'asi' ? 'split' : 'two';
  const bonuses = value?.kind === 'asi' ? value.bonuses : {};
  const chosen = Object.entries(bonuses).filter(([, v]) => v).map(([k]) => k as Ability);
  const set = (b: Partial<Record<Ability, number>>) => onChange({ kind: 'asi', bonuses: b });
  return (
    <div>
      <div className="seg">
        <button className={mode === 'two' && value?.kind !== 'feat' ? 'on' : ''} onClick={() => set(chosen[0] ? { [chosen[0]]: 2 } : {})}>+2 to one</button>
        <button className={mode === 'split' ? 'on' : ''} onClick={() => set(Object.fromEntries(chosen.slice(0, 2).map((a) => [a, 1])))}>+1 to two</button>
        <button className={mode === 'feat' ? 'on' : ''} onClick={() => setPick(true)}>Feat</button>
      </div>
      {value?.kind === 'feat' ? (
        <div className="row sp"><b>{value.feat}</b><button className="btn sm" onClick={() => setPick(true)}>Change</button></div>
      ) : (
        <div className="chips">
          {ABILITIES.map((a) => {
            const on = !!bonuses[a];
            return (
              <button key={a} className={`chip ${on ? 'on' : ''}`} onClick={() => {
                if (mode === 'split') {
                  const next = on ? chosen.filter((x) => x !== a) : [...chosen, a].slice(-2);
                  set(Object.fromEntries(next.map((x) => [x, 1])));
                } else set(on ? {} : { [a]: 2 });
              }}>{a.toUpperCase()} {on ? `+${bonuses[a]}` : ''}</button>
            );
          })}
        </div>
      )}
      <EntryPicker open={pick} onClose={() => setPick(false)} kind="feats" title="Choose a feat"
        onPick={(e) => onChange({ kind: 'feat', feat: e.name, text: (e.data as Feat).text })} />
      {pick && null}
      <p className="sub" style={{ margin: '4px 0 0' }}>No feat you want? Pick +2/+1 now and add a custom feat on the sheet.</p>
    </div>
  );
}
