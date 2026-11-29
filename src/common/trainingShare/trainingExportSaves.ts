// The saves of a training export without repetition, shared by the game server (writes) and the receiver
// (reads, ops/oracle/training-receiver). The receiver runs this file with Node's type stripping, so it has no
// imports and only uses TypeScript that can be erased (no enums, no parameter properties).
//
// A game is saved after every action and every save is the complete state, so a game of 300 saves holds the
// same board, cards and game log 300 times. Here the game log goes out once (the final one; the log of every
// save is the start of it) and every save after the first only holds what changed since the save before.

/**
 * Change of one JSON value: `r` replaces it, `o` changes keys of an object (`x`: removed keys), `a` changes
 * items of an array (keys are the indexes, `l` the new length).
 */
export type SavePatch =
  {r: unknown} |
  {o: Record<string, SavePatch>, x?: Array<string>} |
  {a: Record<string, SavePatch>, l: number};

/** One save in the export: the first one complete (`game`), every later one as `patch` on the save before. */
export type ExportedSave = {
  saveId: number,
  /** The log of this save is the start of the export's `gameLog`, this long */
  logLength?: number,
  /** Own log, only when it is not the start of the final log */
  gameLog?: Array<unknown>,
  game?: Record<string, unknown>,
  patch?: SavePatch,
};

export type DecodedSave = {saveId: number, game: Record<string, unknown>};

/** Keys an untrusted patch may not name: they would change prototypes instead of data. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);
const MAXIMUM_ARRAY_LENGTH = 1_000_000;

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function diffObject(before: Record<string, unknown>, after: Record<string, unknown>): SavePatch | undefined {
  const changes: Record<string, SavePatch> = {};
  let changed = false;
  for (const [key, value] of Object.entries(after)) {
    const change = Object.hasOwn(before, key) ? diffValue(before[key], value) : {r: value};
    if (change !== undefined) {
      changes[key] = change;
      changed = true;
    }
  }
  const removed = Object.keys(before).filter((key) => !Object.hasOwn(after, key));
  if (!changed && removed.length === 0) {
    return undefined;
  }
  return removed.length === 0 ? {o: changes} : {o: changes, x: removed};
}

function diffArray(before: ReadonlyArray<unknown>, after: ReadonlyArray<unknown>): SavePatch | undefined {
  const changes: Record<string, SavePatch> = {};
  let count = 0;
  for (let index = 0; index < after.length; index++) {
    const change = index < before.length ? diffValue(before[index], after[index]) : {r: after[index]};
    if (change !== undefined) {
      changes[index] = change;
      count++;
    }
  }
  if (count === 0 && before.length === after.length) {
    return undefined;
  }
  // When most items moved (e.g. a card removed from the front), the whole array is shorter than its changes
  return count > after.length / 2 ? {r: after} : {a: changes, l: after.length};
}

/** Change from `before` to `after` (both plain JSON); undefined when they are equal. */
export function diffValue(before: unknown, after: unknown): SavePatch | undefined {
  if (before === after) {
    return undefined;
  }
  if (Array.isArray(before) && Array.isArray(after)) {
    return diffArray(before, after);
  }
  if (isObject(before) && isObject(after)) {
    return diffObject(before, after);
  }
  return {r: after};
}

function setKey(target: Record<string, unknown> | Array<unknown>, key: string, value: unknown): void {
  Object.defineProperty(target, key, {value, enumerable: true, writable: true, configurable: true});
}

/**
 * `before` with `patch` applied; `before` itself stays unchanged.
 *
 * The patch may come from anybody (the receiver): anything that is not a valid patch for `before` throws.
 */
export function applyPatch(before: unknown, patch: unknown): unknown {
  if (!isObject(patch)) {
    throw new Error('A change is not an object.');
  }
  if (Object.hasOwn(patch, 'r')) {
    return patch.r;
  }
  if (Object.hasOwn(patch, 'o')) {
    if (!isObject(before) || !isObject(patch.o) || (patch.x !== undefined && !Array.isArray(patch.x))) {
      throw new Error('A change of an object does not fit the save before.');
    }
    const result: Record<string, unknown> = {};
    const removed = new Set(patch.x ?? []);
    for (const [key, value] of Object.entries(before)) {
      if (!removed.has(key)) {
        setKey(result, key, value);
      }
    }
    for (const [key, change] of Object.entries(patch.o)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`A change names the key ${key}.`);
      }
      setKey(result, key, applyPatch(Object.hasOwn(before, key) ? before[key] : undefined, change));
    }
    return result;
  }
  if (Object.hasOwn(patch, 'a')) {
    const length = patch.l;
    if (!Array.isArray(before) || !isObject(patch.a) || !Number.isInteger(length) || (length as number) < 0 || (length as number) > MAXIMUM_ARRAY_LENGTH) {
      throw new Error('A change of a list does not fit the save before.');
    }
    const result = before.slice(0, length as number);
    for (const [key, change] of Object.entries(patch.a)) {
      const index = Number(key);
      if (!/^\d+$/.test(key) || index >= (length as number) || index > result.length) {
        throw new Error('A change of a list names an item outside the list.');
      }
      setKey(result, key, applyPatch(index < before.length ? before[index] : undefined, change));
    }
    if (result.length !== length) {
      throw new Error('A change of a list leaves a gap.');
    }
    return result;
  }
  throw new Error('A change has no known kind.');
}

/**
 * Writes the saves of one game in order: the first complete, every later one as the change since the one before.
 *
 * `finalLog` is the game log the export carries once; every save whose log is its start only names its length.
 */
export class SaveEncoder {
  private readonly finalLogTexts: ReadonlyArray<string>;
  private previous: Record<string, unknown> | undefined;

  public constructor(finalLog: ReadonlyArray<unknown>) {
    this.finalLogTexts = finalLog.map((entry) => JSON.stringify(entry));
  }

  /** `game` must be plain JSON (parsed, no undefined values). */
  public encode(saveId: number, game: Record<string, unknown>): ExportedSave {
    const {gameLog, ...state} = game;
    const log = Array.isArray(gameLog) ? gameLog : [];
    const save: ExportedSave = {saveId};
    if (this.isStartOfFinalLog(log)) {
      save.logLength = log.length;
    } else {
      save.gameLog = log;
    }
    if (this.previous === undefined) {
      save.game = state;
    } else {
      save.patch = diffValue(this.previous, state) ?? {o: {}};
    }
    this.previous = state;
    return save;
  }

  private isStartOfFinalLog(log: ReadonlyArray<unknown>): boolean {
    return log.length <= this.finalLogTexts.length && log.every((entry, index) => JSON.stringify(entry) === this.finalLogTexts[index]);
  }
}

/** The complete games of an export, save by save; throws on anything that does not fit together. */
export function* decodeSaves(saves: ReadonlyArray<unknown>, gameLog: ReadonlyArray<unknown>): Generator<DecodedSave> {
  let previous: unknown;
  for (let index = 0; index < saves.length; index++) {
    const save = saves[index];
    if (!isObject(save) || typeof save.saveId !== 'number') {
      throw new Error(`Save ${index} has no saveId.`);
    }
    let state: unknown;
    if (index === 0) {
      state = save.game;
    } else {
      state = applyPatch(previous, save.patch);
    }
    if (!isObject(state)) {
      throw new Error(`Save ${save.saveId} is not a game.`);
    }
    let log: ReadonlyArray<unknown>;
    if (Array.isArray(save.gameLog)) {
      log = save.gameLog;
    } else if (Number.isInteger(save.logLength) && (save.logLength as number) >= 0 && (save.logLength as number) <= gameLog.length) {
      log = gameLog.slice(0, save.logLength as number);
    } else {
      throw new Error(`Save ${save.saveId} has no valid log.`);
    }
    previous = state;
    yield {saveId: save.saveId, game: {...state, gameLog: log}};
  }
}
