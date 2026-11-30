import { KINDS, type Kind, type Pack } from './types';

export interface ValidationReport {
  errors: string[]; // pack-level problems; the pack cannot be installed
  warnings: string[]; // entry-level problems; those entries are skipped
  skipped: number;
}

type Check = (e: Record<string, unknown>) => string | null;

const str = (k: string): Check => (e) => (typeof e[k] === 'string' && (e[k] as string).trim() ? null : `missing ${k} field`);
const num = (k: string): Check => (e) => (typeof e[k] === 'number' && Number.isFinite(e[k]) ? null : `missing ${k} field`);
const arr = (k: string): Check => (e) => (Array.isArray(e[k]) ? null : `missing ${k} list`);
const optArr = (k: string): Check => (e) => (e[k] === undefined || Array.isArray(e[k]) ? null : `${k} must be a list`);

const rules: Record<Kind, Check[]> = {
  spells: [str('name'), num('level'), str('school'), optArr('classes')],
  monsters: [str('name'), num('ac'), num('hp'), num('cr'), (e) => (e.abilities && typeof e.abilities === 'object' ? null : 'missing abilities')],
  items: [str('name'), str('type')],
  classes: [str('name'), num('hitDie'), optArr('features')],
  subclasses: [str('name'), str('class'), optArr('features')],
  races: [str('name')],
  backgrounds: [str('name'), optArr('skills')],
  feats: [str('name'), str('text')],
  rules: [str('name'), str('text')],
  conditions: [str('name'), str('text')],
};
void arr;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/**
 * Validates and normalises a pack. Returns the cleaned pack (bad entries dropped, ids filled in,
 * list defaults applied) and a report. If report.errors is non-empty the pack must not be installed.
 */
export function validatePack(input: unknown): { pack: Pack | null; report: ValidationReport } {
  const report: ValidationReport = { errors: [], warnings: [], skipped: 0 };
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    report.errors.push('The file is not a JSON object.');
    return { pack: null, report };
  }
  const raw = input as Record<string, unknown>;
  if (raw.format !== 'dnd-pack/1') report.errors.push('"format" must be "dnd-pack/1".');
  for (const k of ['id', 'name', 'abbreviation', 'version'] as const) {
    if (typeof raw[k] !== 'string' || !(raw[k] as string).trim()) report.errors.push(`Missing "${k}".`);
  }
  if (typeof raw.abbreviation === 'string' && raw.abbreviation.length > 8) report.errors.push('"abbreviation" should be at most 8 characters.');
  if (typeof raw.id === 'string' && raw.id === 'srd-5.1') report.errors.push('"srd-5.1" is reserved for the built-in SRD.');
  if (report.errors.length) return { pack: null, report };

  const pack: Record<string, unknown> = {
    format: 'dnd-pack/1',
    id: raw.id, name: raw.name, abbreviation: raw.abbreviation, version: raw.version,
    author: raw.author, license: raw.license, url: raw.url, description: raw.description,
  };
  let total = 0;
  for (const kind of KINDS) {
    const list = raw[kind];
    if (list === undefined) continue;
    if (!Array.isArray(list)) {
      report.warnings.push(`"${kind}" should be a list; ignored.`);
      continue;
    }
    const seen = new Set<string>();
    const out: Record<string, unknown>[] = [];
    list.forEach((e, i) => {
      if (!e || typeof e !== 'object') {
        report.warnings.push(`${kind}[${i}] is not an object`);
        report.skipped++;
        return;
      }
      const entry = { ...(e as Record<string, unknown>) };
      const label = typeof entry.name === 'string' ? `"${entry.name}"` : `${kind}[${i}]`;
      const problems = rules[kind].map((c) => c(entry)).filter(Boolean);
      if (problems.length) {
        report.warnings.push(`${label} (${kind}): ${problems.join(', ')}; skipped`);
        report.skipped++;
        return;
      }
      if (typeof entry.id !== 'string' || !entry.id) entry.id = slug(entry.name as string);
      if (seen.has(entry.id as string)) entry.id = `${entry.id}-${i}`;
      seen.add(entry.id as string);
      applyDefaults(kind, entry);
      out.push(entry);
    });
    pack[kind] = out;
    total += out.length;
  }
  if (total === 0) report.warnings.push('The pack has no entries.');
  return { pack: pack as unknown as Pack, report };
}

function applyDefaults(kind: Kind, e: Record<string, unknown>) {
  const d = (k: string, v: unknown) => { if (e[k] === undefined) e[k] = v; };
  switch (kind) {
    case 'spells':
      d('classes', []); d('components', []); d('concentration', false); d('ritual', false);
      d('castingTime', '1 action'); d('range', ''); d('duration', 'Instantaneous'); d('text', '');
      break;
    case 'monsters':
      d('size', 'Medium'); d('type', 'monstrosity'); d('speed', '30 ft.'); d('xp', 0);
      break;
    case 'classes':
      d('features', []); d('savingThrows', []); d('skillChoices', { count: 0, from: [] }); d('proficiencies', []);
      d('subclassLevel', 3); d('subclassTitle', 'Subclass'); d('asiLevels', [4, 8, 12, 16, 19]);
      break;
    case 'subclasses':
      d('features', []);
      break;
    case 'races':
      d('speed', 30); d('size', 'Medium'); d('abilityBonuses', {}); d('traits', []);
      break;
    case 'backgrounds':
      d('skills', []); d('feature', { name: '', text: '' });
      break;
  }
}

export function entryCount(p: Pack): number {
  return KINDS.reduce((a, k) => a + (p[k]?.length ?? 0), 0);
}
