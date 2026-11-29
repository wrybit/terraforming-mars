import {expect} from 'chai';
import {ConvertHeat} from '../../../../src/server/cards/base/standardActions/ConvertHeat';
import {Phase} from '../../../../src/common/Phase';
import {churn, setTemperature} from '../../../TestingUtils';
import {TestPlayer} from '../../../TestPlayer';
import {PoliticalAgendas} from '../../../../src/server/turmoil/PoliticalAgendas';
import {Reds} from '../../../../src/server/turmoil/parties/Reds';
import {MAX_TEMPERATURE} from '../../../../src/common/constants';
import {testGame} from '../../../TestGame';
import {IGame} from '../../../../src/server/IGame';
import {cast} from '../../../../src/common/utils/utils';

describe('ConvertHeat', () => {
  let card: ConvertHeat;
  let player: TestPlayer;
  let game: IGame;

  beforeEach(() => {
    card = new ConvertHeat();
    [game, player] = testGame(2, {turmoilExtension: true});
  });

  it('Can not act without heat', () => {
    expect(card.canAct(player)).eq(false);
    player.heat = 7;
    expect(card.canAct(player)).eq(false);
  });

  it('Can not act with reds', () => {
    player.heat = 8;
    game.phase = Phase.ACTION;
    game.turmoil!.rulingParty = new Reds();
    PoliticalAgendas.setNextAgenda(game.turmoil!, game);
    expect(card.canAct(player)).eq(false);
    player.megaCredits = 2;
    expect(card.canAct(player)).eq(false);
    player.megaCredits = 3;
    expect(card.canAct(player)).eq(true);
  });

  it('Should play', () => {
    player.heat = 8;
    expect(card.canAct(player)).eq(true);
    expect(churn(card.action(player), player)).eq(undefined);
    expect(game.getTemperature()).eq(-28);
  });

  it('Spending heat when the global parameter is at its goal is a valid stall action', () => {
    player.heat = 8;

    expect(card.canAct(player)).eq(true);

    setTemperature(game, MAX_TEMPERATURE);

    expect(player.terraformRating).eq(20);
    expect(card.canAct(player)).eq(true);

    cast(card.action(player), undefined);

    expect(game.getTemperature()).eq(MAX_TEMPERATURE);
    expect(player.heat).eq(0);
    expect(player.terraformRating).eq(20);
  });

  it('does not spend heat if the action became unaffordable after it was offered', () => {
    player.heat = 8;
    expect(card.canAct(player)).eq(true);
    player.heat = 1;
    expect(card.action(player)).is.undefined;
    expect(player.heat).eq(1);
    expect(game.getTemperature()).eq(-30);
  });

  it('refuses the menu choice once the heat is gone, and keeps the menu open', () => {
    game.phase = Phase.ACTION;
    player.heat = 8;
    const menu = player.getActions();
    player.setWaitingFor(menu);
    player.heat = 1;
    const index = menu.options.findIndex((option) => option.title === 'Convert 8 heat into temperature');
    expect(() => player.process({type: 'or', index, response: {type: 'option'}})).to.throw(/no longer possible/);
    expect(player.heat).eq(1);
    expect(game.getTemperature()).eq(-30);
    expect(player.getWaitingFor()).eq(menu);
  });

  it('canAct adds maxtemp warning at MAX_TEMPERATURE', () => {
    player.heat = 8;
    setTemperature(game, MAX_TEMPERATURE);

    expect(card.warnings.has('maxtemp')).is.false;
    expect(card.canAct(player)).eq(true);
    expect(card.warnings.has('maxtemp')).is.true;
  });
});
