import { describe, expect, it } from 'vitest';
import { roll } from './dice';

describe('roll', () => {
  const alwaysFour = () => 4;

  it('adds the dice and the bonus', () => {
    expect(roll('2d6 + 3', alwaysFour)).toBe(11);
    expect(roll('d20', alwaysFour)).toBe(4);
    expect(roll('1d8-1', alwaysFour)).toBe(3);
  });

  it('refuses nonsense', () => {
    expect(() => roll('two dice')).toThrow();
    expect(() => roll('0d6')).toThrow();
  });

  it('stays in range with real dice', () => {
    for (let i = 0; i < 1000; i++) {
      const result = roll('1d6');
      expect(result).toBeGreaterThanOrEqual(1);
      expect(result).toBeLessThanOrEqual(6);
    }
  });
});
