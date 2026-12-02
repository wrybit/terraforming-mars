// What the Rust bot needs to mirror a game: the setup in its text form (the lab repo's core/src/rules.rs
// Options::parse) and the dealt state right after Game.newInstance. The lab repo's recorder writes the same.
import {IGame} from '../../IGame';
import {Turmoil} from '../../turmoil/Turmoil';
import {GameOptions} from '../../game/GameOptions';
import {BoardName} from '../../../common/boards/BoardName';
import {RandomMAOptionType} from '../../../common/ma/RandomMAOptionType';
import {CardName} from '../../../common/cards/CardName';
import {BotFeature} from '../../../common/ai/aiSupportContract';
import {rustAiSupportFile} from './rustAiSupportFile';
import {AI_UNKNOWN_CARDS, aiCardListLimits, aiCardModuleOf} from '../../../common/ai/aiSetupLimits';
import {cardModuleOf} from '../../cards/cardModuleOf';

// Rust board names (its data/board-<name>.json) by TS board name
const BOARDS: Partial<Record<string, string>> = {
  [BoardName.THARSIS]: 'tharsis', [BoardName.HELLAS]: 'hellas', [BoardName.ELYSIUM]: 'elysium',
  [BoardName.UTOPIA_PLANITIA]: 'utopia-planitia', [BoardName.VASTITAS_BOREALIS_NOVA]: 'vastitas-borealis-nova',
  [BoardName.TERRA_CIMMERIA_NOVA]: 'terra-cimmeria-nova', [BoardName.AMAZONIS_PLANITIA]: 'amazonis-planitia',
  [BoardName.ARABIA_TERRA]: 'arabia-terra', [BoardName.VASTITAS_BOREALIS]: 'vastitas-borealis',
  [BoardName.AMAZONIS]: 'amazonis-p', [BoardName.TERRA_CIMMERIA]: 't-cimmeria', [BoardName.HOLLANDIA]: 'hollandia',
  'Arrakis 61': 'arrakis-61', 'Arrakis 91': 'arrakis-91',
};

// On/off options the Rust rules know, and their flags
const SWITCHES: Array<[keyof GameOptions, string]> = [
  ['prelude2Expansion', 'prelude2'], ['venusNextExtension', 'venus'], ['solarPhaseOption', 'wgt'],
  ['coloniesExtension', 'colonies'], ['turmoilExtension', 'turmoil'], ['promoCardsOption', 'promo'],
  ['initialDraftVariant', 'initialdraft'], ['preludeDraftVariant', 'preludedraft'], ['includeFanMA', 'fanma'],
  ['requiresVenusTrackCompletion', 'venusend'], ['removeNegativeGlobalEventsOption', 'nonegative'],
  ['altVenusBoard', 'altvenus'], ['twoCorpsVariant', 'twocorps'], ['shuffleMapOption', 'shufflemap'],
];

// Options that change nothing the bot plays (display, timers, analysis log, deal sizes at their default)
const NEUTRAL = new Set<string>([
  'boardName', 'bannedCards', 'includedCards', 'clonedGamedId', 'corporateEra', 'draftVariant', 'preludeExtension',
  'expansions', 'fastModeOption', 'showVP', 'showTimers', 'aiAnalysis', 'undoOption', 'randomMA',
  'politicalAgendasExtension', 'startingCorporations', 'startingPreludes', 'startingCeos', 'aresHazards', 'name',
  'theme', 'duneModules', 'customMA', 'customCorporationsList', 'customPreludes',
  ...SWITCHES.map(([option]) => option),
]);

// Where the cards the Rust AI does not know (AI_UNKNOWN_CARDS) would be dealt from the piles. The mirror's setup names
// every card of every pile (`setupOf`), and the bot refuses a setup with a card it does not know.
const UNKNOWN_CARDS_DEALT: ReadonlyArray<{name: CardName, dealt: (options: GameOptions) => boolean}> = [
  {name: CardName.HEAD_START, dealt: (options) => options.promoCardsOption && options.preludeExtension},
];

/** Bans the cards the Rust AI does not know from a game with Rust AI players; the other players don't get them either. */
export function banRustUnknownCards(options: GameOptions): void {
  const missing = Array.from(AI_UNKNOWN_CARDS).filter((card) => !options.bannedCards.includes(card));
  if (missing.length > 0) {
    options.bannedCards = [...options.bannedCards, ...missing];
  }
}

/**
 * The setup in the Rust text form, or a reason why the Rust bot cannot play it (an expansion or variant it does
 * not know). The caller keeps the TS AI for such games.
 */
export function rustOptionsText(options: GameOptions, playerCount: number,
  botFeatures: ReadonlyArray<BotFeature> = rustAiSupportFile.get().botFeatures,
  expansions: ReadonlyArray<string> = rustAiSupportFile.get().expansions): {text: string} | {unsupported: string} {
  const board = BOARDS[options.boardName];
  if (board === undefined) {
    return {unsupported: `board ${options.boardName}`};
  }
  if (playerCount < 2 || playerCount > 6) {
    return {unsupported: `${playerCount} players`};
  }
  if (options.corporateEra !== true && !botFeatures.includes('noCorporateEra')) {
    return {unsupported: 'without corporate era'};
  }
  if (options.customMA !== undefined) {
    return {unsupported: 'custom milestone lists'};
  }
  // Card lists only shape the piles the bot gets dealt; it has to know every listed card (same rule as the form)
  const modulesOf = (list: ReadonlyArray<CardName>) => list.map((card) => aiCardModuleOf(card, cardModuleOf));
  const cardLists = aiCardListLimits({customCorporations: modulesOf(options.customCorporationsList),
    customPreludes: modulesOf(options.customPreludes), includedCards: modulesOf(options.includedCards)}, expansions);
  if (cardLists.length > 0) {
    return {unsupported: `cards the AI does not know in ${cardLists.join(', ')}`};
  }
  const unknown = UNKNOWN_CARDS_DEALT.filter((card) => card.dealt(options) && !options.bannedCards.includes(card.name));
  if (unknown.length > 0) {
    return {unsupported: `cards the AI does not know: ${unknown.map((card) => card.name).join(', ')}`};
  }
  const record = options as unknown as Record<string, unknown>;
  for (const [option, value] of Object.entries(record)) {
    if (NEUTRAL.has(option) || value === false || value === undefined) {
      continue;
    }
    if (Array.isArray(value) && value.length === 0) {
      continue;
    }
    if ((option === 'startingCorporations' || option === 'startingPreludes') && value === undefined) {
      continue;
    }
    return {unsupported: option};
  }
  const flags: Array<string> = [];
  if (board !== 'tharsis') {
    flags.push(`board=${board}`);
  }
  if (playerCount !== 2) {
    flags.push(`players=${playerCount}`);
  }
  if (!options.draftVariant) {
    flags.push('nodraft');
  }
  if (!options.preludeExtension) {
    flags.push('noprelude');
  }
  if (options.corporateEra !== true) {
    flags.push('nocorpera');
  }
  for (const [option, flag] of SWITCHES) {
    if (options[option] === true) {
      flags.push(flag);
    }
  }
  if (options.randomMA === RandomMAOptionType.LIMITED) {
    flags.push('randomma');
  } else if (options.randomMA === RandomMAOptionType.UNLIMITED) {
    flags.push('fullrandomma');
  } else if (options.randomMA !== RandomMAOptionType.NONE) {
    return {unsupported: `random milestones ${options.randomMA}`};
  }
  if (options.politicalAgendasExtension === 'Chairman') {
    flags.push('agendas=chairman');
  } else if (options.politicalAgendasExtension === 'Random') {
    flags.push('agendas=random');
  }
  const modules = record.duneModules;
  if (Array.isArray(modules) && modules.length > 0) {
    flags.push(`modules=${[...modules].sort().join('+')}`);
  }
  return {text: flags.join(',')};
}

/** [bonus, policy] of every party's agenda (political agendas), in party order. */
function agendaIndexes(turmoil: Turmoil): Array<[number, number]> {
  return turmoil.parties.map((party): [number, number] => {
    const agenda = turmoil.politicalAgendasData.agendas.get(party.name);
    if (agenda === undefined) {
      throw new Error(`no agenda for ${party.name}`);
    }
    return [Number(agenda.bonusId.slice(-2)) - 1, Number(agenda.policyId.slice(-2)) - 1];
  });
}

const namesOf = (cards: ReadonlyArray<{name: string}>) => cards.map((card) => card.name);

/** The dealt state right after Game.newInstance, as the Rust bot's `setup` request expects it. */
export function setupOf(game: IGame, optionsText: string, duneRandom: Array<number>): Record<string, unknown> {
  return {
    seed: 1,
    options: optionsText,
    colors: game.players.map((player) => player.color),
    // TS draws the first player at random; the Rust game starts with seat 0 unless told otherwise
    firstPlayer: game.players.indexOf(game.first),
    // names the bot's decision log (TM_DECISION_LOG/<gameId>.jsonl)
    gameId: game.id,
    duneRandom,
    players: game.players.map((player) => ({
      corporations: namesOf(player.dealtCorporationCards),
      preludes: namesOf(player.dealtPreludeCards),
      cards: namesOf(player.dealtProjectCards),
      draftHand: namesOf(player.draftHand),
    })),
    // bottom first; TS draws from the end
    drawPile: namesOf(game.projectDeck.drawPile),
    preludePile: namesOf(game.preludeDeck.drawPile),
    corporationPile: namesOf(game.corporationDeck.drawPile),
    milestoneNames: game.milestones.map((milestone) => milestone.name),
    awardNames: game.awards.map((award) => award.name),
    boardSpaces: game.gameOptions.shuffleMapOption ? game.board.spaces.map((space) => {
      const costs = game.board.ownSpaceCosts(space);
      return {id: space.id, spaceType: space.spaceType, bonus: space.bonus, cost: costs.megacredits, costTr: costs.tr};
    }) : undefined,
    colonies: game.colonies.map((colony) => colony.name),
    turmoil: game.turmoil === undefined ? null : {
      // bottom first; TS draws from the end (GlobalEventDeck, upstream 86ef27d60)
      deck: namesOf(game.turmoil.globalEventDealer.deck.drawPile),
      coming: game.turmoil.comingGlobalEvent?.name ?? null,
      distant: game.turmoil.distantGlobalEvent?.name ?? null,
      agendas: agendaIndexes(game.turmoil),
    },
  };
}
