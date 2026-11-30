import { create } from 'zustand';
import { local } from '../lib/storage';
import type { CritMode } from '../lib/dice';

export type Theme = 'system' | 'light' | 'dark';
export type DiceDisplay = 'result' | 'wheel' | 'die';

export interface Settings {
  theme: Theme;
  dmTools: boolean;
  diceDisplay: DiceDisplay;
  critMode: CritMode;
  showDiceMath: boolean;
  rules: { encumbrance: boolean; averageHpOnLevelUp: boolean };
  backupReminder: boolean;
  backupEveryDays: number;
  lastBackupAt: number | null;
  /** DM party list, for planning encounters. */
  party: import('../types').PartyMember[];
  /** Page that lists downloadable source packs. */
  sourcesUrl: string;
}

export const SOURCES_URL = 'https://github.com/KitchenRatsys/dnd/blob/main/docs/sources.md';

export const defaultSettings: Settings = {
  theme: 'system',
  dmTools: false,
  diceDisplay: 'wheel',
  critMode: 'double-dice',
  showDiceMath: true,
  rules: { encumbrance: false, averageHpOnLevelUp: true },
  backupReminder: true,
  backupEveryDays: 14,
  lastBackupAt: null,
  party: [],
  sourcesUrl: SOURCES_URL,
};

const KEY = 'dnd-settings';

interface SettingsState extends Settings {
  update(patch: Partial<Settings>): void;
  setRule(rule: keyof Settings['rules'], on: boolean): void;
}

export const useSettings = create<SettingsState>((setState, getState) => {
  const saved = local.read<Partial<Settings>>(KEY, {});
  const initial: Settings = { ...defaultSettings, ...saved, rules: { ...defaultSettings.rules, ...saved.rules } };
  const persist = () => {
    const { update: _u, setRule: _s, ...data } = getState();
    local.write(KEY, data);
  };
  return {
    ...initial,
    update(patch) {
      setState(patch);
      persist();
    },
    setRule(rule, on) {
      setState({ rules: { ...getState().rules, [rule]: on } });
      persist();
    },
  };
});

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
