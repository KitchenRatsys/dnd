/** Shared record shapes. Fleshed out by the character, play and DM milestones. */
export interface Base {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface Character extends Base {
  [key: string]: unknown;
}

export interface Template extends Base {
  [key: string]: unknown;
}

export interface Encounter extends Base {
  [key: string]: unknown;
}
