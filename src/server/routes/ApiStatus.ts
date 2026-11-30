import * as responses from '../server/responses';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Request} from '../Request';
import {Response} from '../Response';
import {ServerStatusModel} from '../../common/models/ServerStatusModel';
import {isServerUpdating, serverStartedAt, serverUpdateCommits} from '../server/serverUpdate';
import {GAME_IDLE_LIMIT_MILLISECONDS, activeParticipantCount, noteActiveParticipant} from '../server/activeParticipants';
import {presenceRecord} from '../admin/dashboard/presenceRecord';
import {isLanguage, noteParticipantLanguage} from '../server/participantLanguages';
import {isPlayerId} from '../../common/Types';
import {Phase} from '../../common/Phase';

/** Polled by every open page (serverStatus.ts) and by update scripts on the server itself. */
export class ApiStatus extends Handler {
  public static readonly INSTANCE = new ApiStatus();
  private constructor() {
    super();
  }

  public override async get(_req: Request, res: Response, ctx: Context): Promise<void> {
    // Only players of a running game count: spectators and finished games do not hold back an update
    const id = ctx.urlParams.stringOrUndefined('id');
    if (id !== undefined && isPlayerId(id)) {
      const game = await ctx.gameLoader.getGame(id);
      if (game !== undefined && game.phase !== Phase.END) {
        const gameActivityMs = game.lastActivityTime.getTime();
        noteActiveParticipant(id, gameActivityMs);
        // Daily presence chart: only players who actually play, not forgotten tabs
        if (Date.now() - gameActivityMs <= GAME_IDLE_LIMIT_MILLISECONDS) {
          presenceRecord.notePlayer(id);
        }
        // Language from the player's settings: flag in the admin overview
        const lang = ctx.urlParams.stringOrUndefined('lang');
        if (isLanguage(lang)) {
          noteParticipantLanguage(id, lang);
        }
      }
    }
    const status: ServerStatusModel = {
      updating: isServerUpdating(),
      startedAt: serverStartedAt,
      activeParticipants: activeParticipantCount(),
    };
    const commits = serverUpdateCommits();
    if (commits.length > 0) {
      status.updateCommits = commits;
    }
    responses.writeJson(res, ctx, status);
  }
}
