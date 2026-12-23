export type Snapshot = { hp: number; temp: number; log: string[] };

export type PlayState = Snapshot & { history: Snapshot[] };

const HISTORY_LIMIT = 50;

export function startPlay(maxHp: number): PlayState {
  return { hp: maxHp, temp: 0, log: [], history: [] };
}

function act(state: PlayState, change: Partial<Snapshot>, text: string): PlayState {
  const { history, ...before } = state;
  return {
    ...before,
    ...change,
    log: [text, ...before.log],
    history: [...history, before].slice(-HISTORY_LIMIT),
  };
}

export function damage(state: PlayState, amount: number): PlayState {
  const fromTemp = Math.min(state.temp, amount);
  const hp = Math.max(0, state.hp - (amount - fromTemp));
  return act(state, { temp: state.temp - fromTemp, hp }, `Took ${amount} damage`);
}

export function heal(state: PlayState, amount: number, maxHp: number): PlayState {
  return act(state, { hp: Math.min(maxHp, state.hp + amount) }, `Healed ${amount}`);
}

export function gainTemp(state: PlayState, amount: number): PlayState {
  return act(state, { temp: Math.max(state.temp, amount) }, `Gained ${amount} temporary HP`);
}

export function note(state: PlayState, text: string): PlayState {
  return act(state, {}, text);
}

export function rewind(state: PlayState): PlayState {
  const previous = state.history.at(-1);
  if (!previous) return state;
  return { ...previous, history: state.history.slice(0, -1) };
}
