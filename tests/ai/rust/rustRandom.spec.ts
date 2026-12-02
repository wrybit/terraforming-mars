import {expect} from 'chai';
import {recordRandom, takeRandom} from '../../../src/server/ai/rust/rustRandom';
import {Deck} from '../../../src/server/cards/Deck';
import {SeededRandom, StrongRandom} from '../../../src/common/utils/Random';
import {getGlobalEventByName} from '../../../src/server/turmoil/globalEvents/GlobalEventDealer';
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

  it('leaves reshuffled global events out: they are no project pile of the Rust game', () => {
    const rng = StrongRandom.newInstance([5, 6, 7, 8]);
    const record = recordRandom(rng);
    Deck.shuffle([GlobalEventName.SPONSORED_PROJECTS, GlobalEventName.ECO_SABOTAGE].map((event) => getGlobalEventByName(event)), rng);
    expect(takeRandom(record).shuffles).is.undefined;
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
