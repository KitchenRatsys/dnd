import { ABILITIES, type Character } from './character';
import { shareOnPhone } from './saveFile';

const FORMAT = 'pocket-sheet-character/1';

export async function downloadJson(fileName: string, value: unknown) {
  const text = JSON.stringify(value, null, 2);
  if (await shareOnPhone(fileName, text)) return;

  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCharacter(character: Character) {
  return downloadJson(`${character.name}.json`, { format: FORMAT, character });
}

export function parseCharacter(text: string): Character {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('That file is not JSON.');
  }
  if (file?.format !== FORMAT) throw new Error('That is not a Pocket Sheet character.');

  const c = file.character;
  const valid =
    typeof c?.name === 'string' &&
    typeof c.className === 'string' &&
    Number.isInteger(c.level) &&
    c.level >= 1 &&
    c.level <= 20 &&
    ABILITIES.every((ability) => Number.isFinite(c.abilities?.[ability]));
  if (!valid) throw new Error('That character file is damaged or incomplete.');

  return { ...c, overrides: c.overrides ?? {}, id: crypto.randomUUID() };
}
