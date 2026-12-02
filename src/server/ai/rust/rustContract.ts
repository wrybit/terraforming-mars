// The Rust bot's answer (a chain of contract choices, see the lab repo's core/src/bot/contract.rs) as a TS input
// response. Nested inputs that need their own decision take the next element of the chain.
import {BridgeInput, titleOf} from './rustSteps';
import {InputResponse} from '../../../common/inputs/InputResponse';
import {Payment} from '../../../common/inputs/Payment';
import {CardName} from '../../../common/cards/CardName';
import {ColonyName} from '../../../common/colonies/ColonyName';
import {ColorWithNeutral} from '../../../common/Color';
import {PartyName} from '../../../common/turmoil/PartyName';
import {SpaceId} from '../../../common/Types';
import {Units} from '../../../common/Units';

/**
 * One element of the bot's answer chain (lab repo core/src/bot/contract.rs): `kind` says which of the other fields
 * it carries. Bot output, read as is: the game checks every response it builds from it.
 */
export type ContractChoice = {
  kind?: string,
  // kind "menu": the action menu option, with the detail the option needs
  option?: string,
  name?: string | null,
  prefix?: string,
  suffix?: string,
  ware?: string,
  // a standard project by its name with or without ":SP" (see projectCardName)
  project?: string,
  trade?: Record<string, unknown> & {colonyName?: ColonyName},
  fee?: number,
  // kind "index" / "title": an option by position or title
  index?: number,
  text?: string,
  // kind "initial"
  corporation?: CardName,
  preludes?: Array<CardName>,
  cards?: Array<CardName>,
  card?: string,
  payment?: Partial<Payment>,
  space?: SpaceId,
  color?: ColorWithNeutral,
  amount?: number,
  amounts?: Array<number>,
  party?: PartyName,
  colony?: ColonyName,
  resource?: keyof Units,
  units?: Units,
};

// Option text of PolderTECH Dutch's order question; the Rust engine's replay translator skips the same text
const POLDERTECH_OCEAN_FIRST = 'Place the ocean first';

const PAYMENT_KEYS = ['auroraiData', 'floaters', 'graphene', 'heat', 'kuiperAsteroids', 'lunaArchivesScience',
  'megacredits', 'microbes', 'plants', 'seeds', 'spireScience', 'steel', 'titanium'];

function payment(contract: Partial<Record<string, number>> | undefined): Payment {
  const result: Record<string, number> = {};
  for (const key of PAYMENT_KEYS) {
    result[key] = contract?.[key] ?? 0;
  }
  // the keys of Payment (Spendable.ts); the game checks the response (isPayment)
  return result as Payment;
}

/** The Dune trade answer (dune InputResponse SelectTradeResponse); main has no trade input, its bot never answers one. */
function tradeAnswer(choice: ContractChoice): InputResponse {
  return {type: 'trade', ...choice.trade} as unknown as InputResponse;
}

function optionsOf(input: BridgeInput): ReadonlyArray<BridgeInput> {
  return input.options ?? [];
}

/** Option of the action menu for a "menu" choice. */
function menuIndex(options: ReadonlyArray<BridgeInput>, option: string | undefined, choice: ContractChoice = {}): number {
  const titles = options.map((candidate) => titleOf(candidate));
  // Dune bazaar: one option per ware ("Bazaar: buy <ware>")
  if (option === 'Bazaar: buy' && choice.ware !== undefined) {
    return titles.findIndex((title) => title === `Bazaar: buy ${choice.ware}` || title.startsWith(`Bazaar: buy ${choice.ware} for `));
  }
  // CHOAM: a single move may stand in the menu itself ("CHOAM: trade with the guild") instead of a CHOAM sub-menu
  if (option === 'CHOAM' && typeof choice.name === 'string' && titles.includes(choice.name)) {
    return titles.indexOf(choice.name);
  }
  const matches = (title: string) => {
    switch (option) {
    case 'Pass': return title === 'Pass for this generation' || title.startsWith('Don\'t');
    case 'Convert plants': return !title.startsWith('Don\'t') && (title.includes('plants') || title.includes('greenery'));
    case 'Convert heat': return title.startsWith('Convert') && title.includes('heat');
    case 'Fund an award': return title.startsWith('Fund an award');
    // "(from lobby)" or "(from reserve)" follows when the delegate's source matters
    case 'Send a delegate in an area': return title.startsWith('Send a delegate in an area');
    case 'Turmoil party action': return title.includes('(Turmoil ');
    default: return title === option;
    }
  };
  return titles.findIndex(matches);
}

/**
 * The TS response for `input` from the bot's chain of choices, starting at `chain[position]`.
 * Nested inputs that need their own decision take the next chain element.
 */
export function responseFor(input: BridgeInput, chain: ReadonlyArray<ContractChoice>, position = 0): InputResponse {
  let choice: ContractChoice | undefined = chain[position];
  // A payment question takes the payment element of the chain: buying cards (TS asks cards and payment separately,
  // the bot answers both with one chain). Without one the bot had no payment choice of its own (only M€ possible,
  // St. Joseph of Cupertino Mission): the amount in M€ – otherwise it would pay nothing
  if (input.type === 'payment' && choice?.kind !== 'payment') {
    const paymentPosition = chain.findIndex((candidate, index) => index >= position && candidate.kind === 'payment');
    choice = paymentPosition >= 0 ? chain[paymentPosition] : {kind: 'payment', payment: {megacredits: input.amount ?? 0}};
  }
  if (choice === undefined) {
    throw new Error(`no bot choice for ${titleOf(input)}`);
  }
  const options = optionsOf(input);
  switch (input.type) {
  case 'initialCards': {
    const chosen = choice;
    const responses = options.map((option): InputResponse => {
      if (option === input.inputs?.corp) {
        return {type: 'card', cards: chosen.corporation === undefined ? [] : [chosen.corporation]};
      }
      if (option === input.inputs?.prelude) {
        return {type: 'card', cards: chosen.preludes ?? []};
      }
      return {type: 'card', cards: chosen.cards ?? []};
    });
    return {type: 'initialCards', responses};
  }
  case 'or': {
    // PolderTECH Dutch asks for the order of ocean and greenery; the bot always places the ocean first and
    // already answers with its space, which the following space question takes (the engine skips this step too)
    const oceanFirst = options.findIndex((option) => titleOf(option) === POLDERTECH_OCEAN_FIRST);
    if (oceanFirst >= 0 && choice.kind === 'space') {
      return {type: 'or', index: oceanFirst, response: {type: 'option'}};
    }
    let index = -1;
    if (choice.kind === 'menu') {
      index = menuIndex(options, choice.option, choice);
    } else if (choice.kind === 'index') {
      index = choice.index ?? -1;
    } else if (choice.kind === 'title') {
      const text = choice.text;
      index = options.findIndex((option) => titleOf(option) === text);
    } else {
      // A choice for an inner input (e.g. a player, card or space of the only sensible option)
      const type = typeFor(choice);
      index = options.findIndex((option) => option.type === type);
      if (index >= 0) {
        return {type: 'or', index, response: responseFor(options[index], chain, position)};
      }
    }
    if (index < 0 || index >= options.length) {
      throw new Error(`bot option ${JSON.stringify(choice)} not in ${options.map((option) => titleOf(option)).join(' | ')}`);
    }
    const option = options[index];
    return {type: 'or', index, response: innerResponse(option, choice, chain, position)};
  }
  case 'card':
    return {type: 'card', cards: choice.cards ?? []};
  case 'and': {
    // resources of choice (Turmoil events, alternative Venus board, Stormcraft): one amount per resource in TS order
    if (choice.kind === 'amounts') {
      const amounts = choice.amounts ?? [];
      return {type: 'and', responses: options.map((_option, index): InputResponse => ({type: 'amount', amount: amounts[index] ?? 0}))};
    }
    // Parts the bot decides one after the other but TS asks together (Floating Trade Hub: amount + resource;
    // Focused Organization: resource + card to discard): each part takes the next unused fitting choice of the chain.
    // Unused, because a follow-up question of the same kind often comes next and would otherwise replace the part
    const partKinds: Record<string, string> = {amount: 'amount', resource: 'resource', card: 'cards'};
    if (options.every((part) => partKinds[part.type] !== undefined)) {
      const rest = chain.slice(position);
      const used = new Set<number>();
      return {type: 'and', responses: options.map((part): InputResponse => {
        const index = rest.findIndex((item, itemIndex) => !used.has(itemIndex) && item.kind === partKinds[part.type]);
        if (index < 0) {
          throw new Error(`bot chain ${JSON.stringify(rest)} has no ${part.type} for ${titleOf(input)}`);
        }
        used.add(index);
        const found = rest[index];
        switch (part.type) {
        case 'amount': return {type: 'amount', amount: required(found.amount, 'amount', found)};
        case 'resource': return resourceAnswer(found);
        default: return {type: 'card', cards: found.cards ?? []};
        }
      })};
    }
    // with the parts: an "and" input often has no title of its own
    throw new Error(`bot choice ${JSON.stringify(choice)} does not fit ${titleOf(input)} [${options.map((part) => `${part.type}: ${titleOf(part)}`).join(' | ')}]; chain ${JSON.stringify(chain.slice(position))}`);
  }
  case 'projectCard': {
    // standard projects: the bot names them "City:SP", TS SelectStandardProjectToPlay lists "City" (Established Methods)
    return {type: 'projectCard', card: projectCardName(input, choice.card), payment: payment(choice.payment)};
  }
  case 'space':
    return {type: 'space', spaceId: required(choice.space, 'space', choice)};
  case 'player':
    return {type: 'player', player: required(choice.color, 'color', choice)};
  case 'delegate':
    return {type: 'delegate', player: required(choice.color, 'color', choice)};
  case 'amount':
    return {type: 'amount', amount: required(choice.amount, 'amount', choice)};
  case 'payment':
    return {type: 'payment', payment: payment(choice.payment)};
  case 'option':
    return {type: 'option'};
  case 'party':
    return {type: 'party', partyName: required(choice.party, 'party', choice)};
  case 'colony':
    return {type: 'colony', colonyName: required(choice.colony, 'colony', choice)};
  case 'resource':
    return resourceAnswer(choice);
  case 'trade':
    return tradeAnswer(choice);
  // Philares: amounts per resource (TS SelectResources), the bot answers them split already
  case 'resources':
    return {type: 'resources', units: required(choice.units, 'units', choice)};
  default:
    throw new Error(`input type ${input.type} (${titleOf(input)}) not supported by the bridge, choice ${JSON.stringify(choice)}`);
  }
}

/** A field the response needs; the game would refuse an answer without it, so say which one the bot left out. */
function required<T>(value: T | undefined, field: string, choice: ContractChoice): T {
  if (value === undefined) {
    throw new Error(`bot choice ${JSON.stringify(choice)} has no ${field}`);
  }
  return value;
}

function resourceAnswer(choice: ContractChoice): InputResponse {
  return {type: 'resource', resource: required(choice.resource, 'resource', choice)};
}

/** Standard projects: the bot names them "City:SP", TS SelectStandardProjectToPlay lists "City" (Established Methods). */
function projectCardName(input: BridgeInput, wanted: string | undefined): CardName {
  const card = required(wanted, 'card', {card: wanted});
  const names = (input.cards ?? []).map((candidate) => candidate.name);
  // Not in the list: the name as the bot gave it, the game refuses it if it is no card there
  return names.find((name) => name === card) ?? names.find((name) => `${name}:SP` === card || name === `${card}:SP`) ?? card as CardName;
}

/** The answer of a sub-menu option's own input (CHOAM: trade, payment or nothing). */
function menuLeaf(input: BridgeInput, choice: ContractChoice): InputResponse {
  switch (input.type) {
  case 'trade': return tradeAnswer(choice);
  case 'payment': return {type: 'payment', payment: payment(choice.payment)};
  case 'space': return {type: 'space', spaceId: required(choice.space, 'space', choice)};
  default: return {type: 'option'};
  }
}

function typeFor(choice: ContractChoice): string {
  switch (choice.kind) {
  case 'cards': return 'card';
  case 'space': return 'space';
  case 'player': return 'player';
  case 'amount': return 'amount';
  case 'payment': return 'payment';
  case 'projectCard': return 'projectCard';
  case 'party': return 'party';
  case 'colony': return 'colony';
  case 'resource': return 'resource';
  default: return '?';
  }
}

// Colonies trade fee as the Rust bot numbers it (core/src/game/colonies.rs FEE_*) and the TS option text
const FEE_TEXT: Record<number, (title: string) => boolean> = {
  0: (title) => title.includes('M€'),
  1: (title) => title.includes('energy'),
  2: (title) => title.includes('titanium'),
  3: (title) => !title.includes('M€') && !title.includes('energy') && !title.includes('titanium'),
};

/** Colonies trade: the fee option and the colony tile (TS asks both in one AndOptions). */
function tradeResponse(option: BridgeInput, choice: ContractChoice): InputResponse {
  const [feeInput, colonyInput] = optionsOf(option);
  const fees = feeInput === undefined ? [] : optionsOf(feeInput);
  const index = fees.findIndex((candidate) => FEE_TEXT[choice.fee ?? -1]?.(titleOf(candidate)));
  if (index < 0) {
    throw new Error(`trade fee ${choice.fee} not in ${fees.map((candidate) => titleOf(candidate)).join(' | ')}`);
  }
  const colonyName = choice.colony ?? colonyInput?.colonies?.[0]?.name;
  return {type: 'and', responses: [{type: 'or', index, response: {type: 'option'}}, {type: 'colony', colonyName: required(colonyName, 'colony', choice)}]};
}

/** Response for the option chosen in an OrOptions. */
function innerResponse(option: BridgeInput, choice: ContractChoice, chain: ReadonlyArray<ContractChoice>, position: number): InputResponse {
  if (option.type === 'option') {
    return {type: 'option'};
  }
  if (choice.kind === 'menu') {
    if (choice.option === 'CHOAM' && titleOf(option) === choice.name) {
      return menuLeaf(option, choice);
    }
    if (choice.option === 'Trade with a colony tile' && option.type === 'and') {
      return tradeResponse(option, choice);
    }
    switch (option.type) {
    case 'projectCard': {
      if (choice.project !== undefined) {
        return {type: 'projectCard', card: projectCardName(option, choice.project), payment: payment(choice.payment)};
      }
      return {type: 'projectCard', card: required(choice.card, 'card', choice) as CardName, payment: payment(choice.payment)};
    }
    case 'card':
      return {type: 'card', cards: choice.cards ?? []};
    case 'or': {
      // a sub-menu option by name (milestones, awards, CHOAM tabs) or by prefix and suffix (CHOAM tribute)
      const inner = optionsOf(option);
      const index = inner.findIndex((candidate) => {
        const title = titleOf(candidate);
        return choice.name !== undefined && choice.name !== null ? title === choice.name :
          title.startsWith(choice.prefix ?? '') && title.endsWith(choice.suffix ?? '');
      });
      if (index < 0) {
        throw new Error(`bot option ${JSON.stringify(choice)} not in ${inner.map((candidate) => titleOf(candidate)).join(' | ')}`);
      }
      return {type: 'or', index, response: menuLeaf(inner[index], choice)};
    }
    case 'payment':
      return {type: 'payment', payment: payment(choice.payment)};
    case 'amount':
      if (choice.amount !== undefined) {
        return {type: 'amount', amount: choice.amount};
      }
      return responseFor(option, chain, position + 1);
    case 'party':
      if (choice.party !== undefined) {
        return {type: 'party', partyName: choice.party};
      }
      return responseFor(option, chain, position + 1);
    case 'space':
      if (choice.space !== undefined) {
        return {type: 'space', spaceId: choice.space};
      }
      return responseFor(option, chain, position + 1);
    default:
      // e.g. the greenery space inside "Convert plants": the next choice of the chain
      return responseFor(option, chain, position + 1);
    }
  }
  // a card named with the option (alternative Venus board: the wild resource on a card)
  if (option.type === 'card' && Array.isArray(choice.cards)) {
    return {type: 'card', cards: choice.cards};
  }
  return responseFor(option, chain, position + 1);
}
