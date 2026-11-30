import {Expansion} from '@/common/cards/GameModule';
import {BoardName} from '@/common/boards/BoardName';
import {RandomBoardOption} from '@/common/boards/RandomBoardOption';
import {RandomMAOptionType} from '@/common/ma/RandomMAOptionType';

// Choices of the "Create game" form as data: the template renders them via v-for
// instead of writing out each tile individually.

// Seat symbol (SeatIcon.vue): meeple, robot or "no entry"
export type SeatIconKind = 'human' | 'ai' | 'none';

// One option in the segmented control (SegmentedControl.vue)
export type SegmentOption = {
  value: string | number;
  label: string;
  /** Symbol instead of the label; the label then only names the button for screen readers. */
  icon?: SeatIconKind;
  /** Shown but not selectable, e.g. a seat taken by the other kind of player. */
  disabled?: boolean;
  /** Shown as written, never translated (proper names such as the themes) */
  raw?: boolean;
  /** Hover text (English, translated), e.g. why the option is not selectable. */
  title?: string;
};

export type ExpansionChoice = {
  expansion: Expansion;
  label: string;
  iconClass: string;
  // Show the wiki link (RULEBOOK_URLS) as an info icon
  info?: boolean;
  // Still in development: small α after the name
  alpha?: boolean;
};

export const OFFICIAL_EXPANSIONS: ReadonlyArray<ExpansionChoice> = [
  {expansion: 'corpera', label: 'Corporate Era', iconClass: 'expansion-icon-CE'},
  {expansion: 'prelude', label: 'Prelude', iconClass: 'expansion-icon-prelude'},
  {expansion: 'prelude2', label: 'Prelude 2', iconClass: 'expansion-icon-prelude2'},
  {expansion: 'venus', label: 'Venus Next', iconClass: 'expansion-icon-venus'},
  {expansion: 'colonies', label: 'Colonies', iconClass: 'expansion-icon-colony'},
  {expansion: 'turmoil', label: 'Turmoil', iconClass: 'expansion-icon-turmoil'},
  {expansion: 'promo', label: 'Promos', iconClass: 'expansion-icon-promo', info: true},
];

export const FAN_EXPANSIONS: ReadonlyArray<ExpansionChoice> = [
  {expansion: 'ares', label: 'Ares', iconClass: 'expansion-icon-ares', info: true},
  {expansion: 'community', label: 'Community', iconClass: 'expansion-icon-community', info: true},
  {expansion: 'moon', label: 'The Moon', iconClass: 'expansion-icon-themoon', info: true},
  {expansion: 'pathfinders', label: 'Pathfinders', iconClass: 'expansion-icon-pathfinders', info: true},
  {expansion: 'ceo', label: 'CEOs', iconClass: 'expansion-icon-ceo', info: true},
  {expansion: 'starwars', label: 'Star Wars', iconClass: 'expansion-icon-starwars', info: true},
  {expansion: 'underworld', label: 'Underworld 2', iconClass: 'expansion-icon-underworld', info: true},
  {expansion: 'deltaProject', label: 'Delta Project', iconClass: 'expansion-icon-deltaProject', info: true, alpha: true},
];

// Base game boards and the Kickstarter boards; "Random: Official" draws from these without the alpha boards (newGameBoard.ts)
export const OFFICIAL_BOARDS: ReadonlyArray<BoardName> = [
  BoardName.THARSIS,
  BoardName.HELLAS,
  BoardName.ELYSIUM,
  BoardName.UTOPIA_PLANITIA,
  BoardName.VASTITAS_BOREALIS_NOVA,
  BoardName.TERRA_CIMMERIA_NOVA,
  // Official board in alpha, offered in every build (upstream 2576d51d9)
  BoardName.AMAZONIS_PLANITIA,
];

// Boards still in development upstream: small α after the name (upstream 36ac4f082)
export const ALPHA_BOARDS: ReadonlyArray<BoardName> = [
  BoardName.AMAZONIS_PLANITIA,
];

export const FAN_BOARDS: ReadonlyArray<BoardName> = [
  BoardName.ARABIA_TERRA,
  BoardName.AMAZONIS,
  BoardName.TERRA_CIMMERIA,
  BoardName.VASTITAS_BOREALIS,
  BoardName.HOLLANDIA,
];

// "Random board" switch: drawn from the official boards or from all
export const RANDOM_BOARD_OPTIONS: ReadonlyArray<SegmentOption> = [
  {value: RandomBoardOption.OFFICIAL, label: 'Official'},
  {value: RandomBoardOption.ALL, label: 'All'},
];

export const PLAYER_COUNT_OPTIONS: ReadonlyArray<SegmentOption> = [
  // Own key: the general "Solo" is long in some languages (German upstream: "Einzelspiel") and burst the button
  {value: 1, label: 'Solo (player count)'},
  {value: 2, label: '2'},
  {value: 3, label: '3'},
  {value: 4, label: '4'},
  {value: 5, label: '5'},
  {value: 6, label: '6'},
];

// Number of AI players next to the humans; same six columns as the player count row
export const AI_LEVEL_OPTIONS: ReadonlyArray<SegmentOption> = [
  {value: 'easy', label: 'Easy'},
  {value: 'normal', label: 'Normal'},
  {value: 'hard', label: 'Hard'},
];

export const MILESTONE_OPTIONS: ReadonlyArray<SegmentOption> = [
  {value: RandomMAOptionType.NONE, label: 'Board-defined'},
  {value: RandomMAOptionType.LIMITED, label: 'Random limited'},
  {value: RandomMAOptionType.UNLIMITED, label: 'Random full'},
];

/**
 * Dune: the board's set or a random draw from the Dune goals only (common/dune/duneGoals.ts) – there are too few for
 * a choice between limited and full synergy, the server limits it when it can
 */
export const DUNE_MILESTONE_OPTIONS: ReadonlyArray<SegmentOption> = [
  {value: RandomMAOptionType.NONE, label: 'Board-defined'},
  {value: RandomMAOptionType.LIMITED, label: 'Random'},
];

/** Only offered while an imported setting holds manual milestones and awards (customMA); the form cannot pick them itself. */
export const MANUAL_MILESTONE_OPTION: SegmentOption = {value: RandomMAOptionType.MANUAL, label: 'Manual'};

export const AGENDA_OPTIONS: ReadonlyArray<SegmentOption> = [
  {value: 'Random', label: 'Random'},
  {value: 'Chairman', label: 'Chairman'},
];

// Victory points during the game: nobody, own only (default), everybody
export const SHOW_VP_OPTIONS: ReadonlyArray<SegmentOption> = [
  {value: 'none', label: 'None'},
  {value: 'yours', label: 'Own'},
  {value: 'all', label: 'All'},
];
