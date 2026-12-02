import {shallowMount} from '@vue/test-utils';
import {OrOptionsModel} from '@/common/models/PlayerInputModel';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import MobilePlayerHome from '@/client/components/mobile/MobilePlayerHome.vue';
import {fakePlayerViewModel} from '../testHelpers';
import {useFakeLocalStorage} from '../FakeLocalStorage';

describe('MobilePlayerHome', () => {
  useFakeLocalStorage();

  function mountHome(playerView = fakePlayerViewModel()) {
    return shallowMount(MobilePlayerHome, {
      ...globalConfig,
      // Render the footer bar for real: the tests click its entries
      global: {...globalConfig.global, stubs: {...globalConfig.global.stubs, MobileNav: false}},
      props: {playerView},
    });
  }

  it('mounts with navigation and Mars as first screen when not acting', () => {
    const wrapper = mountHome();
    expect(wrapper.find('.mb-nav').exists()).to.be.true;
    expect(wrapper.findAll('.mb-nav-item')).to.have.length(5);
    expect(wrapper.classes()).to.include('mb-home--mars');
  });

  it('switches screens from the navigation', async () => {
    const wrapper = mountHome();
    await wrapper.find('.mb-nav-item--log').trigger('click');
    expect(wrapper.classes()).to.include('mb-home--log');
  });

  it('opens the sheet with the waiting players when it is not the own turn', async () => {
    const wrapper = mountHome();
    await wrapper.find('.mb-nav-item--turn').trigger('click');
    expect(wrapper.classes()).to.not.include('mb-home--turn');
    expect((wrapper.vm as unknown as {sheetOpen: boolean}).sheetOpen).to.be.true;
  });

  // After the initial selection is confirmed, the turn screen shows the own selection instead of the waiting sheet
  it('shows the own initial selection instead of the sheet once the setup is confirmed', async () => {
    const playerView = fakePlayerViewModel();
    playerView.pickedCorporationCard = [{name: 'Tharsis Republic'} as typeof playerView.pickedCorporationCard[number]];
    const wrapper = mountHome(playerView);
    await wrapper.find('.mb-nav-item--turn').trigger('click');
    expect(wrapper.classes()).to.include('mb-home--turn');
    expect((wrapper.vm as unknown as {sheetOpen: boolean}).sheetOpen).to.be.false;
    // Nothing to confirm: navigation stays, no task bar
    expect(wrapper.find('.mb-nav').exists()).to.be.true;
    expect(wrapper.find('.mb-taskbar').exists()).to.be.false;
  });

  // Server updates arrive in place (App.vue no longer remounts the view)
  it('keeps the chosen screen when the player view updates in place', async () => {
    const playerView = fakePlayerViewModel();
    const wrapper = mountHome(playerView);
    await wrapper.find('.mb-nav-item--log').trigger('click');

    await wrapper.setProps({playerView: {...playerView}});

    expect(wrapper.classes()).to.include('mb-home--log');
  });

  it('opens the action menu sheet when an update brings the own turn', async () => {
    const playerView = fakePlayerViewModel();
    const wrapper = mountHome(playerView);
    expect((wrapper.vm as unknown as {sheetOpen: boolean}).sheetOpen).to.be.false;

    await wrapper.setProps({playerView: {...playerView, waitingFor: {type: 'or', title: 'Take your first action', buttonLabel: 'Take action', options: [{type: 'option', title: 'Pass for this generation', buttonLabel: 'Pass'}]} as OrOptionsModel}});

    expect((wrapper.vm as unknown as {sheetOpen: boolean}).sheetOpen).to.be.true;
    // The menu opens as a sheet over the current screen, not as the turn screen
    expect(wrapper.classes()).to.not.include('mb-home--turn');
  });

  // Quick peek from a task: the task bar carries the peek buttons, the navigation must not appear on top of it
  it('shows the task bar with peek buttons in a task and opens the peek sheet over it', async () => {
    const playerView = fakePlayerViewModel();
    playerView.thisPlayer.tableau = [{name: 'Ecoline'} as typeof playerView.thisPlayer.tableau[number]];
    playerView.waitingFor = {type: 'card', title: 'Select a card', buttonLabel: 'Play', cards: [], min: 1, max: 1,
      showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false};
    const wrapper = mountHome(playerView);

    expect(wrapper.classes()).to.include('mb-home--turn');
    expect(wrapper.find('.mb-taskbar').exists()).to.be.true;
    expect(wrapper.find('.mb-nav').exists()).to.be.false;
    expect(wrapper.findAll('.mb-peek-button')).to.have.length(2);

    await wrapper.find('.mb-peek-button--players').trigger('click');
    expect((wrapper.vm as unknown as {peek: string}).peek).to.eq('players');
    expect(wrapper.find('.mb-peek-backdrop').exists()).to.be.true;
    // The task stays the current screen behind the sheet
    expect(wrapper.classes()).to.include('mb-home--turn');
    expect(wrapper.find('.mb-nav').exists()).to.be.false;
  });
});
