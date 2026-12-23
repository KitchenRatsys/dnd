import { useState } from 'react';
import type { Character } from './character';
import { roll } from './dice';
import { damage, gainTemp, heal, note, rewind, startPlay } from './play';
import { derive } from './rules';

type Props = {
  character: Character;
  onChange: (next: Character) => void;
};

export function Play({ character, onChange }: Props) {
  const [amount, setAmount] = useState(5);
  const [dice, setDice] = useState('1d20');

  const maxHp = derive(character).find((stat) => stat.key === 'maxHp')!.value;
  const play = character.play ?? startPlay(maxHp);
  const save = (next: typeof play) => onChange({ ...character, play: next });

  function rollDice() {
    try {
      save(note(play, `Rolled ${dice}: ${roll(dice)}`));
    } catch (error) {
      alert((error as Error).message);
    }
  }

  return (
    <section>
      <h2>
        HP {play.hp}/{maxHp} {play.temp > 0 && `(+${play.temp} temporary)`}
      </h2>
      <div className="row">
        <input
          type="number"
          min={0}
          aria-label="Amount"
          value={amount}
          onChange={(event) => setAmount(Math.max(0, Number(event.target.value)))}
        />
        <button onClick={() => save(damage(play, amount))}>Damage</button>
        <button onClick={() => save(heal(play, amount, maxHp))}>Heal</button>
        <button onClick={() => save(gainTemp(play, amount))}>Temporary HP</button>
      </div>
      <div className="row">
        <input aria-label="Dice" value={dice} onChange={(event) => setDice(event.target.value)} />
        <button onClick={rollDice}>Roll</button>
        <button onClick={() => save(rewind(play))} disabled={play.history.length === 0}>
          Rewind
        </button>
      </div>
      <ul>
        {play.log.map((line, index) => (
          <li key={play.log.length - index}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
