import type { Settings } from './settings';

export const BACKUP_FORMAT = 'dnd-app-backup/1';

export interface Backup {
  format: typeof BACKUP_FORMAT;
  exportedAt: string;
  characters: unknown[];
  templates: unknown[];
  encounters: unknown[];
}

export function isBackup(v: unknown): v is Backup {
  return !!v && typeof v === 'object' && (v as Backup).format === BACKUP_FORMAT;
}

const DAY = 86_400_000;

/** True when the user has data, reminders are on, and the last backup is older than the interval. */
export function backupDue(s: Pick<Settings, 'backupReminder' | 'backupEveryDays' | 'lastBackupAt'>, itemCount: number, now = Date.now()): boolean {
  if (!s.backupReminder || itemCount === 0) return false;
  if (s.lastBackupAt == null) return true;
  return now - s.lastBackupAt > s.backupEveryDays * DAY;
}

export function daysAgo(ts: number | null, now = Date.now()): string {
  if (ts == null) return 'never';
  const d = Math.floor((now - ts) / DAY);
  return d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
}
