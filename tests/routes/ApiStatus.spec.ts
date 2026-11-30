import {expect} from 'chai';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {ApiStatus} from '../../src/server/routes/ApiStatus';
import {MockResponse} from './HttpMocks';
import {RouteTestScaffolding} from './RouteTestScaffolding';
import {GAME_IDLE_LIMIT_MILLISECONDS, clearActiveParticipants, hasGamePageOpen, isActiveParticipant} from '../../src/server/server/activeParticipants';
import {clearServerUpdateFlag, serverStartedAt} from '../../src/server/server/serverUpdate';
import {ServerStatusModel} from '../../src/common/models/ServerStatusModel';
import {Game} from '../../src/server/Game';
import {TestPlayer} from '../TestPlayer';
import {Phase} from '../../src/common/Phase';
import {clearParticipantLanguages, participantLanguage} from '../../src/server/server/participantLanguages';

describe('ApiStatus', () => {
  let scaffolding: RouteTestScaffolding;
  let res: MockResponse;
  let flagFile: string;

  before(() => {
    flagFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'server-update-')), 'flag');
    process.env.SERVER_UPDATE_FLAG_FILE = flagFile;
    process.env.PARTICIPANT_LANGUAGES_FILE = path.join(path.dirname(flagFile), 'languages.json');
  });

  after(() => {
    delete process.env.SERVER_UPDATE_FLAG_FILE;
    delete process.env.PARTICIPANT_LANGUAGES_FILE;
    clearParticipantLanguages();
  });

  beforeEach(() => {
    scaffolding = new RouteTestScaffolding();
    res = new MockResponse();
    clearActiveParticipants();
    clearServerUpdateFlag();
  });

  async function status(url: string): Promise<ServerStatusModel> {
    scaffolding.url = url;
    res = new MockResponse();
    await ApiStatus.INSTANCE.get(scaffolding.req, res, scaffolding.ctx);
    return JSON.parse(res.content);
  }

  it('reports a running server', async () => {
    expect(await status('/api/status')).deep.eq({updating: false, startedAt: serverStartedAt, activeParticipants: 0});
  });

  it('reports an announced update until the flag is removed', async () => {
    fs.writeFileSync(flagFile, '');
    expect((await status('/api/status')).updating).is.true;
    clearServerUpdateFlag();
    expect((await status('/api/status')).updating).is.false;
  });

  it('lists the commits of an announced update and keeps them after the restart', async () => {
    fs.writeFileSync(flagFile, 'abc1234\tNewest change\n\nbad line\ndef5678\tOlder change\n');
    const commits = [{hash: 'abc1234', subject: 'Newest change'}, {hash: 'def5678', subject: 'Older change'}];
    expect((await status('/api/status')).updateCommits).deep.eq(commits);
    // The new server reads the flag at startup
    clearServerUpdateFlag();
    const after = await status('/api/status');
    expect(after.updating).is.false;
    expect(after.updateCommits).deep.eq(commits);
  });

  it('sends no list for an empty flag (admin restart)', async () => {
    fs.writeFileSync(flagFile, '');
    expect((await status('/api/status')).updateCommits).is.undefined;
  });

  it('counts players of running games, not spectators or other pages', async () => {
    const player = TestPlayer.BLUE.newPlayer();
    const other = TestPlayer.RED.newPlayer();
    await scaffolding.ctx.gameLoader.add(Game.newInstance('game-id', [player, other], player, 'spectatorid'));
    await status('/api/status?id=' + player.id);
    await status('/api/status?id=' + player.id);
    await status('/api/status?id=' + other.id);
    await status('/api/status?id=sxyz789');
    await status('/api/status?id=pnot-in-a-game');
    await status('/api/status?id=not-a-participant');
    expect((await status('/api/status')).activeParticipants).eq(2);
  });

  it('does not count players of a finished game', async () => {
    const player = TestPlayer.BLUE.newPlayer();
    const game = Game.newInstance('game-id', [player], player, 'spectatorid');
    game.phase = Phase.END;
    await scaffolding.ctx.gameLoader.add(game);
    await status('/api/status?id=' + player.id);
    expect((await status('/api/status')).activeParticipants).eq(0);
  });

  it('does not count players whose game rested for over an hour (forgotten tab)', async () => {
    const player = TestPlayer.BLUE.newPlayer();
    const game = Game.newInstance('game-id', [player], player, 'spectatorid');
    game.lastActivityTime = new Date(Date.now() - GAME_IDLE_LIMIT_MILLISECONDS - 1000);
    await scaffolding.ctx.gameLoader.add(game);
    await status('/api/status?id=' + player.id);
    expect((await status('/api/status')).activeParticipants).eq(0);
    expect(isActiveParticipant(player.id)).is.false;
    // The lobby still sees the open page
    expect(hasGamePageOpen(player.id)).is.true;
    // A move makes the player count again
    game.lastActivityTime = new Date();
    await status('/api/status?id=' + player.id);
    expect((await status('/api/status')).activeParticipants).eq(1);
  });

  it('remembers the language of players of running games, also after a restart', async () => {
    const player = TestPlayer.BLUE.newPlayer();
    await scaffolding.ctx.gameLoader.add(Game.newInstance('game-id', [player], player, 'spectatorid'));
    await status('/api/status?id=' + player.id + '&lang=nonsense');
    expect(participantLanguage(player.id)).is.undefined;
    await status('/api/status?id=' + player.id + '&lang=ua');
    clearParticipantLanguages();
    expect(participantLanguage(player.id)).eq('ua');
  });
});
