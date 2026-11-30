import { useMemo } from 'react';
import { useContent, type Entry } from '../content/registry';
import type { ClassDef, Race, Subclass, Background } from '../content/types';
import type { ContentLookup } from './character';

export function makeLookup(entries: Entry[]): ContentLookup {
  const by = <T,>(kind: string) => {
    const m = new Map<string, T>();
    // later packs win only if the name is not already taken (SRD first)
    for (const e of entries) if (e.kind === kind && !m.has(e.name.toLowerCase())) m.set(e.name.toLowerCase(), e.data as T);
    return m;
  };
  const classes = by<ClassDef>('classes');
  const races = by<Race>('races');
  const bgs = by<Background>('backgrounds');
  const subs = entries.filter((e) => e.kind === 'subclasses').map((e) => e.data as Subclass);
  return {
    cls: (n) => classes.get(n.toLowerCase()),
    race: (n) => races.get(n.toLowerCase()),
    background: (n) => bgs.get(n.toLowerCase()),
    subclass: (c, n) => subs.find((s) => s.class.toLowerCase() === c.toLowerCase() && s.name.toLowerCase() === n.toLowerCase()),
  };
}

export function useLookup(): ContentLookup {
  const entries = useContent((s) => s.entries);
  return useMemo(() => makeLookup(entries), [entries]);
}
