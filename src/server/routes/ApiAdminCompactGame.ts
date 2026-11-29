import * as responses from '../server/responses';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Request} from '../Request';
import {Response} from '../Response';
import {RouteError} from './RouteError';
import {readBody} from './readBody';
import {isGameId} from '../../common/Types';
import {AdminCompactGameRequest} from '../../common/admin/AdminGameStorage';
import {Database} from '../database/Database';
import {IGameStorage} from '../database/GameStorage';

/** Stores the old saves of one game without repetition (games overview, "Convert"); answers its new space. */
export class ApiAdminCompactGame extends Handler {
  public static readonly INSTANCE = new ApiAdminCompactGame();
  // One game at a time: converting reads and writes every save of a game
  private busy = false;

  constructor(private readonly storage: () => IGameStorage | undefined = () => Database.gameStorage()) {
    super({validateServerId: true});
  }

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    const {id} = JSON.parse(await readBody(req)) as AdminCompactGameRequest;
    const storage = this.storage();
    if (storage === undefined) {
      throw RouteError.badRequest('This database stores games without repetition already or cannot convert them.');
    }
    if (!isGameId(id)) {
      throw RouteError.notFound(`Game ${id} not found.`);
    }
    if (this.busy) {
      throw RouteError.tooManyRequests('Another game is being converted right now; try again when it is done.');
    }
    this.busy = true;
    try {
      const result = await storage.compactGame(id);
      if (result === undefined) {
        throw RouteError.notFound(`Game ${id} has no saves in the database (deleted?).`);
      }
      responses.writeJson(res, ctx, result);
    } finally {
      this.busy = false;
    }
  }
}
