import {GameId} from '../../common/Types';
import {AdminGameStorage} from '../../common/admin/AdminGameStorage';

/**
 * Database that can tell the space of each game and store old games without repetition (admin overview).
 *
 * Old saves hold the whole game log each, so a long game held the same log hundreds of times.
 */
export interface IGameStorage {
  /** Space per game; games without saves are missing. */
  storageSizes(): Promise<ReadonlyMap<GameId, AdminGameStorage>>;
  /** Rewrites the old saves of a game without repetition, each checked against the original; undefined: no such game. */
  compactGame(gameId: GameId): Promise<AdminGameStorage | undefined>;
}

export function isGameStorage(database: unknown): database is IGameStorage {
  const candidate = database as Partial<IGameStorage> | undefined;
  return typeof candidate?.storageSizes === 'function' && typeof candidate?.compactGame === 'function';
}
