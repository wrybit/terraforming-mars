import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import ManualGoalPicker from '@/client/components/create/ManualGoalPicker.vue';
import {CustomMA} from '@/common/ma/CustomMA';
import {Expansion} from '@/common/cards/GameModule';

const NO_EXPANSIONS = {} as Record<Expansion, boolean>;

function mountPicker(customMA: CustomMA, expansions = NO_EXPANSIONS) {
  return mount(ManualGoalPicker, {...globalConfig, props: {modelValue: customMA, expansions}});
}

function lastValue(wrapper: ReturnType<typeof mountPicker>): CustomMA {
  const emitted = wrapper.emitted('update:modelValue');
  expect(emitted).to.not.be.undefined;
  return emitted![emitted!.length - 1][0] as CustomMA;
}

describe('ManualGoalPicker', () => {
  const tharsis: CustomMA = {milestones: ['Terraformer', 'Mayor', 'Gardener', 'Builder', 'Planner'], awards: ['Landlord', 'Scientist', 'Banker', 'Thermalist', 'Miner']};

  it('shows the chosen goals with their counts', () => {
    const wrapper = mountPicker(tharsis);
    expect(wrapper.find('[data-test="manual-goals-count-milestone"]').text()).to.contain('5');
    expect(wrapper.find('[data-test="manual-goal-remove-Mayor"]').exists()).is.true;
  });

  it('removes a goal', async () => {
    const wrapper = mountPicker(tharsis);
    await wrapper.find('[data-test="manual-goal-remove-Mayor"]').trigger('click');
    expect(lastValue(wrapper).milestones).deep.eq(['Terraformer', 'Gardener', 'Builder', 'Planner']);
  });

  it('finds goals that are not chosen yet and adds them', async () => {
    const wrapper = mountPicker(tharsis);
    await wrapper.find('input').setValue('ecolog');
    await wrapper.find('[data-test="manual-goal-add-Ecologist"]').trigger('click');
    expect(lastValue(wrapper).milestones).to.include('Ecologist');
  });

  it('does not offer goals of an expansion that is not in the game', async () => {
    const wrapper = mountPicker(tharsis);
    await wrapper.find('input').setValue('venuphile');
    expect(wrapper.find('[data-test="manual-goal-add-Venuphile"]').exists()).is.false;
    const withVenus = mountPicker(tharsis, {...NO_EXPANSIONS, venus: true});
    await withVenus.find('input').setValue('venuphile');
    expect(withVenus.find('[data-test="manual-goal-add-Venuphile"]').exists()).is.true;
  });

  it('allows no more than 8 of a kind', async () => {
    const eight: CustomMA = {...tharsis, milestones: [...tharsis.milestones, 'Generalist', 'Specialist', 'Ecologist']};
    const wrapper = mountPicker(eight);
    await wrapper.find('input').setValue('tycoon');
    expect(wrapper.find('[data-test="manual-goal-add-Tycoon"]').attributes('disabled')).to.not.be.undefined;
  });
});
