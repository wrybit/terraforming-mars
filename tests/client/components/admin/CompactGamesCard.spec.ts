import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import CompactGamesCard from '@/client/components/admin/CompactGamesCard.vue';

describe('CompactGamesCard', () => {
  function mountCard(state: 'idle' | 'running' | 'stopping', error = '') {
    return mount(CompactGamesCard, {...globalConfig, props: {count: 3, sizeText: '1.2 GB', state, error}});
  }

  it('names how many games and how much space, the button starts and stops', async () => {
    const idle = mountCard('idle');
    expect(idle.text()).contains('3 games in the old format: 1.2 GB');
    await idle.find('button').trigger('click');
    expect(idle.emitted('start')).has.length(1);

    const running = mountCard('running');
    expect(running.find('button').text()).eq('Stop');
    await running.find('button').trigger('click');
    expect(running.emitted('stop')).has.length(1);

    expect(mountCard('stopping').find('button').attributes('disabled')).is.not.undefined;
  });

  it('shows why a conversion stopped', () => {
    expect(mountCard('idle', 'Could not convert g1: busy').text()).contains('Could not convert g1: busy');
  });
});
