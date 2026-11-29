import {expect} from 'chai';
import {replayTrackForSource} from '../../src/server/replay/replayTrackForSource';
import {Phase} from '../../src/common/Phase';
import {testGame} from '../TestGame';
import {InMemoryDatabase} from '../testing/InMemoryDatabase';
import {restoreTestDatabase, setTestDatabase} from '../testing/setup';

describe('replayTrackForSource', () => {
  afterEach(() => restoreTestDatabase());

  it('rebuilding the start of a finished game never writes it back to the database', () => {
    // Start of a game: generation 1 before the corporations are chosen. Rebuilding it starts the initial research
    // again, which saves
    const [game] = testGame(2, {skipInitialCardSelection: false});
    const start = JSON.parse(JSON.stringify(game.serialize()));
    const db = new InMemoryDatabase();
    setTestDatabase(db);
    game.phase = Phase.END;
    const end = JSON.parse(JSON.stringify(game.serialize()));
    // Saved before the replay track existed: the start has to be rebuilt
    delete end.replayTrack;
    replayTrackForSource(start, end);
    expect(db.games.size).eq(0);
  });
});
