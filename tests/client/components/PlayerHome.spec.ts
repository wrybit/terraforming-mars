import {shallowMount} from '@vue/test-utils';
import {defineComponent} from 'vue';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import PlayerHome from '@/client/components/PlayerHome.vue';
import {fakePlayerViewModel} from './testHelpers';
import {useFakeLocalStorage} from './FakeLocalStorage';
import raw_settings from '@/genfiles/settings.json';

describe('PlayerHome', () => {
  useFakeLocalStorage();

  it('mounts without errors', () => {
    const wrapper = shallowMount(PlayerHome, {
      ...globalConfig,
      parentComponent: defineComponent({
        methods: {
          getVisibilityState: () => true,
          setVisibilityState: () => {},
        },
      }),
      props: {
        playerView: fakePlayerViewModel(),
        settings: raw_settings,
      },
    });
    expect(wrapper.exists()).to.be.true;
  });
});
