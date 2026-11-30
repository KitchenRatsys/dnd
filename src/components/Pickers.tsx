import { useMemo, useState } from 'react';
import { Sheet, useDebounced } from './ui';
import { useContent, SRD_ID, type Entry } from '../content/registry';
import { entrySummary } from '../content/format';
import type { Kind } from '../content/types';

/** Searchable list of entries of one kind, with optional filter, for adding to a character or encounter. */
export function EntryPicker<K extends Kind>({ open, onClose, kind, title, filter, selected, onPick, multi }: {
  open: boolean;
  onClose: () => void;
  kind: K;
  title: string;
  filter?: (e: Entry<K>) => boolean;
  selected?: (e: Entry<K>) => boolean;
  onPick: (e: Entry<K>) => void;
  multi?: boolean;
}) {
  const entries = useContent((s) => s.entries);
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim().toLowerCase());
  const list = useMemo(
    () => (entries.filter((e) => e.kind === kind) as Entry<K>[]).filter((e) => (!filter || filter(e)) && (!dq || e.displayName.toLowerCase().includes(dq))),
    [entries, kind, filter, dq],
  );
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <input className="search" type="search" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
      <div className="sub">{list.length} found</div>
      {list.slice(0, 150).map((e) => {
        const on = selected?.(e);
        return (
          <button key={e.key} className="r" onClick={() => { onPick(e); if (!multi) onClose(); }} aria-pressed={on}>
            <span><b style={{ fontSize: 15 }}>{on ? '✓ ' : ''}{e.displayName}</b><br /><span className="sub">{entrySummary(e)}</span></span>
            <span className={`tag ${e.packId === SRD_ID ? 'g' : ''}`}>{e.abbr}</span>
          </button>
        );
      })}
      {list.length > 150 && <p className="sub">Showing 150. Search to narrow it down.</p>}
      {multi && <button className="btn pri wide" style={{ marginTop: 10 }} onClick={onClose}>Done</button>}
    </Sheet>
  );
}
