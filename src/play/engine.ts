import type { Derived } from '../rules/character';
import { uid } from '../lib/id';
import type { Effect, PlayCore, PlayState } from './types';

export const HISTORY_LIMIT = 60;
export const EXPIRED_VISIBLE_ROUNDS = 2;

export function freshPlay(d: Pick<Derived, 'maxHp'>): PlayState {
  return {
    hp: d.maxHp.value, temp: 0, slotsUsed: [], pactUsed: 0, resourcesUsed: {}, hitDiceUsed: {}, conditions: [], inspiration: false,
    deathSaves: { success: 0, fail: 0 }, round: 1, effects: [], log: [], history: [],
  };
}

const core = (p: PlayState): PlayCore => {
  const { history: _h, ...rest } = p;
  return structuredClone(rest);
};

/** Apply a change as one undoable action, with an optional log line. */
export function act(p: PlayState, change: (draft: PlayCore) => void, log?: string, detail?: string): PlayState {
  const before = core(p);
  const draft = core(p);
  change(draft);
  if (log) draft.log = [{ id: uid('l_'), round: draft.round, at: Date.now(), text: log, detail }, ...draft.log].slice(0, 300);
  return { ...draft, history: [...p.history, before].slice(-HISTORY_LIMIT) };
}

/** Rewind undoes the last action of any kind. */
export function rewind(p: PlayState): PlayState {
  if (!p.history.length) return p;
  const prev = p.history[p.history.length - 1];
  return { ...structuredClone(prev), history: p.history.slice(0, -1) };
}

export interface DamageResult { state: PlayState; concentrationDc?: number; dropped: boolean }

/** Damage hits temp HP first, then HP. Returns the concentration save DC if concentrating. */
export function damage(p: PlayState, amount: number): DamageResult {
  if (amount <= 0) return { state: p, dropped: false };
  const conc = activeConcentration(p);
  let dropped = false;
  const fromTemp = Math.min(p.temp, amount);
  const fromHp = amount - fromTemp;
  const state = act(p, (s) => {
    s.temp -= fromTemp;
    const wasUp = s.hp > 0;
    s.hp = Math.max(0, s.hp - fromHp);
    if (s.hp === 0 && wasUp) {
      dropped = true;
      s.deathSaves = { success: 0, fail: 0 };
    } else if (s.hp === 0 && !wasUp) {
      s.deathSaves = { ...s.deathSaves, fail: Math.min(3, s.deathSaves.fail + 1) };
    }
  }, `Took ${amount} damage`, `${fromTemp ? `${fromTemp} from temp HP, ` : ''}HP ${p.hp} → ${Math.max(0, p.hp - fromHp)}`);
  return { state, dropped, concentrationDc: conc ? Math.max(10, Math.floor(amount / 2)) : undefined };
}

export function heal(p: PlayState, amount: number, max: number): PlayState {
  if (amount <= 0) return p;
  const to = Math.min(max, p.hp + amount);
  return act(p, (s) => {
    s.hp = to;
    if (to > 0) s.deathSaves = { success: 0, fail: 0 };
  }, `Healed ${amount}`, `HP ${p.hp} → ${to}`);
}

export function addTemp(p: PlayState, amount: number): PlayState {
  // Temp HP doesn't stack: keep the higher value.
  return act(p, (s) => { s.temp = Math.max(s.temp, amount); }, `Temp HP ${Math.max(p.temp, amount)}`);
}

export const activeConcentration = (p: Pick<PlayCore, 'effects'>) => p.effects.find((e) => e.concentration && e.expiredAt === undefined);

/** Start an effect; a new concentration effect ends the previous one automatically. */
export function startEffect(s: PlayCore, e: Omit<Effect, 'id'>): string | undefined {
  let ended: string | undefined;
  if (e.concentration) {
    const prev = activeConcentration(s);
    if (prev) {
      prev.expiredAt = s.round;
      prev.rounds = 0;
      ended = prev.name;
    }
  }
  s.effects.push({ ...e, id: uid('e_') });
  return ended;
}

/** Next round: effects count down, expire on their own, and expired ones clear after 2 rounds. */
export function nextRound(p: PlayState): PlayState {
  return act(p, (s) => {
    s.round += 1;
    for (const e of s.effects) {
      if (e.expiredAt !== undefined || e.rounds === null) continue;
      e.rounds -= 1;
      if (e.rounds <= 0) { e.rounds = 0; e.expiredAt = s.round; }
    }
    s.effects = s.effects.filter((e) => e.expiredAt === undefined || s.round - e.expiredAt < EXPIRED_VISIBLE_ROUNDS + 1);
  }, `Round ${p.round + 1}`);
}

export function removeEffect(p: PlayState, id: string): PlayState {
  const e = p.effects.find((x) => x.id === id);
  return act(p, (s) => { s.effects = s.effects.filter((x) => x.id !== id); }, e ? `Removed ${e.name}` : undefined);
}

/** Spell durations to rounds. Returns null for "until dispelled" style durations, 0 for instantaneous. */
export function durationRounds(duration: string): number | null {
  const d = duration.toLowerCase();
  if (d.includes('instantaneous')) return 0;
  const m = /(\d+)\s*(round|minute|hour|day)/.exec(d);
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] === 'round' ? n : m[2] === 'minute' ? n * 10 : m[2] === 'hour' ? n * 600 : n * 14400;
}

export function formatRounds(r: number): string {
  if (r >= 600 && r % 600 === 0) return `${r / 600} h`;
  if (r >= 10) return `${r} rounds · ${Math.round(r / 10)} min`;
  return `${r} round${r === 1 ? '' : 's'}`;
}

/** Lowest slot level >= min with a slot left; uses pact slots too. */
export function lowestSlot(p: PlayCore, d: Pick<Derived, 'slots' | 'pact'>, min: number): { level: number; pact: boolean } | null {
  for (let lv = Math.max(1, min); lv <= 9; lv++) {
    const total = d.slots[lv - 1] ?? 0;
    if (total - (p.slotsUsed[lv - 1] ?? 0) > 0) return { level: lv, pact: false };
    if (d.pact && d.pact.level === lv && d.pact.count - p.pactUsed > 0) return { level: lv, pact: true };
  }
  return null;
}

export function spendSlot(s: PlayCore, level: number, pact: boolean) {
  if (pact) s.pactUsed += 1;
  else {
    const used = [...s.slotsUsed];
    used[level - 1] = (used[level - 1] ?? 0) + 1;
    s.slotsUsed = used;
  }
}

export function shortRest(p: PlayState, d: Pick<Derived, 'resources'>): PlayState {
  return act(p, (s) => {
    s.pactUsed = 0;
    for (const r of d.resources) if (r.recharge === 'short') delete s.resourcesUsed[r.name];
  }, 'Short rest', 'Pact slots and short-rest resources recharged');
}

export function longRest(p: PlayState, d: Pick<Derived, 'maxHp' | 'resources' | 'hitDice' | 'level'>): PlayState {
  return act(p, (s) => {
    s.hp = d.maxHp.value;
    s.temp = 0;
    s.slotsUsed = [];
    s.pactUsed = 0;
    s.resourcesUsed = {};
    s.deathSaves = { success: 0, fail: 0 };
    // Regain spent hit dice up to half your level (minimum 1).
    let regain = Math.max(1, Math.floor(d.level / 2));
    for (const h of [...d.hitDice].sort((a, b) => b.die - a.die)) {
      const used = s.hitDiceUsed[h.die] ?? 0;
      const back = Math.min(used, regain);
      s.hitDiceUsed[h.die] = used - back;
      regain -= back;
    }
    s.effects = s.effects.filter((e) => e.rounds === null && e.expiredAt === undefined);
  }, 'Long rest', 'HP, slots and resources restored');
}

export function dawn(p: PlayState, d: Pick<Derived, 'resources'>): PlayState {
  return act(p, (s) => { for (const r of d.resources) if (r.recharge === 'dawn') delete s.resourcesUsed[r.name]; }, 'Dawn', 'Dawn resources recharged');
}
