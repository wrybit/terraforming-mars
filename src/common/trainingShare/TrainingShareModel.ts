import contract from './trainingExportContract.json';
import {ExportedSave} from './trainingExportSaves';

/**
 * Sharing finished games for the AI training (admin settings, tab "Export"): 'off', 'manual' = a button per
 * finished game, 'auto' = every finished game right after its end. 'auto' is the default (no line in the .env):
 * a server whose admin never looks at the setting still helps the AI, anonymously.
 */
export type TrainingShareMode = 'off' | 'manual' | 'auto';

/** Receiver of the shared games: a container of its own on the public test server, next to the game. */
/** Fixed for every server: the games of all servers belong to the training of this fork */
export const TRAINING_SHARE_RECEIVER_URL = 'https://terraforming-mars.baiz.org/api/training-upload';

/** File format and limits, shared with the receiver (it reads the same JSON file). */
export const TRAINING_EXPORT_CONTRACT = contract;

/**
 * One exported game: every save, the decisions of AI and humans and the ratings of AI decisions.
 *
 * The saves carry no repetition: the game log once, the first save complete and every later one as its change
 * (read them with `decodeSaves` of trainingExportSaves.ts).
 */
export type TrainingExport = {
  format: string,
  version: number,
  /** Pseudonym of the game id: the real ids are keys to the seats of the game and never leave the server */
  gameId: string,
  exportedAt: string,
  /** Player names, the game name, Discord ids and rating texts removed */
  anonymous: boolean,
  meta: TrainingExportMeta,
  /** Final game log; the log of every save is the start of it */
  gameLog: Array<unknown>,
  saves: Array<ExportedSave>,
  decisions: Array<unknown>,
  feedback: Array<unknown>,
};

export type TrainingExportMeta = {
  playerCount: number,
  humanCount: number,
  aiCount: number,
  players: Array<{name: string, color: string, aiLevel: string | null}>,
  generation: number,
  board: string,
  createdTimeMs: number,
  finishedTimeMs: number | undefined,
  saveCount: number,
  decisionCount: number,
  humanDecisionCount: number,
  feedbackCount: number,
  /** Analysis game: humans saw the AI's hand, so it is not comparable with normal games */
  aiAnalysis: boolean,
  aiVersion: string | undefined,
  serverVersion: string,
};

/** GET api/admin/training-share: what the Export tab and the games list show. */
export type TrainingShareStatus = {
  mode: TrainingShareMode,
  anonymous: boolean,
  /** First characters of this server's key: the receiver tells servers apart by it */
  serverKeyStart: string | undefined,
  sharedGameIds: Array<string>,
  pendingGameIds: Array<string>,
  lastSharedAtMs: number | undefined,
  lastError: {gameId: string, message: string, atMs: number} | undefined,
};

/** POST api/admin/training-share: share one finished game now. */
export type TrainingShareRequest = {gameId: string};
/** Only tests the connection to the receiver; nothing of a game is sent */
export type TrainingShareTestRequest = {test: true};

export type TrainingShareResult = {ok: true} | {ok: false, message: string};
