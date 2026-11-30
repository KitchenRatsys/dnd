import { useMemo, useState } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import { create } from 'zustand';
import { Header, useDebounced } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useContent, SRD_ID, type Entry } from '../../content/registry';
import { entrySummary, crLabel, cap } from '../../content/format';
import type { Kind, Spell, Monster, Item } from '../../content/types';

type Cat = 'all' | 'fav' | 'spells' | 'monsters' | 'items' | 'classes' | 'races' | 'backgrounds' | 'feats' | 'rules';
/** Categories shown on the Lookup landing page: [id, title, subtitle]. */
export const CATS: [Exclude<Cat, 'all'>, string, string][] = [
  ['spells', 'Spells', 'Filter by class, level, school'],
  ['monsters', 'Bestiary', 'Monsters by CR, type, size'],
  ['items', 'Items', 'Gear, weapons, armor, magic items'],
  ['classes', 'Classes', 'Classes and subclasses'],
  ['races', 'Races', 'Ancestries and subraces'],
  ['backgrounds', 'Backgrounds', 'Skills and features'],
  ['feats', 'Feats', ''],
  ['rules', 'Rules', 'Rules and conditions'],
  ['fav', '★ Favorites', 'Everything you starred'],
];
export const isCat = (c: string | undefined): c is Exclude<Cat, 'all'> => CATS.some(([id]) => id === c);
const catKinds: Record<Cat, Kind[] | null> = {
  all: null, fav: null, spells: ['spells'], monsters: ['monsters'], items: ['items'], classes: ['classes', 'subclasses'],
  races: ['races'], backgrounds: ['backgrounds'], feats: ['feats'], rules: ['rules', 'conditions'],
};

interface Filters {
  /** Search text per category ('' key = landing page). */
  queries: Record<string, string>; sources: string[] | null;
  spLevel: string; spClass: string; spSchool: string; conc: boolean; ritual: boolean;
  cr: string; mType: string; size: string;
  iType: string; rarity: string; attune: boolean;
}
const initial: Filters = { queries: {}, sources: null, spLevel: '', spClass: '', spSchool: '', conc: false, ritual: false, cr: '', mType: '', size: '', iType: '', rarity: '', attune: false };
/** Kept outside the component so filters survive leaving and returning to Lookup. */
export const useLookupState = create<Filters & { set(p: Partial<Filters>): void; reset(): void }>((set) => ({ ...initial, set: (p) => set(p), reset: () => set(initial) }));

const uniq = <T,>(xs: T[]) => [...new Set(xs)].filter((x) => x !== undefined && x !== '') as T[];

/** One category's list (or every category when cat is 'all', used by the landing search). */
export function LookupList({ cat, query, onQuery, embedded }: { cat: Cat; query: string; onQuery: (q: string) => void; embedded?: boolean }) {
  const f = useLookupState();
  const { entries, favorites, toggleFavorite, srd, installed, ready, error } = useContent();
  const q = useDebounced(query.trim().toLowerCase());
  const [limit, setLimit] = useState(100);

  const packs = useMemo(() => [...(srd ? [srd] : []), ...installed.filter((p) => p.enabled).map((p) => p.pack)], [srd, installed]);
  const kinds = catKinds[cat];
  const title = CATS.find(([id]) => id === cat)?.[1] ?? 'Lookup';
  const pool = useMemo(() => entries.filter((e) => !kinds || kinds.includes(e.kind)), [entries, kinds]);
  const opts = useMemo(() => {
    const spells = pool.filter((e) => e.kind === 'spells').map((e) => e.data as Spell);
    const mons = pool.filter((e) => e.kind === 'monsters').map((e) => e.data as Monster);
    const items = pool.filter((e) => e.kind === 'items').map((e) => e.data as Item);
    return {
      classes: uniq(spells.flatMap((s) => s.classes)).sort(),
      schools: uniq(spells.map((s) => s.school)).sort(),
      crs: uniq(mons.map((m) => m.cr)).sort((a, b) => a - b),
      mTypes: uniq(mons.map((m) => m.type)).sort(),
      sizes: ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'].filter((s) => mons.some((m) => m.size === s)),
      iTypes: uniq(items.map((i) => i.type)).sort(),
      rarities: ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact', 'Varies'].filter((r) => items.some((i) => i.rarity === r)),
    };
  }, [pool]);

  const results = useMemo(() => {
    return pool.filter((e) => {
      if (cat === 'fav' && !favorites.includes(e.key)) return false;
      if (f.sources && !f.sources.includes(e.packId)) return false;
      if (q && !e.displayName.toLowerCase().includes(q)) return false;
      if (cat === 'spells') {
        const s = e.data as Spell;
        if (f.spLevel !== '' && s.level !== Number(f.spLevel)) return false;
        if (f.spClass && !s.classes.includes(f.spClass)) return false;
        if (f.spSchool && s.school !== f.spSchool) return false;
        if (f.conc && !s.concentration) return false;
        if (f.ritual && !s.ritual) return false;
      }
      if (cat === 'monsters') {
        const m = e.data as Monster;
        if (f.cr !== '' && m.cr !== Number(f.cr)) return false;
        if (f.mType && m.type !== f.mType) return false;
        if (f.size && m.size !== f.size) return false;
      }
      if (cat === 'items') {
        const it = e.data as Item;
        if (f.iType && it.type !== f.iType) return false;
        if (f.rarity && it.rarity !== f.rarity) return false;
        if (f.attune && !it.attunement) return false;
      }
      return true;
    });
  }, [pool, f, cat, q, favorites]);

  const toggleSource = (id: string) => {
    const all = packs.map((p) => p.id);
    const cur = f.sources ?? all;
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    f.set({ sources: next.length === all.length ? null : next });
  };

  return (
    <>
      {!embedded && (
        <>
          <Header title={title} back="/lookup" />
          <input className="search" type="search" placeholder={`Search ${title.replace('★ ', '').toLowerCase()}…`} value={query} onChange={(e) => { onQuery(e.target.value); setLimit(100); }} aria-label="Search" />
        </>
      )}

      {packs.length > 1 && (
        <>
          <div className="lab">Sources</div>
          <div className="chips">
            {packs.map((p) => (
              <button key={p.id} className={`chip ${!f.sources || f.sources.includes(p.id) ? 'on' : ''}`} onClick={() => toggleSource(p.id)}>{p.abbreviation}</button>
            ))}
          </div>
        </>
      )}

      {cat === 'spells' && (
        <div className="g2" style={{ marginTop: 10 }}>
          <Select label="Level" value={f.spLevel} onChange={(spLevel) => f.set({ spLevel })} options={[['', 'Any level'], ['0', 'Cantrip'], ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => [String(l), `Level ${l}`] as [string, string])]} />
          <Select label="Class" value={f.spClass} onChange={(spClass) => f.set({ spClass })} options={[['', 'Any class'], ...opts.classes.map((c) => [c, c] as [string, string])]} />
          <Select label="School" value={f.spSchool} onChange={(spSchool) => f.set({ spSchool })} options={[['', 'Any school'], ...opts.schools.map((c) => [c, c] as [string, string])]} />
          <div className="chips" style={{ alignItems: 'center' }}>
            <button className={`chip ${f.conc ? 'on' : ''}`} onClick={() => f.set({ conc: !f.conc })}>Concentration</button>
            <button className={`chip ${f.ritual ? 'on' : ''}`} onClick={() => f.set({ ritual: !f.ritual })}>Ritual</button>
          </div>
        </div>
      )}
      {cat === 'monsters' && (
        <div className="g3" style={{ marginTop: 10 }}>
          <Select label="CR" value={f.cr} onChange={(cr) => f.set({ cr })} options={[['', 'Any CR'], ...opts.crs.map((c) => [String(c), `CR ${crLabel(c)}`] as [string, string])]} />
          <Select label="Type" value={f.mType} onChange={(mType) => f.set({ mType })} options={[['', 'Any type'], ...opts.mTypes.map((c) => [c, cap(c)] as [string, string])]} />
          <Select label="Size" value={f.size} onChange={(size) => f.set({ size })} options={[['', 'Any size'], ...opts.sizes.map((c) => [c, c] as [string, string])]} />
        </div>
      )}
      {cat === 'items' && (
        <div className="g3" style={{ marginTop: 10 }}>
          <Select label="Type" value={f.iType} onChange={(iType) => f.set({ iType })} options={[['', 'Any type'], ...opts.iTypes.map((c) => [c, cap(c)] as [string, string])]} />
          <Select label="Rarity" value={f.rarity} onChange={(rarity) => f.set({ rarity })} options={[['', 'Any rarity'], ...opts.rarities.map((c) => [c, c] as [string, string])]} />
          <button className={`chip ${f.attune ? 'on' : ''}`} onClick={() => f.set({ attune: !f.attune })}>Attunement</button>
        </div>
      )}

      {error && <div className="card warn">{error}</div>}
      <div className="sub" style={{ margin: '12px 0 4px' }}>{ready ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'Loading…'}</div>
      {results.slice(0, limit).map((e) => (
        <ResultRow key={e.key} e={e} fav={favorites.includes(e.key)} onFav={() => toggleFavorite(e.key)} />
      ))}
      {results.length > limit && <button className="btn wide" style={{ marginTop: 10 }} onClick={() => setLimit(limit + 200)}>Show more</button>}
      {ready && results.length === 0 && <div className="empty">{cat === 'fav' ? 'No favorites yet. Tap the star on any entry.' : 'Nothing matches.'}</div>}
    </>
  );
}

function ResultRow({ e, fav, onFav }: { e: Entry; fav: boolean; onFav: () => void }) {
  return (
    <div className="row" style={{ borderBottom: '1px solid var(--ln)', gap: 4 }}>
      <Link className="r" style={{ border: 0, flex: 1 }} to={`/lookup/${e.packId}/${e.kind}/${e.data.id}`}>
        <span><b style={{ fontSize: 15 }}>{e.displayName}</b><br /><span className="sub">{entrySummary(e)}</span></span>
        <span className={`tag ${e.packId === SRD_ID ? 'g' : ''}`}>{e.abbr}</span>
      </Link>
      <button className="btn sm ghost" style={{ color: fav ? 'var(--gold)' : 'var(--mut)' }} onClick={onFav} aria-label={fav ? 'Remove favorite' : 'Add favorite'} aria-pressed={fav}>
        <Icon name="star" className={`ico ${fav ? 'filled' : ''}`} />
      </button>
    </div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <select className="input" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );
}

/** Lookup landing page: pick a category, or search everything at once. */
export function LookupHome() {
  const f = useLookupState();
  const { entries, favorites, ready } = useContent();
  const q = f.queries[''] ?? '';
  const setQ = (v: string) => f.set({ queries: { ...f.queries, '': v } });
  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [id] of CATS) {
      const kinds = catKinds[id];
      out[id] = id === 'fav' ? favorites.length : entries.filter((e) => kinds?.includes(e.kind)).length;
    }
    return out;
  }, [entries, favorites]);
  return (
    <>
      <Header title="Lookup" />
      <input className="search" type="search" placeholder="Search everything…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search everything" />
      {q.trim() ? (
        <LookupList cat="all" query={q} onQuery={setQ} embedded />
      ) : (
        <div className="col" style={{ gap: 0 }}>
          {CATS.map(([id, title, sub]) => (
            <Link key={id} className="r" to={`/lookup/c/${id}`}>
              <span><b style={{ fontSize: 16 }}>{title}</b>{sub && <><br /><span className="sub">{sub}</span></>}</span>
              <span className="row" style={{ gap: 8 }}><span className="sub">{ready ? counts[id].toLocaleString() : ''}</span><span className="sub">›</span></span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export function LookupCategory() {
  const { cat } = useParams();
  const f = useLookupState();
  if (!isCat(cat)) return <Navigate to="/lookup" replace />;
  return <LookupList cat={cat} query={f.queries[cat] ?? ''} onQuery={(v) => f.set({ queries: { ...f.queries, [cat]: v } })} />;
}
