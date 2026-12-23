import { create } from 'zustand';

/** Remembers the open character so the Characters tab returns to it after visiting other tabs. */
export const useLastCharacter = create<{ path: string | null; set(p: string | null): void }>((set) => ({ path: null, set: (path) => set({ path }) }));

/** The sheet view last open for each character, so returning from Play or Lookup lands on it. */
export const useSheetTab = create<{ tabs: Record<string, string>; set(id: string, tab: string): void }>((set) => ({ tabs: {}, set: (id, tab) => set((s) => ({ tabs: { ...s.tabs, [id]: tab } })) }));
