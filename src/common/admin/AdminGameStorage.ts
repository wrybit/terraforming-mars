// Contract between admin API (server) and games overview (client) for the space a game takes in the database.

/** Space of one game in the database and whether it is still stored the old way (every save with its whole log). */
export type AdminGameStorage = {
  bytes: number;
  /** true: stored without repetition (log once); false: old format, converting saves space */
  compact: boolean;
};

export type AdminCompactGameRequest = {
  id: string;
};
