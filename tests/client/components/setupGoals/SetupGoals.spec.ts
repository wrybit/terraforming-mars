import {expect} from 'chai';
import {mount} from '@vue/test-utils';
import {globalConfig} from '../getLocalVue';
import SetupGoals from '@/client/components/setupGoals/SetupGoals.vue';
import {ClaimedMilestoneModel} from '@/common/models/ClaimedMilestoneModel';
import {FundedAwardModel} from '@/common/models/FundedAwardModel';
import {CardName} from '@/common/cards/CardName';

describe('SetupGoals', () => {
  const milestones: Array<ClaimedMilestoneModel> = [
    {name: 'Builder', playerName: undefined, color: undefined, threshold: 8, scores: []},
    {name: 'Mayor', playerName: undefined, color: undefined, threshold: 3, scores: []},
  ];
  const awards: Array<FundedAwardModel> = [
    {name: 'Banker', playerName: undefined, color: undefined, scores: []},
  ];

  function mountGoals(layout: 'panel' | 'list' = 'panel') {
    return mount(SetupGoals, {
      ...globalConfig,
      props: {milestones, awards, cards: [{name: CardName.MARS_UNIVERSITY}, {name: CardName.ALGAE}], layout},
    });
  }

  it('shows every goal with its threshold', () => {
    const wrapper = mountGoals();

    expect(wrapper.findAll('.setup-goal')).has.length(3);
    expect(wrapper.find('[data-test="setup-goal-Builder"] .setup-goal-threshold').text()).eq('8');
    expect(wrapper.find('[data-test="setup-goal-Banker"] .setup-goal-threshold').exists()).is.false;
    expect(wrapper.find('.setup-goals-head').exists()).is.true;
  });

  it('opens the detail card with the fitting starting cards on tap', async () => {
    const wrapper = mountGoals();

    expect(wrapper.find('.setup-goal-detail').exists()).is.false;
    await wrapper.find('[data-test="setup-goal-Builder"]').trigger('click');

    const detail = wrapper.find('[data-test="setup-goal-detail-Builder"]');
    expect(detail.exists()).is.true;
    expect(detail.find('.setup-goal-detail-fits').text()).contains(CardName.MARS_UNIVERSITY);
    expect(detail.find('.setup-goal-detail-fits').text()).not.contains(CardName.ALGAE);

    await wrapper.find('[data-test="setup-goal-Builder"]').trigger('click');
    expect(wrapper.find('.setup-goal-detail').exists()).is.false;
  });

  it('names no fitting cards for goals without a simple match', async () => {
    const wrapper = mountGoals();

    await wrapper.find('[data-test="setup-goal-Mayor"]').trigger('click');

    expect(wrapper.find('[data-test="setup-goal-detail-Mayor"] .setup-goal-detail-fits').exists()).is.false;
  });

  it('leaves out the panel head in the phone list', () => {
    const wrapper = mountGoals('list');

    expect(wrapper.find('.setup-goals--list').exists()).is.true;
    expect(wrapper.find('.setup-goals-head').exists()).is.false;
  });
});
