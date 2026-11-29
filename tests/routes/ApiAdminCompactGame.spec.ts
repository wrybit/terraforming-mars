import {expect} from 'chai';
import {ApiAdminCompactGame} from '../../src/server/routes/ApiAdminCompactGame';
import {IGameStorage} from '../../src/server/database/GameStorage';
import {GameId} from '../../src/common/Types';
import {AdminGameStorage} from '../../src/common/admin/AdminGameStorage';
import {MockResponse} from './HttpMocks';
import {RouteTestScaffolding} from './RouteTestScaffolding';
import {statusCode} from '@/common/http/statusCode';

class FakeStorage implements IGameStorage {
  public compacted: Array<GameId> = [];
  public storageSizes(): Promise<ReadonlyMap<GameId, AdminGameStorage>> {
    return Promise.resolve(new Map());
  }
  public compactGame(gameId: GameId): Promise<AdminGameStorage | undefined> {
    this.compacted.push(gameId);
    return Promise.resolve(gameId === 'gknown' ? {bytes: 10, compact: true} : undefined);
  }
}

describe('ApiAdminCompactGame', () => {
  let scaffolding: RouteTestScaffolding;
  let res: MockResponse;
  let storage: FakeStorage;
  let handler: ApiAdminCompactGame;

  beforeEach(() => {
    storage = new FakeStorage();
    handler = new ApiAdminCompactGame(() => storage);
    scaffolding = new RouteTestScaffolding();
    res = new MockResponse();
    scaffolding.url = '/api/admin/compact-game';
  });

  // The route reads the body via 'data'/'end' events – only send after post() has started
  function post(body: object): Promise<unknown> {
    scaffolding.loginAsAdmin();
    const response = scaffolding.post(handler, res);
    const emit = Promise.resolve().then(() => {
      scaffolding.req.emitString(JSON.stringify(body));
      scaffolding.req.emitter.emit('end');
    });
    return Promise.all([emit, response]);
  }

  it('needs the admin login', async () => {
    await handler.processRequest(scaffolding.req, res, scaffolding.ctx);
    expect(res.statusCode).eq(statusCode.forbidden);
  });

  it('converts one game and answers its new space', async () => {
    await post({id: 'gknown'});
    expect(JSON.parse(res.content)).deep.eq({bytes: 10, compact: true});
    expect(storage.compacted).deep.eq(['gknown']);
  });

  it('names a game without saves', async () => {
    await post({id: 'ggone'});
    expect(res.statusCode).eq(statusCode.notFound);
    expect(res.content).contains('ggone');
  });
});
