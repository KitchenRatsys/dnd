import { get, set } from 'idb-keyval';
import type { Character } from './character';
import type { Pack } from './packs';

export async function loadCharacters(): Promise<Character[]> {
  return (await get<Character[]>('characters')) ?? [];
}

export function saveCharacters(characters: Character[]): Promise<void> {
  return set('characters', characters);
}

export async function loadPacks(): Promise<Pack[]> {
  return (await get<Pack[]>('packs')) ?? [];
}

export function savePacks(packs: Pack[]): Promise<void> {
  return set('packs', packs);
}
