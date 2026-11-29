import {expect} from 'chai';
import {applyPatch, decodeSaves, diffValue, SaveEncoder} from '../../src/common/trainingShare/trainingExportSaves';
import {testGame} from '../TestGame';

function json(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value));
}

describe('trainingExportSaves', () => {
  it('rebuilds every save of a game exactly', () => {
    const [game, player] = testGame(2);
    const states: Array<Record<string, unknown>> = [];
    for (let move = 0; move < 12; move++) {
      player.megaCredits += move;
      game.log('Move ${0}', (builder) => builder.number(move));
      if (move % 3 === 0) {
        player.cardsInHand.pop();
      }
      states.push(json(game.serialize()));
    }
    const finalLog = states[states.length - 1].gameLog as Array<unknown>;
    const encoder = new SaveEncoder(finalLog);
    const saves = json(states.map((state, index) => encoder.encode(index, state))) as unknown as Array<unknown>;

    const decoded = [...decodeSaves(saves, finalLog)];
    expect(decoded.map((save) => save.game)).deep.eq(states);
    expect(decoded.map((save) => save.saveId)).deep.eq(states.map((_, index) => index));
    // Only the first save is complete, no save repeats the log
    expect(JSON.stringify(saves.slice(1)).length).lessThan(JSON.stringify(states[0]).length);
    expect(JSON.stringify(saves)).not.to.include('Move ${0}');
  });

  it('keeps an own log for a save whose log is not the start of the final one', () => {
    const encoder = new SaveEncoder(['a', 'b']);
    const first = encoder.encode(0, {id: 'g', gameLog: ['a']});
    const second = encoder.encode(1, {id: 'g', gameLog: ['x']});
    expect(first.logLength).eq(1);
    expect(second.gameLog).deep.eq(['x']);
    expect([...decodeSaves([first, second], ['a', 'b'])].map((save) => save.game.gameLog)).deep.eq([['a'], ['x']]);
  });

  it('diffs objects and lists both ways', () => {
    const pairs: Array<[unknown, unknown]> = [
      [{a: 1, b: [1, 2, 3, 4]}, {a: 1, b: [1, 2, 9, 4, 5]}],
      [{a: 1, b: 2}, {b: 3, c: {d: true}}],
      [[1, 2, 3, 4, 5], [1, 2]],
      [[1, 2, 3], [3, 1, 2]],
      [{a: null}, {a: [null]}],
    ];
    for (const [before, after] of pairs) {
      expect(applyPatch(before, diffValue(before, after) ?? {o: {}}), JSON.stringify(after)).deep.eq(after);
    }
    expect(diffValue({a: [1, {b: 2}]}, {a: [1, {b: 2}]})).is.undefined;
  });

  it('refuses changes that do not fit or would touch prototypes', () => {
    const bad: Array<[unknown, unknown]> = [
      [{}, JSON.parse('{"o": {"__proto__": {"r": {"polluted": true}}}}')],
      [{}, {o: {a: {o: {}}}}],
      [[1], {a: {'2': {r: 3}}, l: 3}],
      [[1], {a: {}, l: 3}],
      [[1], {a: {}, l: -1}],
      [{a: 1}, {a: {}, l: 0}],
      [{}, 'r'],
      [{}, {}],
    ];
    for (const [before, patch] of bad) {
      expect(() => applyPatch(before, patch), JSON.stringify(patch)).to.throw();
    }
    expect(({} as Record<string, unknown>).polluted).is.undefined;
    expect(() => [...decodeSaves([{saveId: 0, game: {}, logLength: 5}], [])]).to.throw('no valid log');
    expect(() => [...decodeSaves([{saveId: 0, game: {}, logLength: 0}, {saveId: 1}], [])]).to.throw();
  });
});
