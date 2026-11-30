import { Link, useNavigate } from 'react-router-dom';
import { Header, toast } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { useCharacters, useTemplates, useEncounters } from '../../store/data';
import { useSettings } from '../../store/settings';
import { backupDue, daysAgo } from '../../store/backup';
import { pickJson } from '../../lib/files';
import { cloneCharacter, parseCharacterFile, saveCharacter } from '../../store/characters';
import { derive, totalLevel } from '../../rules/character';
import { summary } from '../../rules/factory';
import { useLookup } from '../../rules/content-lookup';
import type { Character } from '../../types';

export async function importCharacterFile(): Promise<Character | null> {
  try {
    const json = await pickJson();
    if (json == null) return null;
    const parsed = parseCharacterFile(json);
    if (!parsed) {
      toast('That file is not a character from this app.');
      return null;
    }
    if (parsed.template) {
      await useTemplates.getState().put({ ...parsed.template, updatedAt: Date.now() });
      toast(`Template "${parsed.template.name}" imported`);
      return null;
    }
    const exists = useCharacters.getState().byId(parsed.character!.id);
    const c = exists ? cloneCharacter(parsed.character!) : parsed.character!;
    await saveCharacter(c);
    toast(`Imported ${c.name}`);
    return c;
  } catch {
    toast('Could not read that file.');
    return null;
  }
}

export function CharacterList() {
  const chars = useCharacters((s) => s.items);
  const loaded = useCharacters((s) => s.loaded);
  const tplCount = useTemplates((s) => s.items.length);
  const encCount = useEncounters((s) => s.items.length);
  const settings = useSettings();
  const L = useLookup();
  const nav = useNavigate();
  const sorted = [...chars].sort((a, b) => b.updatedAt - a.updatedAt);
  const due = backupDue(settings, chars.length + tplCount + encCount);

  return (
    <>
      <Header title="Characters" actions={<button className="btn sm" onClick={async () => { const c = await importCharacterFile(); if (c) nav(`/characters/${c.id}`); }}>Import</button>} />
      {due && (
        <div className="card warn row sp">
          <span style={{ fontSize: 14 }}>Your characters live only on this device. Last backup: {daysAgo(settings.lastBackupAt)}.</span>
          <Link className="btn sm" to="/settings">Back up</Link>
        </div>
      )}
      {loaded && sorted.length === 0 && <div className="empty">No characters yet.</div>}
      {sorted.map((c) => {
        let hp = 0, max = 0;
        if (!c.draft) {
          try { max = derive(c, L).maxHp.value; } catch { max = 0; }
          hp = c.play?.hp ?? max;
        }
        const pct = max ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
        return (
          <Link key={c.id} className="ch" to={c.draft ? `/characters/${c.id}/wizard` : `/characters/${c.id}`}>
            <Avatar c={c} />
            <span className="grow">
              <span className="nm">{c.name}</span>{' '}
              {c.play && (c.play as { inspiration?: boolean }).inspiration && <span className="tag gold" title="Inspiration">★</span>}{' '}
              {c.draft && <span className="tag">Draft</span>}
              <br />
              <span className="sub">{summary(c)}{c.draft && totalLevel(c) === 0 ? '' : ''}</span>
              {!c.draft && <span className={`bar ${pct < 35 ? 'low' : ''}`}><i style={{ width: `${pct}%` }} /></span>}
            </span>
            {!c.draft && <span className="sub">{hp}/{max}</span>}
          </Link>
        );
      })}
      <Link className="btn pri wide" to="/characters/new">+ New character</Link>
    </>
  );
}
