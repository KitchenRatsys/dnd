import { create } from 'zustand';
import { collection, local } from '../lib/storage';
import { KINDS, type ClassDef, type Kind, type Pack, type EntryOf, type Subclass, type Race, type Background, type Spell, type Item, type Monster, type Feat } from './types';
import { entryCount, validatePack, type ValidationReport } from './validate';

export const SRD_ID = 'srd-5.1';

export interface InstalledPack {
  id: string;
  pack: Pack;
  enabled: boolean;
  installedAt: number;
  report: ValidationReport;
}

/** One searchable entry in the merged index. */
export interface Entry<K extends Kind = Kind> {
  key: string; // `${packId}/${kind}/${id}`
  kind: K;
  packId: string;
  abbr: string;
  name: string;
  displayName: string;
  data: EntryOf<K>;
}

const packsDb = collection<InstalledPack>('packs');
const FAV_KEY = 'dnd-favorites';

interface ContentState {
  ready: boolean;
  error: string | null;
  srd: Pack | null;
  installed: InstalledPack[];
  entries: Entry[];
  byKey: Map<string, Entry>;
  favorites: string[];
  load(): Promise<void>;
  install(json: unknown): Promise<{ ok: boolean; report: ValidationReport; replaced?: boolean; name?: string }>;
  setEnabled(id: string, enabled: boolean): Promise<void>;
  remove(id: string): Promise<void>;
  toggleFavorite(key: string): void;
}

export const entryKey = (packId: string, kind: Kind, id: string) => `${packId}/${kind}/${id}`;

/**
 * Merge enabled packs into one list. Names that appear in more than one pack get the
 * pack abbreviation appended (except the built-in SRD copy), e.g. "Longbow (FI)".
 */
export function buildIndex(packs: Pack[]): Entry[] {
  const out: Entry[] = [];
  const counts = new Map<string, number>();
  for (const p of packs) for (const kind of KINDS) for (const e of p[kind] ?? []) {
    const k = `${kind}|${e.name.toLowerCase()}`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  for (const p of packs) for (const kind of KINDS) for (const e of (p[kind] ?? []) as EntryOf<Kind>[]) {
    const dup = (counts.get(`${kind}|${e.name.toLowerCase()}`) ?? 0) > 1 && p.id !== SRD_ID;
    out.push({ key: entryKey(p.id, kind, e.id), kind, packId: p.id, abbr: p.abbreviation, name: e.name, displayName: dup ? `${e.name} (${p.abbreviation})` : e.name, data: e });
  }
  out.sort((a, b) => a.displayName.localeCompare(b.displayName));
  return out;
}

const reindex = (srd: Pack | null, installed: InstalledPack[]) => {
  const packs = [...(srd ? [srd] : []), ...installed.filter((p) => p.enabled).map((p) => p.pack)];
  const entries = buildIndex(packs);
  return { entries, byKey: new Map(entries.map((e) => [e.key, e])) };
};

export const useContent = create<ContentState>((set, get) => ({
  ready: false,
  error: null,
  srd: null,
  installed: [],
  entries: [],
  byKey: new Map(),
  favorites: local.read<string[]>(FAV_KEY, []),

  async load() {
    if (get().ready) return;
    let srd: Pack | null = null;
    let error: string | null = null;
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}srd-5.1.json`);
      srd = (await res.json()) as Pack;
    } catch {
      error = 'Could not load the built-in SRD. Reload the app while online once to cache it.';
    }
    let installed: InstalledPack[] = [];
    try {
      installed = (await packsDb.all()).sort((a, b) => a.installedAt - b.installedAt);
    } catch {
      /* IndexedDB unavailable */
    }
    set({ srd, installed, error, ready: true, ...reindex(srd, installed) });
  },

  async install(json) {
    const { pack, report } = validatePack(json);
    if (!pack) return { ok: false, report };
    const existing = get().installed.find((p) => p.id === pack.id);
    const rec: InstalledPack = { id: pack.id, pack, enabled: existing?.enabled ?? true, installedAt: existing?.installedAt ?? Date.now(), report };
    const installed = existing ? get().installed.map((p) => (p.id === pack.id ? rec : p)) : [...get().installed, rec];
    await packsDb.put(rec);
    set({ installed, ...reindex(get().srd, installed) });
    return { ok: true, report, replaced: !!existing, name: pack.name };
  },

  async setEnabled(id, enabled) {
    const installed = get().installed.map((p) => (p.id === id ? { ...p, enabled } : p));
    const rec = installed.find((p) => p.id === id);
    if (rec) await packsDb.put(rec);
    set({ installed, ...reindex(get().srd, installed) });
  },

  async remove(id) {
    const installed = get().installed.filter((p) => p.id !== id);
    await packsDb.remove(id);
    set({ installed, ...reindex(get().srd, installed) });
  },

  toggleFavorite(key) {
    const f = get().favorites;
    const favorites = f.includes(key) ? f.filter((k) => k !== key) : [...f, key];
    local.write(FAV_KEY, favorites);
    set({ favorites });
  },
}));

export { entryCount };

// ---------- typed helpers used by characters and DM tools
export function entriesOf<K extends Kind>(entries: Entry[], kind: K): Entry<K>[] {
  return entries.filter((e) => e.kind === kind) as Entry<K>[];
}
export const useEntries = <K extends Kind>(kind: K) => entriesOf(useContent((s) => s.entries), kind);

/** Find an entry by name across enabled packs (prefers the SRD copy). */
export function findByName<K extends Kind>(entries: Entry[], kind: K, name: string): Entry<K> | undefined {
  const n = name.toLowerCase();
  const list = entries.filter((e) => e.kind === kind && e.name.toLowerCase() === n) as Entry<K>[];
  return list.find((e) => e.packId === SRD_ID) ?? list[0];
}

export type { ClassDef, Subclass, Race, Background, Spell, Item, Monster, Feat };
export function packMeta(packId: string): { name: string; abbreviation: string; version: string } | undefined {
  const s = useContent.getState();
  if (packId === SRD_ID && s.srd) return s.srd;
  return s.installed.find((p) => p.id === packId)?.pack;
}
