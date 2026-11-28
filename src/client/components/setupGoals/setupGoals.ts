import {ClaimedMilestoneModel} from '@/common/models/ClaimedMilestoneModel';
import {FundedAwardModel} from '@/common/models/FundedAwardModel';
import {CardModel} from '@/common/models/CardModel';
import {Tag} from '@/common/cards/Tag';
import {CardResource} from '@/common/CardResource';
import {ClientCard} from '@/common/cards/ClientCard';
import {getAward, getMilestone} from '@/client/MilestoneAwardManifest';
import {getCard} from '@/client/cards/ClientCardManifest';
import {AWARD_ICONS, IconPart, MILESTONE_ICONS} from '@/client/components/milestoneAwardTable/milestoneAwardIcons';

/** One milestone or award of the game, as the start screen shows it (SetupGoals.vue). */
export type SetupGoal = {
  kind: 'milestone' | 'award';
  name: string;
  description: string;
  // Target value (35 TR, 3 cities …); undefined for awards and milestones without a simple number
  threshold: number | undefined;
  icon: ReadonlyArray<IconPart>;
  // Dealt starting cards that count towards this goal (names), see FITS below
  fits: ReadonlyArray<string>;
};

const hasTag = (...tags: ReadonlyArray<Tag>) => (card: ClientCard) => card.tags.some((tag) => tags.includes(tag));

/*
 * Goals for which a starting card counts in an exact, visible way: its tags, the resource it collects or its cost.
 * Goals that depend on tiles, production or resources gained later have no entry; their detail card then shows no
 * "fits your starting cards" line instead of a guess.
 */
const FITS: Record<string, (card: ClientCard) => boolean> = {
  'Builder': hasTag(Tag.BUILDING),
  'Builder7': hasTag(Tag.BUILDING),
  'Ecologist': hasTag(Tag.PLANT, Tag.MICROBE, Tag.ANIMAL),
  'Rim Settler': hasTag(Tag.JOVIAN),
  'Hoverlord': (card) => card.resourceType === CardResource.FLOATER,
  'Scientist': hasTag(Tag.SCIENCE),
  'Venuphile': hasTag(Tag.VENUS),
  'Space Baron': hasTag(Tag.SPACE),
  'Celebrity': (card) => (card.cost ?? 0) >= 20,
};

function fittingCards(name: string, cards: ReadonlyArray<CardModel>): Array<string> {
  const fits = FITS[name];
  if (fits === undefined) {
    return [];
  }
  return cards
    .filter((model) => {
      const card = getCard(model.name);
      return card !== undefined && fits(card);
    })
    .map((model) => model.name);
}

export function milestoneGoals(milestones: ReadonlyArray<ClaimedMilestoneModel>, cards: ReadonlyArray<CardModel>): Array<SetupGoal> {
  return milestones.map((milestone) => ({
    kind: 'milestone',
    name: milestone.name,
    description: getMilestone(milestone.name)?.description ?? '',
    threshold: milestone.threshold,
    icon: MILESTONE_ICONS[milestone.name] ?? [],
    fits: fittingCards(milestone.name, cards),
  }));
}

export function awardGoals(awards: ReadonlyArray<FundedAwardModel>, cards: ReadonlyArray<CardModel>): Array<SetupGoal> {
  return awards.map((award) => ({
    kind: 'award',
    name: award.name,
    description: getAward(award.name)?.description ?? '',
    threshold: undefined,
    icon: AWARD_ICONS[award.name] ?? [],
    fits: fittingCards(award.name, cards),
  }));
}
