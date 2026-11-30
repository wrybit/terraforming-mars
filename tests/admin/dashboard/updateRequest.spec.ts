import {expect} from 'chai';
import * as os from 'os';
import * as path from 'path';
import {mkdtempSync, rmSync, writeFileSync} from 'fs';
import {approvalProblem, pendingUpdateRequest, requestUpdate} from '../../../src/server/admin/dashboard/updateRequest';
import {DEPLOY_STATE_FILE} from '../../../src/common/admin/ServerDashboard';

describe('updateRequest', () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(path.join(os.tmpdir(), 'update-request-'));
  });

  afterEach(() => {
    rmSync(folder, {recursive: true, force: true});
  });

  it('keeps a request until the script takes it, but not forever', () => {
    expect(pendingUpdateRequest(folder, 0)).is.undefined;
    requestUpdate(folder, 1000);
    expect(pendingUpdateRequest(folder, 2000)).deep.eq({requestedAtMs: 1000});
    // Nobody picked it up within ten minutes: no script is watching
    expect(pendingUpdateRequest(folder, 1000 + 11 * 60 * 1000)).is.undefined;
  });

  it('approves only the commit the update script refused last', () => {
    expect(approvalProblem(folder, 'abcdef123', 1000)).contains('nothing to approve');
    writeFileSync(path.join(folder, DEPLOY_STATE_FILE), JSON.stringify({measuredAtMs: 1000, outcome: 'refused', blockedCommit: 'abcdef123', blockedRepository: 'game'}));
    expect(approvalProblem(folder, 'abcdef123', 2000)).is.undefined;
    expect(approvalProblem(folder, '123456789', 2000)).contains('refused abcdef123');
    expect(approvalProblem(folder, 'x; rm -rf /', 2000)).contains('not a commit hash');
    requestUpdate(folder, 2000, 'abcdef123');
    expect(pendingUpdateRequest(folder, 3000)).deep.eq({requestedAtMs: 2000, approveCommit: 'abcdef123'});
  });
});
