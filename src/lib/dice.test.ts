import { describe, expect, it } from 'vitest';
import { average, parseDice, roll, rollD20, rollDamage } from './dice';

const seq = (...vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

describe('dice', () => {
  it('parses expressions', () => {
    expect(parseDice('2d6+3')).toHaveLength(2);
    expect(parseDice('d20')[0]).toMatchObject({ kind: 'dice', count: 1, sides: 20 });
    expect(parseDice('4d6kh3')[0]).toMatchObject({ keep: { high: true, n: 3 } });
    expect(() => parseDice('2x6')).toThrow();
    expect(() => parseDice('')).toThrow();
  });
  it('rolls with keep-highest', () => {
    const r = roll('4d6kh3', seq(1, 6, 4, 5));
    expect(r.total).toBe(15);
  });
  it('handles subtraction', () => {
    expect(roll('1d8-1', seq(5)).total).toBe(4);
    expect(roll('2d4 + 1d6 - 2', seq(1, 2, 3)).total).toBe(4);
  });
  it('applies crit modes', () => {
    expect(rollDamage('1d8+3', true, 'double-dice', seq(4, 6)).total).toBe(13);
    expect(rollDamage('1d8+3', true, 'double-total', seq(4)).total).toBe(14);
    expect(rollDamage('1d8+3', true, 'max-plus-roll', seq(4)).total).toBe(15);
    expect(rollDamage('1d8+3', false, 'double-dice', seq(4)).total).toBe(7);
  });
  it('rolls d20 with advantage', () => {
    expect(rollD20(5, 'adv', seq(3, 17)).total).toBe(22);
    expect(rollD20(5, 'dis', seq(3, 17)).total).toBe(8);
  });
  it('computes averages', () => {
    expect(average('1d10')).toBe(5);
    expect(average('2d6+3')).toBe(10);
    expect(average('18d10+36')).toBe(135);
  });
});
