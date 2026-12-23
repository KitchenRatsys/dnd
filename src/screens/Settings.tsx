import { useState } from 'react';
import { Header, Seg, Toggle, toast, confirmSheet } from '../components/ui';
import { DiceResult } from '../components/DiceResult';
import { roll, type RollResult } from '../lib/dice';
import { downloadJson, pickJson } from '../lib/files';
import { useSettings, type Theme, type DiceDisplay } from '../store/settings';
import { useCharacters, useEncounters, useTemplates } from '../store/data';
import { BACKUP_FORMAT, daysAgo, isBackup, type Backup } from '../store/backup';
import type { CritMode } from '../lib/dice';

export function SettingsScreen() {
  const s = useSettings();
  const chars = useCharacters((x) => x.items);
  const tpls = useTemplates((x) => x.items);
  const encs = useEncounters((x) => x.items);
  const [demo, setDemo] = useState<{ r: RollResult; n: number } | null>(null);

  const exportAll = async () => {
    const backup: Backup = { format: BACKUP_FORMAT, exportedAt: new Date().toISOString(), characters: chars, templates: tpls, encounters: encs };
    try {
      // A cancelled export must not count as a backup.
      if (!(await downloadJson(`dnd-backup-${new Date().toISOString().slice(0, 10)}.json`, backup))) return;
      s.update({ lastBackupAt: Date.now() });
      toast(`Exported ${chars.length} characters, ${tpls.length} templates, ${encs.length} encounters`);
    } catch {
      toast('Could not export the backup.');
    }
  };

  const importAll = async () => {
    try {
      const data = await pickJson();
      if (data == null) return;
      if (!isBackup(data)) return toast('That file is not a backup from this app.');
      const ok = await confirmSheet(
        `Import ${data.characters.length} characters, ${data.templates.length} templates and ${data.encounters.length} encounters? Items with the same id are replaced.`,
        'Import',
      );
      if (!ok) return;
      await useCharacters.getState().putMany(data.characters as never[]);
      await useTemplates.getState().putMany(data.templates as never[]);
      await useEncounters.getState().putMany(data.encounters as never[]);
      toast('Backup imported');
    } catch {
      toast('Could not read that file.');
    }
  };

  return (
    <>
      <Header title="Settings" />
      <div className="lab">Appearance</div>
      <Seg<Theme> label="Theme" value={s.theme} onChange={(theme) => s.update({ theme })} options={[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]} />

      <div className="lab">Your data</div>
      <div className="card" style={{ fontSize: 14 }}>
        Everything lives only on this device. There is no account or sync, so export a backup now and then. Last backup: <b>{daysAgo(s.lastBackupAt)}</b>.
      </div>
      <button className="r" onClick={exportAll}><span>Export everything (.json)</span><span className="sub">›</span></button>
      <button className="r" onClick={importAll}><span>Import a backup</span><span className="sub">›</span></button>
      <div className="r">
        <span>Remind me to back up <span className="sub">every {s.backupEveryDays} days</span></span>
        <Toggle label="Backup reminder" on={s.backupReminder} onChange={(backupReminder) => s.update({ backupReminder })} />
      </div>
      {s.backupReminder && (
        <Seg<string> label="Reminder interval" value={String(s.backupEveryDays)} onChange={(v) => s.update({ backupEveryDays: Number(v) })} options={[['7', 'Weekly'], ['14', '2 weeks'], ['30', 'Monthly']]} />
      )}

      <div className="lab">Dice</div>
      <div className="sub">Show rolls as</div>
      <Seg<DiceDisplay> label="Dice display" value={s.diceDisplay} onChange={(diceDisplay) => s.update({ diceDisplay })} options={[['result', 'Result only'], ['wheel', 'Number wheel'], ['die', 'Rolling die']]} />
      <div className="sub">Critical hit damage</div>
      <Seg<CritMode> label="Critical hit damage" value={s.critMode} onChange={(critMode) => s.update({ critMode })} options={[['double-dice', 'Double dice'], ['double-total', 'Double total'], ['max-plus-roll', 'Max + roll']]} />
      <div className="r">
        <span>Show dice math</span>
        <Toggle label="Show dice math" on={s.showDiceMath} onChange={(showDiceMath) => s.update({ showDiceMath })} />
      </div>
      <div className="card row sp" style={{ marginTop: 8 }}>
        <button className="btn" onClick={() => setDemo({ r: roll('1d20'), n: (demo?.n ?? 0) + 1 })}>Try a d20</button>
        <div className="grow">{demo && <DiceResult result={demo.r} nonce={demo.n} />}</div>
      </div>
      <p className="sub">Animations are skipped when your device asks for reduced motion.</p>

      <div className="lab">DM tools</div>
      <div className="r">
        <span>Show DM tab <span className="sub">encounters, party, monster HP</span></span>
        <Toggle label="DM tab" on={s.dmTools} onChange={(dmTools) => s.update({ dmTools })} />
      </div>

      <div className="lab">Optional rules</div>
      <div className="r">
        <span>Track encumbrance</span>
        <Toggle label="Encumbrance" on={s.rules.encumbrance} onChange={(v) => s.setRule('encumbrance', v)} />
      </div>
      <div className="r">
        <span>Average HP on level up <span className="sub">pre-selects average; Roll and Set stay available</span></span>
        <Toggle label="Average HP on level up" on={s.rules.averageHpOnLevelUp} onChange={(v) => s.setRule('averageHpOnLevelUp', v)} />
      </div>

      <div className="lab">About</div>
      <p className="sub">
        Includes material from the System Reference Document 5.1 by Wizards of the Coast LLC, licensed under CC BY 4.0. Version {__APP_VERSION__}.
      </p>
    </>
  );
}
