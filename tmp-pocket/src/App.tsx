import { useEffect, useState } from 'react';
import { newCharacter, type Character } from './character';
import { exportCharacter, parseCharacter } from './files';
import { Lookup } from './Lookup';
import { Play } from './Play';
import { Sheet } from './Sheet';
import { loadCharacters, saveCharacters } from './storage';

export default function App() {
  const [characters, setCharacters] = useState<Character[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [tab, setTab] = useState<'characters' | 'lookup'>('characters');
  const [playing, setPlaying] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadCharacters().then(setCharacters);
  }, []);

  if (characters === null) return <main>Loading…</main>;

  const all = characters;
  const open = all.find((character) => character.id === openId);

  function update(next: Character[]) {
    setCharacters(next);
    saveCharacters(next).catch(() => setMessage('Could not save on this device.'));
  }

  function add(character: Character) {
    update([...all, character]);
    setOpenId(character.id);
  }

  function change(next: Character) {
    update(all.map((c) => (c.id === next.id ? next : c)));
  }

  function remove(character: Character) {
    if (!confirm(`Delete ${character.name}? This cannot be undone.`)) return;
    update(all.filter((c) => c.id !== character.id));
  }

  async function importFile(file: File | undefined) {
    if (!file) return;
    try {
      add(parseCharacter(await file.text()));
      setMessage('');
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  return (
    <main>
      <h1>Pocket Sheet</h1>
      <nav className="row">
        <button onClick={() => setTab('characters')}>Characters</button>
        <button onClick={() => setTab('lookup')}>Lookup</button>
      </nav>
      {message && <p role="alert">{message}</p>}

      {tab === 'lookup' ? (
        <Lookup />
      ) : open ? (
        <>
          <div className="row">
            <button onClick={() => setOpenId(null)}>Back</button>
            <button onClick={() => setPlaying(!playing)}>{playing ? 'Sheet' : 'Play'}</button>
            <button onClick={() => exportCharacter(open)}>Export</button>
          </div>
          {playing ? (
            <Play character={open} onChange={change} />
          ) : (
            <Sheet character={open} onChange={change} />
          )}
        </>
      ) : (
        <>
          <div className="row">
            <button onClick={() => add(newCharacter())}>New character</button>
            <label>
              Import
              <input
                type="file"
                accept=".json"
                onChange={(event) => importFile(event.target.files?.[0])}
              />
            </label>
          </div>
          {all.map((character) => (
            <div key={character.id} className="card row">
              <button onClick={() => setOpenId(character.id)}>{character.name}</button>
              <span>
                {character.className} {character.level}
              </span>
              <button onClick={() => remove(character)}>Delete</button>
            </div>
          ))}
        </>
      )}
    </main>
  );
}
