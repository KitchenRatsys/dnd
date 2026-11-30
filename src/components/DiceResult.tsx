import { describe, type RollResult } from '../lib/dice';
import { prefersReducedMotion, useSettings } from '../store/settings';

/** Shows a roll total using the chosen dice display (result only, number wheel, rolling die). */
export function DiceResult({ result, label, nonce, crit }: { result: RollResult; label?: string; nonce?: number; crit?: boolean }) {
  const display = useSettings((s) => s.diceDisplay);
  const showMath = useSettings((s) => s.showDiceMath);
  const anim = prefersReducedMotion() || display === 'result' ? '' : display === 'wheel' ? 'roll-wheel' : 'roll-die';
  const nat = result.natural;
  return (
    <div className="center" aria-live="polite">
      {label && <div className="sub">{label}</div>}
      <div className="res">
        <span key={nonce} className={anim}>{result.total}</span>
      </div>
      {(nat === 20 || crit) && <span className="tag gold">Critical</span>}
      {nat === 1 && <span className="tag">Natural 1</span>}
      {showMath && <div className="sub">{result.expr} · {describe(result)}</div>}
    </div>
  );
}
