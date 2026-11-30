import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { collection } from '../lib/storage';

export interface CollectionState<T extends { id: string }> {
  items: T[];
  loaded: boolean;
  load(): Promise<void>;
  put(item: T): Promise<void>;
  putMany(items: T[]): Promise<void>;
  remove(id: string): Promise<void>;
  byId(id: string | undefined): T | undefined;
}

/** A zustand store mirroring an IndexedDB collection. Writes update memory first, then disk. */
export function collectionStore<T extends { id: string }>(name: string): UseBoundStore<StoreApi<CollectionState<T>>> {
  const col = collection<T>(name);
  return create<CollectionState<T>>((set, get) => ({
    items: [],
    loaded: false,
    async load() {
      if (get().loaded) return;
      const items = await col.all();
      set({ items, loaded: true });
    },
    async put(item) {
      const items = get().items;
      const i = items.findIndex((x) => x.id === item.id);
      set({ items: i < 0 ? [...items, item] : items.map((x) => (x.id === item.id ? item : x)) });
      await col.put(item);
    },
    async putMany(list) {
      const map = new Map(get().items.map((x) => [x.id, x]));
      for (const x of list) map.set(x.id, x);
      set({ items: [...map.values()] });
      await col.putMany(list);
    },
    async remove(id) {
      set({ items: get().items.filter((x) => x.id !== id) });
      await col.remove(id);
    },
    byId(id) {
      return id ? get().items.find((x) => x.id === id) : undefined;
    },
  }));
}
