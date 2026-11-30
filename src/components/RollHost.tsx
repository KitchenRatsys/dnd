import { create } from 'zustand';
import { DiceResult } from './DiceResult';
import { Sheet } from './ui';
import type { RollResult } from '../lib/dice';

interface RollLine { label: string; result: RollResult; crit?: boolean }
const useRolls = create<{ title: string; lines: RollLine[]; nonce: number; open: boolean }>(() => ({ title: '', lines: [], nonce: 0, open: false }));

/** Show one or more roll results in a bottom sheet. */
export function showRolls(title: string, lines: RollLine[]) {
  useRolls.setState((s) => ({ title, lines, nonce: s.nonce + 1, open: true }));
}

export function RollHost() {
  const { title, lines, nonce, open } = useRolls();
  return (
    <Sheet open={open} onClose={() => useRolls.setState({ open: false })} title={title}>
      <div className={lines.length > 1 ? 'g2' : ''}>
        {lines.map((l, i) => (
          <div className="card" key={i}><DiceResult result={l.result} label={l.label} nonce={nonce} crit={l.crit} /></div>
        ))}
      </div>
    </Sheet>
  );
}
