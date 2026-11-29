import {expect} from 'chai';
import {oldFormatGames, storageSizeText} from '@/client/components/admin/gameStorage';
import {AdminGameSummary} from '@/common/admin/AdminGameSummary';

describe('gameStorage', () => {
  it('formats sizes with one decimal only where it still says something', () => {
    expect(storageSizeText(412_000, 'en')).eq('0.4 MB');
    expect(storageSizeText(37_400_000, 'en')).eq('37 MB');
    expect(storageSizeText(3_420_000_000, 'en')).eq('3.4 GB');
    expect(storageSizeText(3_420_000_000, 'de')).eq('3,4 GB');
  });

  it('lists only local games still stored the old way, in list order', () => {
    const game = (id: string, storage: AdminGameSummary['storage']) => ({id, storage} as AdminGameSummary);
    const games = [game('g1', {bytes: 1, compact: true}), game('g2', {bytes: 2, compact: false}), game('g3', undefined), game('g4', {bytes: 4, compact: false})];
    expect(oldFormatGames(games).map((summary) => summary.id)).deep.eq(['g2', 'g4']);
  });
});
