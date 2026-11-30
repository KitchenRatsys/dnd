import { create } from 'zustand';

/** Remembers the open character so the Characters tab returns to it after visiting other tabs. */
export const useLastCharacter = create<{ path: string | null; set(p: string | null): void }>((set) => ({ path: null, set: (path) => set({ path }) }));
