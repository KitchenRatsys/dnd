import { ABILITIES, type Ability, type Character } from './character';
import { CLASS_NAMES, derive, modifier } from './rules';
import { StatBox } from './StatBox';

type Props = {
  character: Character;
  onChange: (next: Character) => void;
};

export function Sheet({ character, onChange }: Props) {
  const stats = derive(character);

  function setAbility(ability: Ability, score: number) {
    onChange({ ...character, abilities: { ...character.abilities, [ability]: score } });
  }

  function setOverride(key: string, value: number | undefined) {
    const overrides = { ...character.overrides };
    if (value === undefined) delete overrides[key];
    else overrides[key] = value;
    onChange({ ...character, overrides });
  }

  return (
    <section>
      <div className="fields">
        <label>
          Name
          <input
            value={character.name}
            onChange={(event) => onChange({ ...character, name: event.target.value })}
          />
        </label>
        <label>
          Class
          <select
            value={character.className}
            onChange={(event) => onChange({ ...character, className: event.target.value })}
          >
            {CLASS_NAMES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Level
          <input
            type="number"
            min={1}
            max={20}
            value={character.level}
            onChange={(event) => {
              const level = Math.min(20, Math.max(1, Number(event.target.value)));
              onChange({ ...character, level });
            }}
          />
        </label>
      </div>

      <div className="grid">
        {stats.map((stat) => (
          <StatBox key={stat.key} stat={stat} onOverride={(value) => setOverride(stat.key, value)} />
        ))}
      </div>

      <h2>Abilities</h2>
      <div className="grid">
        {ABILITIES.map((ability) => {
          const bonus = modifier(character.abilities[ability]);
          return (
            <label key={ability} className="ability">
              {ability.toUpperCase()} ({bonus >= 0 ? `+${bonus}` : bonus})
              <input
                type="number"
                value={character.abilities[ability]}
                onChange={(event) => setAbility(ability, Number(event.target.value))}
              />
            </label>
          );
        })}
      </div>
    </section>
  );
}
