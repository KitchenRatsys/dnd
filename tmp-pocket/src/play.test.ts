import { describe, expect, it } from 'vitest';
import { damage, gainTemp, heal, rewind, startPlay } from './play';

describe('play', () => {
  it('takes damage from temporary HP first', () => {
    const hurt = damage(gainTemp(startPlay(20), 5), 8);
    expect(hurt).toMatchObject({ temp: 0, hp: 17 });
  });

  it('never goes below zero or above the maximum', () => {
    expect(damage(startPlay(20), 99).hp).toBe(0);
    expect(heal(damage(startPlay(20), 5), 99, 20).hp).toBe(20);
  });

  it('rewinds one action at a time', () => {
    const start = startPlay(20);
    const twice = damage(damage(start, 3), 4);
    expect(rewind(twice).hp).toBe(17);
    expect(rewind(rewind(twice))).toEqual(start);
    expect(rewind(start)).toEqual(start);
  });
});
