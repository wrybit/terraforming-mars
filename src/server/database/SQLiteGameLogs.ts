import {isDeepStrictEqual} from 'util';
import BetterSqlite3 = require('better-sqlite3');
import {GameId} from '../../common/Types';
import {SerializedGame} from '../SerializedGame';
import {AdminGameStorage} from '../../common/admin/AdminGameStorage';

/** A row of `games`: the state as JSON and, for saves stored without repetition, the length of their log. */
export type StoredSave = {game: string, log_length: number | null};

/** How long the space per game is reused: summing it reads the size of every save (about 2 s for 4 GB). */
const SIZES_TTL_MS = 60 * 1000;

const yieldToServer = () => new Promise<void>((resolve) => setImmediate(resolve));

/**
 * Game logs of the SQLite database, stored once per game (table `game_logs`) instead of in every save.
 *
 * A save written this way keeps its state without the log in `games.game` and the length of its log in
 * `games.log_length`; its log is the start of the game's log (after an undo the log goes on from there, as in
 * PostgreSQL). Old saves (`log_length` NULL) still carry their whole log and are read as before.
 */
export class SQLiteGameLogs {
  private sizes: {atMs: number, byGame: Map<GameId, AdminGameStorage>} | undefined;

  public constructor(private readonly db: () => BetterSqlite3.Database) {}

  public initialize(): void {
    this.db().exec('CREATE TABLE IF NOT EXISTS game_logs(game_id varchar NOT NULL, log text NOT NULL, PRIMARY KEY (game_id))');
    // Work left for the next start; 'vacuum': converted games freed space inside the file
    this.db().exec('CREATE TABLE IF NOT EXISTS game_storage_tasks(name varchar NOT NULL, PRIMARY KEY (name))');
    const columns = this.db().prepare<[], {name: string}>('PRAGMA table_info(games)').all();
    if (!columns.some((column) => column.name === 'log_length')) {
      this.db().exec('ALTER TABLE games ADD COLUMN log_length integer');
    }
    this.maybeReclaimSpace();
  }

  /**
   * Gives the space of converted games back to the disk (VACUUM). SQLite only reuses freed pages inside the file;
   * shrinking it rewrites the whole database and blocks the server meanwhile (about a minute for 4 GB), so it
   * happens once at the start after a conversion, before anybody plays (servers update while nobody plays).
   */
  private maybeReclaimSpace(): void {
    if (this.db().prepare('SELECT 1 FROM game_storage_tasks WHERE name = ?').get('vacuum') === undefined) {
      return;
    }
    const bytes = () => {
      const pages = this.db().prepare<[], {page_count: number}>('PRAGMA page_count').get()?.page_count ?? 0;
      const pageSize = this.db().prepare<[], {page_size: number}>('PRAGMA page_size').get()?.page_size ?? 0;
      return pages * pageSize;
    };
    const before = bytes();
    const startMs = Date.now();
    try {
      this.db().exec('VACUUM');
      // In WAL mode the rewritten pages pass through the log file first; give its space back too
      this.db().pragma('wal_checkpoint(TRUNCATE)');
      this.db().prepare('DELETE FROM game_storage_tasks WHERE name = ?').run('vacuum');
      console.log(`SQLite: space of converted games given back, ${Math.round(before / 1e6)} MB -> ${Math.round(bytes() / 1e6)} MB in ${Math.round((Date.now() - startMs) / 1000)} s`);
    } catch (error) {
      // E.g. a full disk: the database stays as it was and the next start tries again
      console.error('SQLite: giving back the space of converted games failed, tried again at the next start:', error);
    }
  }

  /** The complete game of a stored save. */
  public compose(gameId: GameId, save: StoredSave): SerializedGame {
    const game = JSON.parse(save.game);
    if (save.log_length === null) {
      return game;
    }
    const log = this.storedLog(gameId);
    if (log === undefined || log.length < save.log_length) {
      throw new Error(`Game ${gameId}: the stored log is shorter than a save needs (${log?.length ?? 0} < ${save.log_length}).`);
    }
    log.length = save.log_length;
    game.gameLog = log;
    return game;
  }

  /**
   * Splits a save into the state stored in the row and the log stored once; writes the log.
   *
   * Only the newest save of a game (or one after an undo removed the newer ones) sets the game's log. An older save
   * written again keeps the log as it is: it only refers to it when its own log is the start of it, otherwise the
   * row keeps its whole game as before (`logLength` null).
   */
  public store(gameId: GameId, saveId: number, serialized: SerializedGame): {stateJSON: string, logLength: number | null} {
    this.sizes?.byGame.delete(gameId);
    const {gameLog, ...state} = serialized;
    const storedLength = this.storedLogLength(gameId);
    // A resident game whose log an idle sweep dropped (Cache.sweep) must never shorten the stored log
    if (gameLog.length === 0 && storedLength !== undefined) {
      console.error(`SQLite: game ${gameId} saved with an empty log, the stored log is kept`);
      return {stateJSON: JSON.stringify(state), logLength: this.storedLog(gameId)?.length ?? 0};
    }
    const newest = this.db().prepare<[GameId], {save_id: number | null}>('SELECT MAX(save_id) AS save_id FROM games WHERE game_id = ?').get(gameId)?.save_id ?? null;
    if (storedLength === undefined || newest === null || saveId >= newest) {
      this.db().prepare('INSERT INTO game_logs (game_id, log) VALUES (?, ?) ON CONFLICT (game_id) DO UPDATE SET log = excluded.log')
        .run(gameId, JSON.stringify(gameLog));
      return {stateJSON: JSON.stringify(state), logLength: gameLog.length};
    }
    const stored = (this.storedLog(gameId) ?? []).map((entry) => JSON.stringify(entry));
    if (gameLog.length <= stored.length && gameLog.every((entry, index) => JSON.stringify(entry) === stored[index])) {
      return {stateJSON: JSON.stringify(state), logLength: gameLog.length};
    }
    return {stateJSON: JSON.stringify(serialized), logLength: null};
  }

  public delete(gameId: GameId): void {
    this.db().prepare('DELETE FROM game_logs WHERE game_id = ?').run(gameId);
    this.sizes?.byGame.delete(gameId);
  }

  public storageSizes(): ReadonlyMap<GameId, AdminGameStorage> {
    if (this.sizes !== undefined && Date.now() - this.sizes.atMs < SIZES_TTL_MS) {
      const missing = this.db().prepare<[], {game_id: GameId}>('SELECT DISTINCT game_id FROM games').all()
        .filter((row) => !this.sizes?.byGame.has(row.game_id));
      for (const {game_id: gameId} of missing) {
        const size = this.sizeOf(gameId);
        if (size !== undefined) {
          this.sizes.byGame.set(gameId, size);
        }
      }
      return this.sizes.byGame;
    }
    const rows = this.db().prepare<[], {game_id: GameId, bytes: number, legacy: number}>(
      'SELECT game_id, SUM(octet_length(game)) AS bytes, SUM(log_length IS NULL) AS legacy FROM games GROUP BY game_id').all();
    const logs = new Map(this.db().prepare<[], {game_id: GameId, bytes: number}>('SELECT game_id, octet_length(log) AS bytes FROM game_logs').all()
      .map((row) => [row.game_id, row.bytes]));
    const byGame = new Map<GameId, AdminGameStorage>();
    for (const row of rows) {
      byGame.set(row.game_id, {bytes: row.bytes + (logs.get(row.game_id) ?? 0), compact: row.legacy === 0});
    }
    this.sizes = {atMs: Date.now(), byGame};
    return byGame;
  }

  /**
   * Rewrites the old saves of a game without their log, one save per transaction with a pause in between, so the
   * running server stays responsive. Each save is read back and must give exactly the game it held before;
   * otherwise its transaction is rolled back and the game keeps it in the old format.
   */
  public async compactGame(gameId: GameId): Promise<AdminGameStorage | undefined> {
    const saveIds = this.db().prepare<[GameId], {save_id: number}>('SELECT save_id FROM games WHERE game_id = ? AND log_length IS NULL ORDER BY save_id')
      .all(gameId).map((row) => row.save_id);
    // The newest save carries the log every older save starts with. When it is still an old one, its log becomes the
    // game's log, as long as the stored log is its start (so saves already converted keep theirs); this also mends a
    // log an older save written again shortened before that could not happen any more (SQLiteGameLogs.store).
    const newest = this.db().prepare<[GameId], StoredSave>('SELECT game, log_length FROM games WHERE game_id = ? ORDER BY save_id DESC LIMIT 1').get(gameId);
    if (saveIds.length > 0 && newest !== undefined && newest.log_length === null) {
      const newestLog: Array<unknown> = JSON.parse(newest.game).gameLog ?? [];
      const stored = this.storedLog(gameId);
      if (stored === undefined || (stored.length <= newestLog.length && stored.every((entry, index) => JSON.stringify(entry) === JSON.stringify(newestLog[index])))) {
        this.db().prepare('INSERT INTO game_logs (game_id, log) VALUES (?, ?) ON CONFLICT (game_id) DO UPDATE SET log = excluded.log')
          .run(gameId, JSON.stringify(newestLog));
      }
    }
    let failures = 0;
    let logEntries: {textLength: number, entries: Array<string>} | undefined;
    for (const saveId of saveIds) {
      await yieldToServer();
      // A running game may have saved in between: compare against the log as it is now
      const textLength = this.storedLogLength(gameId) ?? 0;
      if (logEntries?.textLength !== textLength) {
        logEntries = {textLength, entries: (this.storedLog(gameId) ?? []).map((entry) => JSON.stringify(entry))};
      }
      const entries = logEntries.entries;
      try {
        this.db().transaction(() => this.compactSave(gameId, saveId, entries))();
      } catch (error) {
        failures++;
        console.error(`SQLite: save ${saveId} of game ${gameId} stays in the old format:`, error);
      }
    }
    if (failures > 0) {
      console.error(`SQLite: ${failures} of ${saveIds.length} saves of game ${gameId} stay in the old format`);
    }
    if (failures < saveIds.length) {
      this.db().prepare('INSERT INTO game_storage_tasks (name) VALUES (?) ON CONFLICT (name) DO NOTHING').run('vacuum');
    }
    this.sizes?.byGame.delete(gameId);
    return this.sizeOf(gameId);
  }

  private compactSave(gameId: GameId, saveId: number, logEntries: ReadonlyArray<string>): void {
    const row = this.db().prepare<[GameId, number], StoredSave>('SELECT game, log_length FROM games WHERE game_id = ? AND save_id = ?').get(gameId, saveId);
    if (row === undefined || row.log_length !== null) {
      return;
    }
    const original: SerializedGame = JSON.parse(row.game);
    const log = original.gameLog ?? [];
    if (log.length > logEntries.length || log.some((entry, index) => JSON.stringify(entry) !== logEntries[index])) {
      throw new Error('its log is not the start of the stored log');
    }
    const {gameLog: _gameLog, ...state} = original;
    this.db().prepare('UPDATE games SET game = ?, log_length = ? WHERE game_id = ? AND save_id = ?')
      .run(JSON.stringify(state), log.length, gameId, saveId);
    const written = this.db().prepare<[GameId, number], StoredSave>('SELECT game, log_length FROM games WHERE game_id = ? AND save_id = ?').get(gameId, saveId);
    if (written === undefined || !isDeepStrictEqual(this.compose(gameId, written), original)) {
      throw new Error('it does not read back as before');
    }
  }

  private sizeOf(gameId: GameId): AdminGameStorage | undefined {
    const row = this.db().prepare<[GameId], {bytes: number | null, legacy: number | null}>(
      'SELECT SUM(octet_length(game)) AS bytes, SUM(log_length IS NULL) AS legacy FROM games WHERE game_id = ?').get(gameId);
    if (row === undefined || row.bytes === null) {
      return undefined;
    }
    return {bytes: row.bytes + (this.storedLogLength(gameId) ?? 0), compact: row.legacy === 0};
  }

  private storedLogLength(gameId: GameId): number | undefined {
    return this.db().prepare<[GameId], {bytes: number}>('SELECT octet_length(log) AS bytes FROM game_logs WHERE game_id = ?').get(gameId)?.bytes;
  }

  private storedLog(gameId: GameId): SerializedGame['gameLog'] | undefined {
    const row = this.db().prepare<[GameId], {log: string}>('SELECT log FROM game_logs WHERE game_id = ?').get(gameId);
    return row === undefined ? undefined : JSON.parse(row.log);
  }
}
