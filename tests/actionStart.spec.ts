import {expect} from 'chai';
import {testGame} from './TestGame';
import {TestPlayer} from './TestPlayer';
import {IGame} from '../src/server/IGame';
import {Phase} from '../src/common/Phase';
import {canCancelAction, cancellableActionStart, rememberActionStart, revealsHiddenInformation} from '../src/server/actionStart';
import {SelectOption} from '../src/server/inputs/SelectOption';
import {Game} from '../src/server/Game';
import {SeededRandom} from '../src/common/utils/Random';

describe('actionStart', () => {
  let game: IGame;
  let player: TestPlayer;
  let other: TestPlayer;

  beforeEach(() => {
    [game, player, other] = testGame(2);
    game.phase = Phase.ACTION;
    game.activePlayer = player;
    player.megaCredits = 30;
    rememberActionStart(player);
    // The action menu is shown, then the player starts an action (e.g. pays for the city standard project)
    game.inputsThisRound += 2;
    player.megaCredits -= 25;
    player.setWaitingFor(new SelectOption('Select space for city tile'));
  });

  it('can cancel a paid plan and returns the payment', () => {
    expect(canCancelAction(player)).is.true;
    const restored = Game.deserialize(cancellableActionStart(player)!);
    expect(restored.getPlayerById(player.id).megaCredits).eq(30);
  });

  it('not before the action has started', () => {
    rememberActionStart(player);
    expect(canCancelAction(player)).is.false;
  });

  it('not once a card was drawn', () => {
    player.drawCard();
    expect(canCancelAction(player)).is.false;
  });

  it('not once another player was affected', () => {
    other.plants += 2;
    expect(canCancelAction(player)).is.false;
  });

  it('only for the active player', () => {
    expect(canCancelAction(other)).is.false;
  });

  it('not once a random number was drawn (128-bit generator)', () => {
    game.rng.next();
    expect(canCancelAction(player)).is.false;
  });
});

describe('revealsHiddenInformation', () => {
  it('sees a random draw of the 128-bit generator between two saves', () => {
    const [game] = testGame(2);
    const earlier = game.serialize();
    game.rng.next();
    expect(revealsHiddenInformation(earlier, game.serialize())).is.true;
  });

  it('treats a save from before the 128-bit generator like the same state today (undo across the update)', () => {
    const players = [TestPlayer.BLUE.newPlayer(), TestPlayer.RED.newPlayer()];
    const game = Game.newInstance('gundo', players, players[0], 'sundo', {turmoilExtension: true}, new SeededRandom(0.25));
    const current = game.serialize();
    const legacy = JSON.parse(JSON.stringify(current));
    delete legacy.rng;
    legacy.seed = 0.25;
    legacy.currentSeed = (game.rng as SeededRandom).current;
    const dealer = legacy.turmoil.globalEventDealer;
    legacy.turmoil.globalEventDealer = {deck: dealer.drawPile, discarded: dealer.discardPile};
    expect(revealsHiddenInformation(legacy, current)).is.false;
    game.turmoil!.globalEventDealer.draw(game);
    expect(revealsHiddenInformation(legacy, game.serialize())).is.true;
  });
});
