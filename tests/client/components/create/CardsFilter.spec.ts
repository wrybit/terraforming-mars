import {shallowMount} from '@vue/test-utils';
import {globalConfig} from '../getLocalVue';
import {expect} from 'chai';
import CardsFilter from '@/client/components/create/CardsFilter.vue';
import {CardName} from '@/common/cards/CardName';
import {setTranslationsForTest} from '@/client/directives/i18n';
import {PreferencesManager} from '@/client/utils/PreferencesManager';

describe('CardsFilter', () => {
  it('deep watcher detects array mutation', async () => {
    const wrapper = shallowMount(CardsFilter, {...globalConfig, props: {title: 'title', hint: 'hint'}, attachTo: document.body});
    wrapper.vm.addCard(CardName.ACQUIRED_COMPANY);
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    wrapper.vm.addCard(CardName.ADAPTED_LICHEN);
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    const emitted = wrapper.emitted('cards-list-changed');
    expect(emitted).to.not.be.undefined;
    expect(emitted!.length).to.be.greaterThanOrEqual(2);
  });

  it('emits', async () => {
    const wrapper = shallowMount(CardsFilter, {...globalConfig, props: {title: 'title', hint: 'hint'}, attachTo: document.body});
    wrapper.vm.addCard(CardName.ACQUIRED_COMPANY);

    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    const emitted = wrapper.emitted('cards-list-changed');
    expect(emitted).to.not.be.undefined;
    const [val] = emitted!;
    expect(val).deep.eq([[CardName.ACQUIRED_COMPANY]]);
  });

  it('finds cards by their translated name', async () => {
    PreferencesManager.INSTANCE.set('lang', 'de');
    setTranslationsForTest({[CardName.ECOLOGICAL_ZONE]: 'Ökologische Zone'});
    try {
      const wrapper = shallowMount(CardsFilter, {...globalConfig, props: {title: 'title', hint: 'hint'}, attachTo: document.body});
      wrapper.vm.searchTerm = 'ökolog';
      await wrapper.vm.$nextTick();
      expect(wrapper.vm.searchMatches).to.include(CardName.ECOLOGICAL_ZONE);
      wrapper.vm.searchTerm = 'ecological z';
      await wrapper.vm.$nextTick();
      expect(wrapper.vm.searchMatches).to.include(CardName.ECOLOGICAL_ZONE);
    } finally {
      setTranslationsForTest(undefined);
      localStorage.removeItem('lang');
      PreferencesManager.resetForTest();
    }
  });
});
