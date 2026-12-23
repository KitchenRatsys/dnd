import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header, Sheet, confirmSheet, toast } from '../../components/ui';
import { useTemplates } from '../../store/data';
import { useContent } from '../../content/registry';
import { useLookup } from '../../rules/content-lookup';
import { blankCharacter } from '../../rules/factory';
import { STARTERS, buildStarter } from '../../rules/starters';
import { cloneCharacter, exportTemplate, saveCharacter } from '../../store/characters';
import { importCharacterFile } from './List';
import type { Template } from '../../types';

export function NewCharacter() {
  const nav = useNavigate();
  const templates = useTemplates((s) => s.items);
  const tplStore = useTemplates();
  const entries = useContent((s) => s.entries);
  const L = useLookup();
  const [manage, setManage] = useState<Template | null>(null);
  const [rename, setRename] = useState('');

  const startWizard = async () => {
    const c = blankCharacter('', true);
    await saveCharacter(c);
    nav(`/characters/${c.id}/wizard`, { replace: true });
  };
  const blank = async () => {
    const c = blankCharacter('Unnamed hero', false);
    await saveCharacter(c);
    nav(`/characters/${c.id}?edit=1`, { replace: true });
  };
  const fromTemplate = async (t: Template) => {
    const c = cloneCharacter(t.character, { draft: false, name: t.character.name });
    await saveCharacter(c);
    nav(`/characters/${c.id}`, { replace: true });
  };
  const fromStarter = async (i: number) => {
    const c = buildStarter(STARTERS[i], L, entries);
    await saveCharacter(c);
    nav(`/characters/${c.id}`, { replace: true });
  };

  return (
    <>
      <Header title="New character" back="/characters" />
      <button className="opt" onClick={startWizard}><b>Guided wizard</b><span className="sub">8 short steps, any level, multiclass. Skip anything and fill it in later.</span></button>
      <button className="opt" onClick={blank}><b>Blank sheet</b><span className="sub">Fill in what you know, in any order</span></button>

      {templates.length > 0 && <div className="lab">Your templates</div>}
      {templates.map((t) => (
        <div className="row" key={t.id} style={{ gap: 6 }}>
          <button className="opt grow" onClick={() => fromTemplate(t)}><b>{t.name}</b><span className="sub">Saved from {t.character.name}</span></button>
          <button className="btn sm ghost" aria-label={`Manage ${t.name}`} onClick={() => { setManage(t); setRename(t.name); }}>•••</button>
        </div>
      ))}

      <div className="lab">Starter templates · level 1</div>
      <div className="g3">
        {STARTERS.map((s, i) => (
          <button key={s.cls} className="tpl" onClick={() => fromStarter(i)} disabled={!L.cls(s.cls)}><b>{s.cls}</b><br /><span className="sub">{s.race}</span></button>
        ))}
      </div>

      <div className="lab">Or</div>
      <button className="opt" onClick={async () => { const c = await importCharacterFile(); if (c) nav(`/characters/${c.id}`, { replace: true }); }}>
        <b>Import from file</b><span className="sub">A character or template .json exported from this app</span>
      </button>

      <Sheet open={!!manage} onClose={() => setManage(null)} title="Template">
        <label className="fld">Name<input className="input" value={rename} onChange={(e) => setRename(e.target.value)} /></label>
        <div className="col">
          <button className="btn pri" onClick={async () => { if (manage) await tplStore.put({ ...manage, name: rename.trim() || manage.name, updatedAt: Date.now() }); setManage(null); toast('Renamed'); }}>Save name</button>
          <button className="btn" onClick={() => manage && exportTemplate(manage).catch(() => toast('Could not export that file.'))}>Export .json</button>
          <button className="btn danger" onClick={async () => { if (manage && (await confirmSheet(`Delete template "${manage.name}"?`, 'Delete'))) { await tplStore.remove(manage.id); setManage(null); } }}>Delete</button>
        </div>
      </Sheet>
    </>
  );
}
