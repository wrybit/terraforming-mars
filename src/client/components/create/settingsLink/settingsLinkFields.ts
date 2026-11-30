import {CreateGameModel} from '../CreateGameModel';

// Field order of the share link – contract between encoder and decoder.
// Only ever append new fields at the END, never reorder: otherwise old bookmarks read wrong values.

export const SETTINGS_LINK_FORMAT_VERSION = 1;

type BooleanModelField = {
  [Field in keyof CreateGameModel]: CreateGameModel[Field] extends boolean | undefined ? Field : never
}[keyof CreateGameModel];

type NumberModelField = {
  [Field in keyof CreateGameModel]: CreateGameModel[Field] extends number ? Field : never
}[keyof CreateGameModel];

/**
 * Flags that are not a boolean of the model: showVP has three values. The old flag keeps its place ('all'),
 * 'none' was appended later, so old links still read 'yours' or 'all'.
 */
/**
 * Places of the Dune options (dune branch, AK1). main keeps them empty, so a link means the same on
 * both servers; the dune model fills them.
 */
export const DUNE_LINK_FLAGS = ['duneBazaar', 'duneWorm', 'duneKanly', 'duneSchemes', 'duneChoam', 'duneSmuggling', 'duneGoals'] as const;

export type VirtualLinkFlag = 'showOtherPlayersVP' | 'hideAllVP' | typeof DUNE_LINK_FLAGS[number];

export const BOOLEAN_FIELDS: ReadonlyArray<BooleanModelField | VirtualLinkFlag> = [
  'draftVariant',
  'initialDraft',
  'preludeDraftVariant',
  'ceosDraftVariant',
  'randomFirstPlayer',
  'showOtherPlayersVP',
  'solarPhaseOption',
  'shuffleMapOption',
  'aresExtremeVariant',
  'undoOption',
  'showTimers',
  'fastModeOption',
  'removeNegativeGlobalEventsOption',
  'includeFanMA',
  'modularMA',
  'soloTR',
  'requiresVenusTrackCompletion',
  'requiresMoonTrackCompletion',
  'moonStandardProjectVariant',
  'moonStandardProjectVariant1',
  'altVenusBoard',
  'twoCorpsVariant',
  'escapeVelocityMode',
  'aiAnalysis',
  ...DUNE_LINK_FLAGS,
  'hideAllVP',
];

/** Value of a link flag for the model. */
export function linkFlag(model: CreateGameModel, field: BooleanModelField | VirtualLinkFlag): boolean {
  switch (field) {
  case 'showOtherPlayersVP':
    return model.showVP === 'all';
  case 'hideAllVP':
    return model.showVP === 'none';
  default:
    // A Dune flag is only a model field on the dune branch
    return (model as unknown as Record<string, unknown>)[field] === true;
  }
}

export const NUMBER_FIELDS: ReadonlyArray<NumberModelField> = [
  'startingCorporations',
  'startingPreludes',
  'startingCeos',
  'firstIndex',
];

/** Only in the link when escapeVelocityMode is on. */
export const ESCAPE_VELOCITY_FIELDS: ReadonlyArray<NumberModelField> = [
  'escapeVelocityThreshold',
  'escapeVelocityBonusSeconds',
  'escapeVelocityPeriod',
  'escapeVelocityPenalty',
];

export const CARD_LIST_FIELDS = [
  'customCorporations',
  'customPreludes',
  'customCeos',
  'bannedCards',
  'includedCards',
] as const satisfies ReadonlyArray<keyof CreateGameModel>;

/** Player bits in the link */
export const PLAYER_BEGINNER_FLAG = 1;
// Bits 1-2: AI level index + 1 (0 = human), so links without AI players stay unchanged
export const PLAYER_AI_LEVEL_SHIFT = 1;
export const PLAYER_AI_LEVEL_MASK = 0b110;
