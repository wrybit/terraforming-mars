import {expect} from 'chai';
import {ContractChoice, responseFor} from '../../../src/server/ai/rust/rustContract';
import {BridgeInput} from '../../../src/server/ai/rust/rustSteps';
import {CardName} from '../../../src/common/cards/CardName';
import {InputResponse, OrOptionsResponse, SelectPaymentResponse, SelectProjectCardToPlayResponse} from '../../../src/common/inputs/InputResponse';

function as<T extends InputResponse>(response: InputResponse, type: T['type']): T {
  expect(response.type).eq(type);
  return response as T;
}

describe('rustContract', () => {
  const buyChain: Array<ContractChoice> = [
    {kind: 'cards', cards: [CardName.PETS, CardName.INSECTS]},
    {kind: 'payment', payment: {megacredits: 3, heat: 3}},
  ];

  it('answers the card question of buying cards with the cards', () => {
    expect(responseFor({type: 'card', title: 'Select card(s) to buy'}, buyChain)).deep.eq({type: 'card', cards: ['Pets', 'Insects']});
  });

  it('answers the payment question of buying cards with the payment, not the cards', () => {
    const response = as<SelectPaymentResponse>(responseFor({type: 'payment', title: 'Select how to spend 6 M€ for 2 cards'}, buyChain), 'payment');
    expect(response.payment.megacredits).eq(3);
    expect(response.payment.heat).eq(3);
  });

  it('puts the wild resource of the alternative Venus board on the card the bot names', () => {
    const wild: BridgeInput = {type: 'or', title: 'Choose your wild resource bonus.', options: [
      {type: 'card', title: 'Add resource to card'}, {type: 'and', title: 'Gain 1 resource(s) for your Venus track bonus.', options: []}]};
    expect(responseFor(wild, [{kind: 'index', index: 0, cards: [CardName.BIRDS]}])).deep.eq({type: 'or', index: 0, response: {type: 'card', cards: ['Birds']}});
  });

  it('answers parts the bot decides one after the other but TS asks together (Focused Organization)', () => {
    const input: BridgeInput = {type: 'and', title: '', options: [{type: 'resource', title: 'Gain'}, {type: 'card', title: 'Discard'}]};
    const chain: Array<ContractChoice> = [{kind: 'cards', cards: [CardName.PETS]}, {kind: 'resource', resource: 'plants'}];
    expect(responseFor(input, chain)).deep.eq({type: 'and', responses: [{type: 'resource', resource: 'plants'}, {type: 'card', cards: ['Pets']}]});
  });

  it('pays an M€-only payment inside an option the bot answered without a payment step (St. Joseph of Cupertino Mission)', () => {
    const offer: BridgeInput = {type: 'or', title: 'Select one option', options: [{type: 'payment', title: 'Pay 2 M€ to draw a card', amount: 2}, {type: 'option', title: 'Do not buy a card'}]};
    const response = as<OrOptionsResponse>(responseFor(offer, [{kind: 'index', index: 0}]), 'or');
    expect(response.index).eq(0);
    expect(as<SelectPaymentResponse>(response.response, 'payment').payment.megacredits).eq(2);
  });

  it('finds the standard project the bot names with :SP in the TS list (Established Methods)', () => {
    const input: BridgeInput = {type: 'projectCard', title: 'Select your first standard project', cards: [{name: CardName.CITY_STANDARD_PROJECT}, {name: CardName.GREENERY_STANDARD_PROJECT}]};
    expect(as<SelectProjectCardToPlayResponse>(responseFor(input, [{kind: 'projectCard', card: 'City:SP', payment: {megacredits: 25}}]), 'projectCard').card).eq('City');
  });

  it('pays M€ when the chain goes on with other choices but has no payment (St. Joseph, several cathedral offers)', () => {
    const offer: BridgeInput = {type: 'or', title: 'Select one option', options: [{type: 'payment', title: 'Pay 2 M€ to draw a card', amount: 2}, {type: 'option', title: 'Do not buy a card'}]};
    const response = as<OrOptionsResponse>(responseFor(offer, [{kind: 'index', index: 0, color: 'blue'}, {kind: 'index', index: 0, color: 'blue'}]), 'or');
    expect(as<SelectPaymentResponse>(response.response, 'payment').payment.megacredits).eq(2);
  });

  it('names the field the bot left out instead of sending an incomplete answer', () => {
    expect(() => responseFor({type: 'space', title: 'Select space for ocean tile'}, [{kind: 'space'}])).to.throw('has no space');
  });
});
