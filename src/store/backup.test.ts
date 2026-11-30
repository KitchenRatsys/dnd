import { expect, it } from 'vitest';
import { backupDue } from './backup';

const DAY = 86_400_000;
it('backup reminder logic', () => {
  const base = { backupReminder: true, backupEveryDays: 14, lastBackupAt: null };
  expect(backupDue(base, 0)).toBe(false);
  expect(backupDue(base, 2)).toBe(true);
  expect(backupDue({ ...base, lastBackupAt: Date.now() - 3 * DAY }, 2)).toBe(false);
  expect(backupDue({ ...base, lastBackupAt: Date.now() - 20 * DAY }, 2)).toBe(true);
  expect(backupDue({ ...base, backupReminder: false }, 2)).toBe(false);
});
