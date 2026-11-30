import {paths} from '@/common/app/paths';

// Server actions of the admin pages; errors carry the answer of the server so the page can show the cause
async function post(path: string, body?: object): Promise<void> {
  const response = await fetch(path, body === undefined ? {method: 'POST'} : {method: 'POST', body: JSON.stringify(body)});
  if (!response.ok) {
    throw new Error(await response.text() || `HTTP ${response.status}`);
  }
}

/** Ends the game server process; Docker starts it again, open pages show the update notice meanwhile. */
export function restartServer(): Promise<void> {
  return post(paths.API_ADMIN_RESTART);
}

/** Asks the update script of the server to deploy the newest commit (within a minute). */
export function requestServerUpdate(): Promise<void> {
  return post(paths.API_ADMIN_UPDATE);
}

/** Approves the commit the update script refused for a missing signature and starts the update (within a minute). */
export function approveCommitAndUpdate(commit: string): Promise<void> {
  return post(paths.API_ADMIN_UPDATE, {approveCommit: commit});
}
