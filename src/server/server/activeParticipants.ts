import {ParticipantId} from '../../common/Types';

// Who is playing right now: game pages of running games poll the server regularly (GET /api/status).
// The update script of the test server only restarts the server when nobody is playing.
// A page counts as open while it polls; closed tabs drop out after a few minutes.
const PAGE_OPEN_WINDOW_MILLISECONDS = 3 * 60 * 1000;
// An open tab alone is not playing: without a human move for this long the player counts as away,
// so a forgotten tab neither shows as online nor holds back an update.
export const GAME_IDLE_LIMIT_MILLISECONDS = 60 * 60 * 1000;

type Presence = {
  /** Last poll of the game page */
  seenMs: number,
  /** Last human move in the player's game, as known at that poll */
  gameActivityMs: number,
};

const presences = new Map<ParticipantId, Presence>();

/** gameActivityMs: last human move of the game (IGame.lastActivityTime) */
export function noteActiveParticipant(id: ParticipantId, gameActivityMs: number, now: number = Date.now()): void {
  presences.set(id, {seenMs: now, gameActivityMs});
}

function hasPageOpenAt(presence: Presence, now: number): boolean {
  return now - presence.seenMs <= PAGE_OPEN_WINDOW_MILLISECONDS;
}

function isPlayingAt(presence: Presence, now: number): boolean {
  return hasPageOpenAt(presence, now) && now - presence.gameActivityMs <= GAME_IDLE_LIMIT_MILLISECONDS;
}

/** Players online: page open and their game was played within the last hour (status, dashboard, update script). */
export function activeParticipantCount(now: number = Date.now()): number {
  let count = 0;
  for (const [id, presence] of presences) {
    if (!hasPageOpenAt(presence, now)) {
      presences.delete(id);
    } else if (isPlayingAt(presence, now)) {
      count++;
    }
  }
  return count;
}

/** Whether this participant is online in the sense of activeParticipantCount (admin overview: live games). */
export function isActiveParticipant(id: ParticipantId, now: number = Date.now()): boolean {
  const presence = presences.get(id);
  return presence !== undefined && isPlayingAt(presence, now);
}

/** Whether this participant has the game page open, however long the game has rested (lobby: host still there). */
export function hasGamePageOpen(id: ParticipantId, now: number = Date.now()): boolean {
  const presence = presences.get(id);
  return presence !== undefined && hasPageOpenAt(presence, now);
}

/** Only for tests. */
export function clearActiveParticipants(): void {
  presences.clear();
}
