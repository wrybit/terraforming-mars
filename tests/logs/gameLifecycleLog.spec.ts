import {expect} from 'chai';
import {formatLogDuration, logGameLifecycle} from '../../src/server/logs/gameLifecycleLog';

describe('gameLifecycleLog', () => {
  it('formats durations compactly', () => {
    expect(formatLogDuration(-5)).eq('0s');
    expect(formatLogDuration(42_000)).eq('42s');
    expect(formatLogDuration(7 * 60_000)).eq('7m');
    expect(formatLogDuration(60 * 60_000)).eq('1h');
    expect(formatLogDuration(84 * 60_000)).eq('1h24m');
    expect(formatLogDuration(51 * 3600_000)).eq('2d3h');
  });

  it('writes one key=value line and quotes values with spaces', () => {
    const lines: Array<string> = [];
    const original = console.log;
    console.log = (line: string) => lines.push(line);
    try {
      logGameLifecycle('created', {id: 'g1', board: 'terra cimmeria', clone: undefined, ai: 2});
    } finally {
      console.log = original;
    }
    expect(lines).deep.eq(['[game] created id=g1 board="terra cimmeria" ai=2']);
  });
});
