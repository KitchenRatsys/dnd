import { describe, expect, it } from 'vitest';
import { act, addTemp, damage, durationRounds, freshPlay, heal, longRest, lowestSlot, nextRound, rewind, startEffect } from './engine';

const d = { maxHp: { value: 30 } } as never;
const base = () => freshPlay(d);

describe('play engine', () => {
  it('damage hits temp HP first', () => {
    let p = addTemp(base(), 5);
    p = damage(p, 8).state;
    expect(p.temp).toBe(0);
    expect(p.hp).toBe(27);
  });
  it('reports concentration DC', () => {
    let p = act(base(), (s) => { startEffect(s, { name: 'Bless', rounds: 10, concentration: true }); });
    expect(damage(p, 8).concentrationDc).toBe(10);
    expect(damage(p, 30).concentrationDc).toBe(15);
    p = act(p, (s) => { s.effects = []; });
    expect(damage(p, 8).concentrationDc).toBeUndefined();
  });
  it('drops to 0 and resets death saves; damage at 0 adds a failure', () => {
    let p = damage(base(), 40).state;
    expect(p.hp).toBe(0);
    p = damage(p, 1).state;
    expect(p.deathSaves.fail).toBe(1);
    p = heal(p, 5, 30);
    expect(p.hp).toBe(5);
    expect(p.deathSaves.fail).toBe(0);
  });
  it('new concentration ends the previous one', () => {
    const p = act(base(), (s) => {
      startEffect(s, { name: 'Bless', rounds: 10, concentration: true });
      const ended = startEffect(s, { name: "Hunter's Mark", rounds: 600, concentration: true });
      expect(ended).toBe('Bless');
    });
    expect(p.effects.filter((e) => e.expiredAt === undefined).map((e) => e.name)).toEqual(["Hunter's Mark"]);
  });
  it('effects count down, expire, then clear after 2 rounds', () => {
    let p = act(base(), (s) => { startEffect(s, { name: 'Shield', rounds: 1, concentration: false }); });
    p = nextRound(p);
    expect(p.effects[0].expiredAt).toBe(2);
    p = nextRound(p);
    expect(p.effects).toHaveLength(1);
    p = nextRound(p);
    expect(p.effects).toHaveLength(1);
    p = nextRound(p);
    expect(p.effects).toHaveLength(0);
  });
  it('rewind undoes any action', () => {
    let p = damage(base(), 5).state;
    p = nextRound(p);
    p = rewind(p);
    expect(p.round).toBe(1);
    p = rewind(p);
    expect(p.hp).toBe(30);
    expect(rewind(p)).toBe(p);
  });
  it('slots: lowest available, then pact', () => {
    const dd = { slots: [2, 1], pact: { count: 1, level: 3 } };
    const s = { ...base(), slotsUsed: [2] };
    expect(lowestSlot(s, dd, 1)).toEqual({ level: 2, pact: false });
    expect(lowestSlot({ ...s, slotsUsed: [2, 1] }, dd, 1)).toEqual({ level: 3, pact: true });
    expect(lowestSlot({ ...s, slotsUsed: [2, 1], pactUsed: 1 }, dd, 1)).toBeNull();
  });
  it('long rest restores', () => {
    let p = damage(base(), 10).state;
    p = act(p, (s) => { s.slotsUsed = [2]; s.hitDiceUsed = { 10: 3 }; });
    p = longRest(p, { maxHp: { value: 30 }, resources: [], hitDice: [{ die: 10, count: 4, className: 'Fighter' }], level: 4 } as never);
    expect(p.hp).toBe(30);
    expect(p.slotsUsed).toEqual([]);
    expect(p.hitDiceUsed[10]).toBe(1);
  });
  it('parses durations', () => {
    expect(durationRounds('Concentration, up to 1 minute')).toBe(10);
    expect(durationRounds('Up to 1 hour')).toBe(600);
    expect(durationRounds('1 round')).toBe(1);
    expect(durationRounds('Instantaneous')).toBe(0);
    expect(durationRounds('Until dispelled')).toBeNull();
  });
});
