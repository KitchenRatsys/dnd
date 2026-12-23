import { useEffect, useState } from 'react';
import { checkPack, findSpells, type Pack } from './packs';
import { loadPacks, savePacks } from './storage';

async function loadStarter(): Promise<Pack[]> {
  const response = await fetch(`${import.meta.env.BASE_URL}packs/starter.json`);
  const { pack } = checkPack(await response.json());
  return pack ? [pack] : [];
}

export function Lookup() {
  const [starter, setStarter] = useState<Pack[]>([]);
  const [installed, setInstalled] = useState<Pack[]>([]);
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('all');
  const [problems, setProblems] = useState<string[]>([]);

  useEffect(() => {
    loadStarter()
      .then(setStarter)
      .catch(() => setProblems(['The starter spells could not be loaded.']));
    loadPacks().then(setInstalled);
  }, []);

  const packs = [...starter, ...installed];
  const results = findSpells(packs, search, source);

  async function importPack(file: File | undefined) {
    if (!file) return;
    try {
      const result = checkPack(JSON.parse(await file.text()));
      setProblems(result.problems);
      if (!result.pack) return;
      const next = [...installed.filter((pack) => pack.id !== result.pack!.id), result.pack];
      setInstalled(next);
      await savePacks(next);
    } catch {
      setProblems(['That file could not be read or saved.']);
    }
  }

  return (
    <section>
      <div className="fields">
        <label>
          Search
          <input value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label>
          Source
          <select value={source} onChange={(event) => setSource(event.target.value)}>
            <option value="all">All sources</option>
            {packs.map((pack) => (
              <option key={pack.id} value={pack.id}>
                {pack.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Add a pack
          <input
            type="file"
            accept=".json"
            onChange={(event) => importPack(event.target.files?.[0])}
          />
        </label>
      </div>

      {problems.map((problem) => (
        <p key={problem} role="alert">
          {problem}
        </p>
      ))}

      <p>{results.length} spells</p>
      {results.slice(0, 50).map(({ key, source, spell }) => (
        <details key={key} className="card">
          <summary>
            {spell.name} ({source})
          </summary>
          <p>
            {spell.level === 0 ? 'Cantrip' : `Level ${spell.level}`}, {spell.school}
          </p>
          <p>{spell.text}</p>
        </details>
      ))}
    </section>
  );
}
