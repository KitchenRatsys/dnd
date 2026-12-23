import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { parseCharacter } from './files';

const wrap = (character: unknown) =>
  JSON.stringify({ format: 'pocket-sheet-character/1', character });

describe('parseCharacter', () => {
  it('reads back an exported character under a new id', () => {
    const original = { ...newCharacter(), name: 'Pip' };
    const copy = parseCharacter(wrap(original));
    expect(copy.name).toBe('Pip');
    expect(copy.id).not.toBe(original.id);
  });

  it('rejects files that are not ours', () => {
    expect(() => parseCharacter('hello')).toThrow('not JSON');
    expect(() => parseCharacter('{"format":"something-else"}')).toThrow('not a Pocket Sheet');
  });

  it('rejects a character with missing parts', () => {
    expect(() => parseCharacter(wrap({ name: 'Pip' }))).toThrow('damaged');
  });
});
