import {expect} from 'chai';
import {DEFAULT_GAME_OPTIONS, GameOptions} from '../../../src/server/game/GameOptions';
import {BoardName} from '../../../src/common/boards/BoardName';
import {RandomMAOptionType} from '../../../src/common/ma/RandomMAOptionType';
import {banRustUnknownCards, rustOptionsText, setupOf} from '../../../src/server/ai/rust/rustSetup';
import {CardName} from '../../../src/common/cards/CardName';
import {Game} from '../../../src/server/Game';
import {TestPlayer} from '../../TestPlayer';

function options(changes: Partial<GameOptions>): GameOptions {
  return {...DEFAULT_GAME_OPTIONS, preludeExtension: true, draftVariant: true, ...changes};
}

describe('rustOptionsText', () => {
  it('writes the default setup as an empty text', () => {
    expect(rustOptionsText(options({}), 2)).deep.eq({text: ''});
  });

  it('writes board, players and expansions as Rust flags', () => {
    const result = rustOptionsText(options({boardName: BoardName.HELLAS, venusNextExtension: true, solarPhaseOption: true,
      coloniesExtension: true, turmoilExtension: true, draftVariant: false, randomMA: RandomMAOptionType.LIMITED}), 3);
    expect(result).deep.eq({text: 'board=hellas,players=3,nodraft,venus,wgt,colonies,turmoil,randomma'});
  });

  it('plays the base game without Corporate Era once the bot reports it (nocorpera), refuses it otherwise', () => {
    expect(rustOptionsText(options({corporateEra: false}), 2, ['noCorporateEra'])).deep.eq({text: 'nocorpera'});
    expect(rustOptionsText(options({corporateEra: false}), 2, [])).deep.eq({unsupported: 'without corporate era'});
  });

  it('names the TS board names of the Rust board files', () => {
    expect(rustOptionsText(options({boardName: BoardName.AMAZONIS}), 2)).deep.eq({text: 'board=amazonis-p'});
    expect(rustOptionsText(options({boardName: BoardName.AMAZONIS_PLANITIA}), 2)).deep.eq({text: 'board=amazonis-planitia'});
  });

  it('refuses expansions the Rust AI does not know', () => {
    expect(rustOptionsText(options({aresExtension: true}), 2)).deep.eq({unsupported: 'aresExtension'});
    expect(rustOptionsText(options({moonExpansion: true}), 2)).deep.eq({unsupported: 'moonExpansion'});
    expect(rustOptionsText(options({bannedCards: [CardName.ALGAE]}), 2, [], ['corpera'])).deep.eq({text: ''});
    expect(rustOptionsText(options({customCorporationsList: [CardName.CREDICOR]}), 2, [], ['corpera'])).deep.eq({text: ''});
    expect(rustOptionsText(options({customCorporationsList: [CardName.APHRODITE]}), 2, [], ['corpera']))
      .deep.eq({unsupported: 'cards the AI does not know in customCorporations'});
  });

  it('needs Head Start out of the piles once promo and prelude cards are in play', () => {
    const promo = options({promoCardsOption: true});
    expect(rustOptionsText(promo, 2, [], ['corpera', 'prelude', 'promo'])).deep.eq({unsupported: 'cards the AI does not know: Head Start'});
    banRustUnknownCards(promo);
    expect(promo.bannedCards).deep.eq([CardName.HEAD_START]);
    expect(rustOptionsText(promo, 2, [], ['corpera', 'prelude', 'promo'])).deep.eq({text: 'promo'});
    // Without promo cards Head Start is never dealt
    expect(rustOptionsText(options({}), 2, [], ['corpera', 'prelude', 'promo'])).deep.eq({text: ''});
  });

  it('refuses Head Start in a custom prelude list, which the banned cards do not reach', () => {
    const custom = options({promoCardsOption: true, customPreludes: [CardName.HEAD_START, CardName.DONATION]});
    banRustUnknownCards(custom);
    expect(rustOptionsText(custom, 2, [], ['corpera', 'prelude', 'promo'])).deep.eq({unsupported: 'cards the AI does not know in customPreludes'});
  });
});

describe('setupOf', () => {
  it('names the first player TS drew, so the Rust game starts with the same seat', () => {
    const players = [TestPlayer.BLUE.newPlayer(), TestPlayer.ORANGE.newPlayer()];
    const game = Game.newInstance('game-first-player', players, players[1], 'spectator-first-player');
    expect(setupOf(game, '', []).firstPlayer).eq(1);
  });

  it('names the game, so the bot writes its decision log to <gameId>.jsonl', () => {
    const players = [TestPlayer.BLUE.newPlayer(), TestPlayer.ORANGE.newPlayer()];
    const game = Game.newInstance('game-decision-log', players, players[0], 'spectator-decision-log');
    expect(setupOf(game, '', []).gameId).eq('game-decision-log');
  });

  it('hands over the global event pile in draw order (GlobalEventDeck draws from the end)', () => {
    const players = [TestPlayer.BLUE.newPlayer(), TestPlayer.ORANGE.newPlayer()];
    const game = Game.newInstance('game-turmoil-pile', players, players[0], 'spectator-turmoil-pile', {turmoilExtension: true});
    const turmoil = setupOf(game, '', []).turmoil as {deck: Array<string>};
    const pile = game.turmoil!.globalEventDealer.deck.drawPile.map((event) => event.name);
    expect(turmoil.deck).deep.eq(pile);
    expect(turmoil.deck.length).is.greaterThan(0);
    expect(turmoil.deck[turmoil.deck.length - 1]).eq(game.turmoil!.globalEventDealer.draw(game)?.name);
  });
});
