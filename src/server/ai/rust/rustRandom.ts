// Random outcomes the Rust bot cannot reproduce (it has its own random generator): reshuffled project piles and
// the numbers the Dune modules draw, and reshuffled global event discards. They are recorded per game and sent along with the event that caused them.
// Games without a Rust player pay one boolean check per random number.
import {Random, SeededRandom, StrongRandom} from '../../../common/utils/Random';
import {isObject} from '../../../common/utils/utils';
import {Deck} from '../../cards/Deck';
import {isIGlobalEvent} from '../../turmoil/globalEvents/IGlobalEvent';

export type RandomRecord = {duneDraws: Array<number>, shuffles: Array<Array<string>>, eventShuffles: Array<Array<string>>};

// rng of a game with a Rust player -> its record (game copies of the TS AI have their own rng and stay out)
const records = new WeakMap<object, RandomRecord>();
let recordedGames = 0;
// While a game with a Rust player is created: every Dune draw belongs to its setup
let setupRecord: RandomRecord | undefined;

const DUNE_CODE = /[\\/]src[\\/](server|common)[\\/]dune[\\/]/;

// Both game generators: old saves keep SeededRandom, new games run on StrongRandom (upstream cf847c5fd)
for (const generator of [SeededRandom, StrongRandom]) {
  const originalNext = generator.prototype.next;
  generator.prototype.next = function(this: SeededRandom | StrongRandom): number {
    const value = originalNext.call(this);
    if (setupRecord !== undefined || recordedGames > 0) {
      const record = setupRecord ?? records.get(this);
      if (record !== undefined && DUNE_CODE.test(new Error().stack ?? '')) {
        record.duneDraws.push(value);
      }
    }
    return value;
  };
}

/** The card type of a deck entry (global events have none). */
function typeOfCard(item: unknown): string | undefined {
  return isObject(item) && 'type' in item && typeof item.type === 'string' ? item.type : undefined;
}

const originalShuffle = Deck.shuffle;
Deck.shuffle = (array: Array<unknown>, random: Random) => {
  originalShuffle(array, random);
  if (recordedGames === 0 || setupRecord !== undefined || array.length === 0) {
    return;
  }
  // Every deck holds cards or global events, both named
  const names = () => (array as Array<{name: string}>).map((item) => item.name);
  const first = array[0];
  const cardType = typeOfCard(first);
  if (isIGlobalEvent(first)) {
    // Global events reshuffle their own discard pile when the draw pile runs dry (upstream 86ef27d60)
    records.get(random)?.eventShuffles.push(names());
  } else if (cardType !== undefined && !['corporation', 'prelude'].includes(cardType)) {
    // Project piles; corporations and preludes are only dealt at setup
    records.get(random)?.shuffles.push(names());
  }
};

/** Runs the creation of a game and returns the Dune numbers drawn meanwhile. */
export function recordSetup<T>(create: () => T): {result: T, duneDraws: Array<number>} {
  setupRecord = {duneDraws: [], shuffles: [], eventShuffles: []};
  try {
    return {result: create(), duneDraws: setupRecord.duneDraws};
  } finally {
    setupRecord = undefined;
  }
}

/** Starts recording the random outcomes of a game's generator. */
export function recordRandom(rng: object): RandomRecord {
  let record = records.get(rng);
  if (record === undefined) {
    record = {duneDraws: [], shuffles: [], eventShuffles: []};
    records.set(rng, record);
    recordedGames++;
  }
  return record;
}

/** The outcomes since the last call (to attach to the event that caused them). */
export function takeRandom(record: RandomRecord): {random?: Array<number>, shuffles?: Array<Array<string>>, eventShuffles?: Array<Array<string>>} {
  const result: {random?: Array<number>, shuffles?: Array<Array<string>>, eventShuffles?: Array<Array<string>>} = {};
  if (record.duneDraws.length > 0) {
    result.random = record.duneDraws.splice(0);
  }
  if (record.shuffles.length > 0) {
    result.shuffles = record.shuffles.splice(0);
  }
  if (record.eventShuffles.length > 0) {
    result.eventShuffles = record.eventShuffles.splice(0);
  }
  return result;
}
