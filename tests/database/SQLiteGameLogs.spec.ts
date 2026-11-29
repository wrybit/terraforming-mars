import {expect} from 'chai';
import BetterSqlite3 = require('better-sqlite3');
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {IN_MEMORY_SQLITE_PATH, SQLite} from '../../src/server/database/SQLite';
import {GameId} from '../../src/common/Types';
import {testGame} from '../TestGame';
import {IGame} from '../../src/server/IGame';

class TestSQLite extends SQLite {
  constructor(filename: string = IN_MEMORY_SQLITE_PATH) {
    super(filename, true);
  }
  public get database(): BetterSqlite3.Database {
    return this.db;
  }
}

function rows(db: TestSQLite, gameId: GameId) {
  return db.database.prepare<[GameId], {save_id: number, game: string, log_length: number | null}>(
    'SELECT save_id, game, log_length FROM games WHERE game_id = ? ORDER BY save_id').all(gameId);
}

/** Saves of the old format: every row the whole game with its log, no log_length, no game_logs entry. */
function insertOldSaves(db: TestSQLite, game: IGame, moves: number): Array<unknown> {
  const states: Array<unknown> = [];
  for (let saveId = 0; saveId < moves; saveId++) {
    game.log('Move ${0}', (builder) => builder.number(saveId));
    const serialized = JSON.parse(JSON.stringify(game.serialize()));
    states.push(serialized);
    db.database.prepare('INSERT INTO games (game_id, save_id, game, players) VALUES (?, ?, ?, ?)').run(game.id, saveId, JSON.stringify(serialized), game.players.length);
  }
  return states;
}

describe('SQLiteGameLogs', () => {
  let db: TestSQLite;

  beforeEach(async () => {
    db = new TestSQLite();
    await db.initialize();
  });

  it('stores the log once and still gives every save its own log', async () => {
    const [game] = testGame(2);
    const logs: Array<number> = [];
    for (let move = 0; move < 4; move++) {
      game.log('Move ${0}', (builder) => builder.number(move));
      logs.push(game.gameLog.length);
      await db.saveGame(game);
    }
    const stored = rows(db, game.id);
    expect(stored.map((row) => row.log_length)).deep.eq(logs);
    expect(stored.every((row) => JSON.parse(row.game).gameLog === undefined)).is.true;
    for (let saveId = 0; saveId < 4; saveId++) {
      expect((await db.getGameVersion(game.id, saveId)).gameLog.length).eq(logs[saveId]);
    }
    expect((await db.getGame(game.id)).gameLog).deep.eq(JSON.parse(JSON.stringify(game.gameLog)));

    // Undo: the newest saves go, the game goes on from an older one
    await db.deleteGameNbrSaves(game.id, 2);
    const restored = await db.getGame(game.id);
    expect(restored.gameLog.length).eq(logs[1]);
  });

  it('converts old saves, each exactly as before, and reports the smaller space', async () => {
    const [game] = testGame(2);
    const states = insertOldSaves(db, game, 6);
    const before = (await db.storageSizes()).get(game.id)!;
    expect(before.compact).is.false;

    const after = await db.compactGame(game.id);
    expect(after?.compact).is.true;
    expect(after!.bytes).lessThan(before.bytes);
    expect(rows(db, game.id).every((row) => row.log_length !== null)).is.true;
    for (let saveId = 0; saveId < states.length; saveId++) {
      expect(await db.getGameVersion(game.id, saveId)).deep.eq(states[saveId]);
    }
    // Saved again after converting: still one log, still complete
    game.log('After');
    game.lastSaveId = states.length;
    await db.saveGame(game);
    expect((await db.getGame(game.id)).gameLog.at(-1)?.message).eq('After');
    expect((await db.getGameVersion(game.id, 2))).deep.eq(states[2]);
  });

  it('mends a game log an old save written again had shortened', async () => {
    const [game] = testGame(2);
    const states = insertOldSaves(db, game, 5);
    // As left behind by a rebuilt start written back: save 0 converted, the game's log only its start
    const start = states[0] as {gameLog: Array<unknown>};
    db.database.prepare('INSERT INTO game_logs (game_id, log) VALUES (?, ?)').run(game.id, JSON.stringify(start.gameLog));
    db.database.prepare('UPDATE games SET log_length = ? WHERE game_id = ? AND save_id = 0').run(start.gameLog.length, game.id);

    expect((await db.compactGame(game.id))?.compact).is.true;
    for (let saveId = 0; saveId < states.length; saveId++) {
      expect(await db.getGameVersion(game.id, saveId)).deep.eq(states[saveId]);
    }
  });

  it('keeps a save in the old format when its log is not the start of the game log', async () => {
    const [game] = testGame(2);
    insertOldSaves(db, game, 3);
    const odd = JSON.parse(rows(db, game.id)[1].game);
    odd.gameLog[0].message = 'Other';
    db.database.prepare('UPDATE games SET game = ? WHERE game_id = ? AND save_id = 1').run(JSON.stringify(odd), game.id);

    const result = await db.compactGame(game.id);
    expect(result?.compact).is.false;
    expect(rows(db, game.id).map((row) => row.log_length === null)).deep.eq([false, true, false]);
    expect((await db.getGameVersion(game.id, 1)).gameLog[0].message).eq('Other');
  });

  it('an older save written again never replaces the log of the game', async () => {
    const [game] = testGame(2);
    for (let move = 0; move < 3; move++) {
      game.log('Move ${0}', (builder) => builder.number(move));
      await db.saveGame(game);
    }
    const length = game.gameLog.length;
    // Save 0 again with its own (shorter) log, as a rebuilt old state would
    const start = await db.getGameVersion(game.id, 0);
    const [old] = testGame(2);
    old.gameLog = start.gameLog;
    old.lastSaveId = 0;
    Object.assign(old, {id: game.id});
    await db.saveGame(old);
    expect((await db.getGame(game.id)).gameLog.length).eq(length);
    expect((await db.getGameVersion(game.id, 0)).gameLog).deep.eq(start.gameLog);

    // An older save with a log that is not the start of the game's log keeps its own
    old.gameLog = [{...start.gameLog[0], message: 'Other'}];
    old.lastSaveId = 0;
    await db.saveGame(old);
    expect(rows(db, game.id)[0].log_length).is.null;
    expect((await db.getGameVersion(game.id, 0)).gameLog[0].message).eq('Other');
    expect((await db.getGame(game.id)).gameLog.length).eq(length);
  });

  it('never shortens the stored log when a game is saved with a dropped log', async () => {
    const [game] = testGame(2);
    await db.saveGame(game);
    const length = game.gameLog.length;
    game.gameLog = [];
    await db.saveGame(game);
    expect((await db.getGame(game.id)).gameLog.length).eq(length);
  });

  it('gives the space of converted games back to the disk at the next start', async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sqlite-game-logs-'));
    const file = path.join(folder, 'game.db');
    try {
      const first = new TestSQLite(file);
      await first.initialize();
      const [game] = testGame(2);
      for (let move = 0; move < 40; move++) {
        game.log('A long move text that repeats in every old save ${0}', (builder) => builder.number(move));
      }
      insertOldSaves(first, game, 40);
      await first.compactGame(game.id);
      const tasks = () => first.database.prepare('SELECT name FROM game_storage_tasks').all();
      expect(tasks()).deep.eq([{name: 'vacuum'}]);
      const before = fs.statSync(file).size;
      first.database.close();

      const next = new TestSQLite(file);
      await next.initialize();
      expect(next.database.prepare('SELECT name FROM game_storage_tasks').all()).deep.eq([]);
      expect(fs.statSync(file).size).lessThan(before);
      expect((await next.getGameVersion(game.id, 39)).gameLog.length).eq(game.gameLog.length);
      next.database.close();
    } finally {
      fs.rmSync(folder, {recursive: true, force: true});
    }
  });

  it('forgets the log of a deleted game', async () => {
    const [game] = testGame(2);
    await db.saveGame(game);
    await db.deleteGame(game.id);
    expect(db.database.prepare('SELECT COUNT(*) AS n FROM game_logs').get()).deep.eq({n: 0});
    expect(await db.compactGame(game.id)).is.undefined;
  });
});
