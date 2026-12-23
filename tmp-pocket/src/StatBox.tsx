import { useState } from 'react';
import type { Stat } from './rules';

type Props = {
  stat: Stat;
  onOverride: (value: number | undefined) => void;
};

export function StatBox({ stat, onOverride }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="stat">
      <button className="stat-face" onClick={() => setOpen(!open)}>
        <strong>{stat.value}</strong>
        <span>
          {stat.label}
          {stat.overridden && ' (changed)'}
        </span>
      </button>

      {open && (
        <div className="stat-math">
          {stat.parts.map((part) => (
            <p key={part.label}>
              {part.label}: {part.amount}
            </p>
          ))}
          <p>Calculated: {stat.calculated}</p>
          <button onClick={() => onOverride(stat.value + 1)}>+1</button>
          <button onClick={() => onOverride(stat.value - 1)}>−1</button>
          {stat.overridden && <button onClick={() => onOverride(undefined)}>Reset</button>}
        </div>
      )}
    </div>
  );
}
