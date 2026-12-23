import { useCharacters, useTemplates } from './data';
import type { Character, Template } from '../types';
import { uid } from '../lib/id';
import { touch } from '../rules/factory';
import { downloadJson, slug } from '../lib/files';

export const CHARACTER_FORMAT = 'dnd-app-character/1';
export const TEMPLATE_FORMAT = 'dnd-app-template/1';

export const saveCharacter = (c: Character) => useCharacters.getState().put(touch(c));

export function cloneCharacter(c: Character, patch: Partial<Character> = {}): Character {
  const now = Date.now();
  return { ...structuredClone(c), id: uid('c_'), createdAt: now, updatedAt: now, ...patch };
}

export function exportCharacter(c: Character) {
  return downloadJson(`${slug(c.name)}.json`, { format: CHARACTER_FORMAT, character: c });
}

export function exportTemplate(t: Template) {
  return downloadJson(`${slug(t.name)}-template.json`, { format: TEMPLATE_FORMAT, template: t });
}

export async function saveAsTemplate(c: Character, name = `${c.name} build`) {
  const now = Date.now();
  const snapshot = structuredClone(c);
  delete snapshot.play;
  const t: Template = { id: uid('t_'), name, createdAt: now, updatedAt: now, character: snapshot };
  await useTemplates.getState().put(t);
  return t;
}

/** Accepts an exported character, an exported template, or a bare character object. */
export function parseCharacterFile(json: unknown): { character?: Character; template?: Template } | null {
  if (!json || typeof json !== 'object') return null;
  const o = json as Record<string, unknown>;
  if (o.format === CHARACTER_FORMAT && o.character) return { character: o.character as Character };
  if (o.format === TEMPLATE_FORMAT && o.template) return { template: o.template as Template };
  if (typeof o.name === 'string' && Array.isArray(o.classes) && o.abilities) return { character: o as unknown as Character };
  return null;
}
