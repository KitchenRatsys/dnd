import type { Monster } from '../content/types';
import type { Entry } from '../content/registry';
import type { Encounter, EncounterMonster, EncounterRun } from '../types';
import { uid } from '../lib/id';
import { downloadJson, slug } from '../lib/files';
import type { Effect } from '../play/types';
import { EXPIRED_VISIBLE_ROUNDS } from '../play/engine';

export const ENCOUNTER_FORMAT = 'dnd-app-encounter/1';

export function newEncounter(name = 'New encounter'): Encounter {
  const now = Date.now();
  return { id: uid('enc_'), name, createdAt: now, updatedAt: now, monsters: [], spells: [], loot: [], notes: '' };
}

export function monsterFromEntry(e: Entry<'monsters'>): EncounterMonster {
  const m = e.data as Monster;
  return { key: e.key, name: e.displayName, packId: e.packId, monsterId: m.id, qty: 1, cr: m.cr, xp: m.xp, hp: m.hp, ac: m.ac };
}

export const totalXp = (enc: Pick<Encounter, 'monsters'>) => enc.monsters.reduce((a, m) => a + m.xp * m.qty, 0);
export const monsterCount = (enc: Pick<Encounter, 'monsters'>) => enc.monsters.reduce((a, m) => a + m.qty, 0);

/** Start run mode: one HP tracker per monster, numbered when there are several. */
export function startRun(enc: Encounter): EncounterRun {
  const combatants = enc.monsters.flatMap((m) =>
    Array.from({ length: m.qty }, (_, i) => ({ id: uid('m_'), name: m.qty > 1 ? `${m.name} ${i + 1}` : m.name, monsterKey: m.key, hp: m.hp, max: m.hp, ac: m.ac })),
  );
  return { round: 1, combatants, effects: [] };
}

export function runNextRound(run: EncounterRun): EncounterRun {
  const round = run.round + 1;
  const effects: Effect[] = run.effects
    .map((e) => {
      if (e.expiredAt !== undefined || e.rounds === null) return e;
      const rounds = e.rounds - 1;
      return rounds <= 0 ? { ...e, rounds: 0, expiredAt: round } : { ...e, rounds };
    })
    .filter((e) => e.expiredAt === undefined || round - e.expiredAt < EXPIRED_VISIBLE_ROUNDS + 1);
  return { ...run, round, effects };
}

export function exportEncounter(enc: Encounter) {
  const { run: _run, ...rest } = enc;
  return downloadJson(`${slug(enc.name)}-encounter.json`, { format: ENCOUNTER_FORMAT, encounter: rest });
}

export function parseEncounterFile(json: unknown): Encounter | null {
  const o = json as { format?: string; encounter?: Encounter };
  if (!o || o.format !== ENCOUNTER_FORMAT || !o.encounter) return null;
  const e = o.encounter;
  return { ...newEncounter(e.name), ...e, monsters: e.monsters ?? [], spells: e.spells ?? [], loot: e.loot ?? [], notes: e.notes ?? '' };
}
