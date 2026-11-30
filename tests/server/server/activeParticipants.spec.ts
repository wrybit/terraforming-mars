import {expect} from 'chai';
import {GAME_IDLE_LIMIT_MILLISECONDS, activeParticipantCount, clearActiveParticipants, hasGamePageOpen, isActiveParticipant, noteActiveParticipant} from '../../../src/server/server/activeParticipants';
import {PlayerId} from '../../../src/common/Types';

describe('activeParticipants', () => {
  const player = 'p-player' as PlayerId;
  const minute = 60 * 1000;

  beforeEach(() => {
    clearActiveParticipants();
  });

  it('counts a polling player of a recently played game', () => {
    noteActiveParticipant(player, 0, 0);
    expect(activeParticipantCount(minute)).eq(1);
    expect(isActiveParticipant(player, minute)).is.true;
  });

  it('drops a closed page after a few minutes', () => {
    noteActiveParticipant(player, 0, 0);
    expect(activeParticipantCount(4 * minute)).eq(0);
    expect(hasGamePageOpen(player, 4 * minute)).is.false;
  });

  it('does not count an open page once the game rested for over an hour', () => {
    const now = GAME_IDLE_LIMIT_MILLISECONDS + minute;
    noteActiveParticipant(player, 0, now);
    expect(activeParticipantCount(now)).eq(0);
    expect(isActiveParticipant(player, now)).is.false;
    expect(hasGamePageOpen(player, now)).is.true;
  });
});
