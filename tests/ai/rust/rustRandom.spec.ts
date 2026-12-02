import {expect} from 'chai';
import {recordRandom, takeRandom} from '../../../src/server/ai/rust/rustRandom';
import {Deck} from '../../../src/server/cards/Deck';
import {SeededRandom, StrongRandom} from '../../../src/common/utils/Random';
import {GlobalEventDeck, getGlobalEventByName} from '../../../src/server/turmoil/globalEvents/GlobalEventDealer';
import {GlobalEventName} from '../../../src/common/turmoil/globalEvents/GlobalEventName';
import {Birds} from '../../../src/server/cards/base/Birds';
import {Tardigrades} from '../../../src/server/cards/base/Tardigrades';
import {newPrivilege} from '../../../src/server/dune/Privilege';

describe('rustRandom', () => {
  for (const [name, newRandom] of [
    ['StrongRandom', () => StrongRandom.newInstance([1, 2, 3, 4])],
    ['SeededRandom', () => new SeededRandom(0.5)],
  ] as const) {
    it(`records a reshuffled project pile of a game on ${name}`, () => {
      const rng = newRandom();
      const record = recordRandom(rng);
      Deck.shuffle([new Birds(), new Tardigrades()], rng);
      expect(takeRandom(record).shuffles?.[0]).to.have.members(['Birds', 'Tardigrades']);
    });
  }

  it('records reshuffled global events apart from the project piles', () => {
    const rng = StrongRandom.newInstance([5, 6, 7, 8]);
    const record = recordRandom(rng);
    Deck.shuffle([GlobalEventName.SPONSORED_PROJECTS, GlobalEventName.ECO_SABOTAGE].map((event) => getGlobalEventByName(event)), rng);
    const taken = takeRandom(record);
    expect(taken.shuffles).is.undefined;
    expect(taken.eventShuffles?.[0]).to.have.members([GlobalEventName.SPONSORED_PROJECTS, GlobalEventName.ECO_SABOTAGE]);
    expect(takeRandom(record).eventShuffles).is.undefined;
  });

  it('records a reshuffle of the global event deck in the order the events are drawn', () => {
    const rng = StrongRandom.newInstance([9, 10, 11, 12]);
    const record = recordRandom(rng);
    const discards = [GlobalEventName.SPONSORED_PROJECTS, GlobalEventName.ECO_SABOTAGE, GlobalEventName.PANDEMIC]
      .map((event) => getGlobalEventByName(event)!);
    const deck = new GlobalEventDeck([], discards, rng);
    const drawn = deck.draw({log: () => {}});
    const [pile] = takeRandom(record).eventShuffles ?? [];
    expect(pile).has.length(3);
    // The Rust bot takes the pile as is and draws from its end, like the TS deck
    expect(drawn?.name).eq(pile[2]);
    expect(deck.drawPile.map((event) => event.name)).deep.eq(pile.slice(0, 2));
  });

  for (const [name, newRandom] of [
    ['StrongRandom', () => StrongRandom.newInstance([9, 10, 11, 12])],
    ['SeededRandom', () => new SeededRandom(0.75)],
  ] as const) {
    it(`records the Dune draws of a game on ${name}, so the Rust game draws the same`, () => {
      const rng = newRandom();
      const record = recordRandom(rng);
      newPrivilege(4, rng);
      expect(takeRandom(record).random).to.have.length(1);
    });
  }
});
