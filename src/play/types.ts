export interface Effect {
  id: string;
  name: string;
  /** Rounds remaining; null = no fixed duration. */
  rounds: number | null;
  concentration: boolean;
  /** Round in which it expired; expired effects stay visible for 2 rounds. */
  expiredAt?: number;
  source?: string;
}

export interface LogEntry {
  id: string;
  round: number;
  at: number;
  text: string;
  detail?: string;
}

export interface PlayCore {
  hp: number;
  temp: number;
  slotsUsed: number[]; // index 0 = 1st-level slots used
  pactUsed: number;
  resourcesUsed: Record<string, number>;
  hitDiceUsed: Record<string, number>; // by die size
  conditions: string[];
  inspiration: boolean;
  deathSaves: { success: number; fail: number };
  round: number;
  effects: Effect[];
  log: LogEntry[];
}

/** Live play-mode state, saved with the character. `history` powers Rewind. */
export interface PlayState extends PlayCore {
  history: PlayCore[];
}
