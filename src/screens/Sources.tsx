import { useState } from 'react';
import { Header, Toggle, Sheet, toast, confirmSheet } from '../components/ui';
import { useContent, entryCount, type InstalledPack } from '../content/registry';
import type { ValidationReport } from '../content/validate';
import { pickJson } from '../lib/files';
import { useSettings } from '../store/settings';

const FORMAT_DOC = 'https://github.com/KitchenRatsys/dnd/blob/main/docs/pack-format.md';

export function Sources() {
  const { srd, installed, install, setEnabled, remove } = useContent();
  const sourcesUrl = useSettings((s) => s.sourcesUrl);
  const [report, setReport] = useState<{ name: string; r: ValidationReport } | null>(null);

  const importPack = async () => {
    let json: unknown;
    try {
      json = await pickJson();
    } catch {
      return setReport({ name: 'Import failed', r: { errors: ['The file is not valid JSON.'], warnings: [], skipped: 0 } });
    }
    if (json == null) return;
    const res = await install(json);
    if (!res.ok) return setReport({ name: 'Pack not installed', r: res.report });
    toast(`${res.replaced ? 'Updated' : 'Installed'} ${res.name}`);
    if (res.report.warnings.length) setReport({ name: `${res.name}: installed with warnings`, r: res.report });
  };

  const del = async (p: InstalledPack) => {
    if (await confirmSheet(`Delete ${p.pack.name}? Characters keep what they already copied from it.`, 'Delete')) await remove(p.id);
  };

  return (
    <>
      <Header title="Sources" />
      {srd && (
        <div className="card">
          <div className="row sp">
            <div><b>{srd.name}</b> <span className="tag g">{srd.abbreviation}</span>
              <div className="sub">Built in · {entryCount(srd).toLocaleString()} entries · {srd.license}</div>
            </div>
            <Toggle label="SRD is always on" on disabled onChange={() => {}} />
          </div>
        </div>
      )}
      {installed.map((p) => (
        <div className="card" key={p.id}>
          <div className="row sp">
            <div>
              <b>{p.pack.name}</b> <span className="tag g">{p.pack.abbreviation}</span>
              <div className="sub">v{p.pack.version}{p.pack.author ? ` · by ${p.pack.author}` : ''} · {entryCount(p.pack)} entries</div>
            </div>
            <Toggle label={`Turn ${p.pack.name} ${p.enabled ? 'off' : 'on'}`} on={p.enabled} onChange={(v) => setEnabled(p.id, v)} />
          </div>
          {p.pack.description && <div className="sub" style={{ marginTop: 6 }}>{p.pack.description}</div>}
          {p.report.warnings.length > 0 && (
            <button className="btn sm ghost" style={{ color: 'var(--gold)', padding: 0, marginTop: 4 }} onClick={() => setReport({ name: p.pack.name, r: p.report })}>
              {p.report.warnings.length} warning{p.report.warnings.length > 1 ? 's' : ''}: {p.report.warnings[0]}
            </button>
          )}
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn sm danger" onClick={() => del(p)}>Delete</button>
          </div>
        </div>
      ))}
      <div className="row">
        <button className="btn pri grow" onClick={importPack}>Import pack (.json)</button>
        <a className="btn grow" href={sourcesUrl} target="_blank" rel="noopener noreferrer">Get more sources ↗</a>
      </div>
      <p className="sub">Turning a pack off hides it everywhere without deleting it. Importing a pack with the same id replaces the older version.</p>

      <div className="lab">Pack format</div>
      <pre>{`{
  "format": "dnd-pack/1",
  "id": "frost-isles",
  "name": "Frost Isles",
  "abbreviation": "FI",
  "version": "1.2.0",
  "author": "A fellow player",
  "spells": [{
    "name": "Frostwake Arrow",
    "level": 1, "school": "Evocation",
    "classes": ["Ranger"],
    "concentration": false, "ritual": false,
    "castingTime": "1 action",
    "range": "150 feet", "duration": "Instantaneous",
    "text": "…"
  }],
  "monsters": [], "items": [], "classes": []
}`}</pre>
      <a className="btn sm" href={FORMAT_DOC} target="_blank" rel="noopener noreferrer">Read the full format guide ↗</a>

      <Sheet open={!!report} onClose={() => setReport(null)} title="Validation report">
        <b>{report?.name}</b>
        {report?.r.errors.map((e, i) => <div key={i} className="li" style={{ color: 'var(--ac)' }}>{e}</div>)}
        {report?.r.warnings.map((e, i) => <div key={i} className="li" style={{ color: 'var(--gold)' }}>{e}</div>)}
        {report && report.r.skipped > 0 && <p className="sub">{report.r.skipped} entr{report.r.skipped > 1 ? 'ies were' : 'y was'} skipped.</p>}
      </Sheet>
    </>
  );
}

