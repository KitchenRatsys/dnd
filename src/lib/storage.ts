import { createStore, get, set, del, entries, setMany, clear } from 'idb-keyval';

/** A keyed collection persisted in IndexedDB. Each collection gets its own object store. */
export interface Collection<T extends { id: string }> {
  all(): Promise<T[]>;
  get(id: string): Promise<T | undefined>;
  put(item: T): Promise<void>;
  putMany(items: T[]): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
}

export function collection<T extends { id: string }>(name: string): Collection<T> {
  const store = createStore(`dnd-app-${name}`, name);
  return {
    async all() {
      return (await entries<string, T>(store)).map(([, v]) => v);
    },
    get: (id) => get<T>(id, store),
    put: (item) => set(item.id, item, store),
    putMany: (items) => setMany(items.map((i) => [i.id, i] as [string, T]), store),
    remove: (id) => del(id, store),
    clear: () => clear(store),
  };
}

/** localStorage wrapper that never throws (private mode, blocked storage). */
export const local = {
  read<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  },
  write(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable */
    }
  },
};
