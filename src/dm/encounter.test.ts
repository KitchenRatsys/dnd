import { expect, it } from 'vitest';
import { newEncounter, runNextRound, startRun, totalXp, parseEncounterFile, ENCOUNTER_FORMAT } from './encounter';
import type { EncounterRun } from '../types';

it('totals XP and builds run trackers', () => {
  const e = newEncounter('Ambush');
  e.monsters = [
    { key: 'a', name: 'Goblin', qty: 4, xp: 50, hp: 7, ac: 15 },
    { key: 'b', name: 'Owlbear', qty: 1, xp: 700, hp: 59, ac: 13 },
  ];
  expect(totalXp(e)).toBe(900);
  const run = startRun(e);
  expect(run.combatants.map((c) => c.name)).toEqual(['Goblin 1', 'Goblin 2', 'Goblin 3', 'Goblin 4', 'Owlbear']);
});

it('run rounds expire effects', () => {
  let run: EncounterRun = { round: 1, combatants: [], effects: [{ id: 'x', name: 'Web', rounds: 1, concentration: true }] };
  run = runNextRound(run);
  expect(run.effects[0].expiredAt).toBe(2);
  run = runNextRound(runNextRound(runNextRound(run)));
  expect(run.effects).toHaveLength(0);
});

it('parses exported encounters', () => {
  const e = newEncounter('X');
  expect(parseEncounterFile({ format: ENCOUNTER_FORMAT, encounter: e })?.name).toBe('X');
  expect(parseEncounterFile({ foo: 1 })).toBeNull();
});
