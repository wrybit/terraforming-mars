import * as fs from 'fs';
import * as path from 'path';
import {DashboardDeployRun, DEPLOY_STATE_FILE, UPDATE_REQUEST_FILE, UpdateRequest} from '../../../common/admin/ServerDashboard';
import {readOperatorFile} from './operatorFile';

// The watcher script of the server operator looks for the file every few seconds and removes it when it starts the update.
// An older request means no script is watching: showing it as waiting would mislead.
const WATCHED_MILLISECONDS = 10 * 60 * 1000;

// Abbreviated or full hash, as the update script reports it
const COMMIT_HASH = /^[0-9a-f]{7,40}$/;

/**
 * Why a commit cannot be approved; undefined if it is the one the update script refused last. Only that commit:
 * the admin approves what the dashboard shows, never an arbitrary hash sent to the API.
 */
export function approvalProblem(dataFolder: string, commit: string, nowMs: number = Date.now()): string | undefined {
  if (!COMMIT_HASH.test(commit)) {
    return `"${commit}" is not a commit hash.`;
  }
  // Same age limit as on the dashboard: an older state means the script stopped reporting
  const run = readOperatorFile<DashboardDeployRun>(dataFolder, DEPLOY_STATE_FILE, 30 * 60 * 1000, nowMs);
  if (run?.outcome !== 'refused' || run.blockedCommit === undefined) {
    return `Commit ${commit} was not refused by the last update check, there is nothing to approve. Reload the dashboard.`;
  }
  if (run.blockedCommit !== commit) {
    return `Commit ${commit} is not the refused one, the last update check refused ${run.blockedCommit}. Reload the dashboard.`;
  }
  return undefined;
}

/** Asks for an update to the newest commit: the game server cannot rebuild itself, the script outside does it. */
export function requestUpdate(dataFolder: string, nowMs: number = Date.now(), approveCommit?: string): UpdateRequest {
  const request: UpdateRequest = approveCommit === undefined ? {requestedAtMs: nowMs} : {requestedAtMs: nowMs, approveCommit};
  fs.mkdirSync(dataFolder, {recursive: true});
  fs.writeFileSync(path.join(dataFolder, UPDATE_REQUEST_FILE), JSON.stringify(request));
  return request;
}

/** The request still waiting for the script; undefined if there is none or nobody picked it up in time. */
export function pendingUpdateRequest(dataFolder: string, nowMs: number = Date.now()): UpdateRequest | undefined {
  try {
    const request: UpdateRequest = JSON.parse(fs.readFileSync(path.join(dataFolder, UPDATE_REQUEST_FILE), 'utf8'));
    if (typeof request.requestedAtMs !== 'number' || nowMs - request.requestedAtMs > WATCHED_MILLISECONDS) {
      return undefined;
    }
    return request;
  } catch {
    return undefined;
  }
}
