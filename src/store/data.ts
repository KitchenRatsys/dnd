import { collectionStore } from './collections';
import type { Character, Template, Encounter } from '../types';

export const useCharacters = collectionStore<Character>('characters');
export const useTemplates = collectionStore<Template>('templates');
export const useEncounters = collectionStore<Encounter>('encounters');

export async function loadAll() {
  await Promise.all([useCharacters.getState().load(), useTemplates.getState().load(), useEncounters.getState().load()]);
}
