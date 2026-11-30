import * as path from 'path';
import * as responses from '../server/responses';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Request} from '../Request';
import {Response} from '../Response';
import {approvalProblem, requestUpdate} from '../admin/dashboard/updateRequest';
import {readBody} from './readBody';

/**
 * Update to the newest commit (admin dashboard). Only leaves a request in the data folder: the update script of the
 * server operator builds the new version and swaps the container, announced to open pages like every update.
 * POST {"approveCommit": "<hash>"} also approves the commit the script refused for a missing signature.
 */
export class ApiAdminUpdate extends Handler {
  public static readonly INSTANCE = new ApiAdminUpdate();
  private constructor() {
    super({validateServerId: true});
  }

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    let body: {approveCommit?: unknown} = {};
    try {
      body = JSON.parse(await readBody(req) || '{}') ?? {};
    } catch {
      body = {};
    }
    const dataFolder = path.resolve('db');
    if (body.approveCommit === undefined) {
      responses.writeJson(res, ctx, requestUpdate(dataFolder));
      return;
    }
    const commit = String(body.approveCommit);
    const problem = approvalProblem(dataFolder, commit);
    if (problem !== undefined) {
      responses.badRequest(req, res, problem);
      return;
    }
    responses.writeJson(res, ctx, requestUpdate(dataFolder, Date.now(), commit));
  }
}
