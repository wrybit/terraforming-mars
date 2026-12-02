import {shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from './getLocalVue';
import SelectCard from '@/client/components/SelectCard.vue';
import {fakePlayerViewModel} from './testHelpers';
import {CardName} from '@/common/cards/CardName';

describe('SelectCard', () => {
  it('mounts without errors', () => {
    const wrapper = shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Select a card',
          buttonLabel: 'Save',
          type: 'card',
          cards: [],
          max: 1,
          min: 1,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: false,
          showOwner: false,
          showSelectAll: false,
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
    expect(wrapper.exists()).to.be.true;
  });

  // Button disabled while fewer cards are selected than required
  function mountWithMin(min: number) {
    return shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Select a card',
          buttonLabel: 'Save',
          type: 'card',
          cards: [{name: CardName.ANTS}, {name: CardName.BIRDS}],
          max: 1,
          min,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: false,
          showOwner: false,
          showSelectAll: false,
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
  }

  it('disables the save button until the required card is selected', async () => {
    const wrapper = mountWithMin(1);
    // First button = main button ("Select all" is off here)
    const saveButton = () => wrapper.findAllComponents({name: 'AppButton'})[0];
    expect(saveButton().props('disabled')).to.be.true;
    await wrapper.setData({cards: {name: CardName.ANTS}});
    expect(saveButton().props('disabled')).to.be.false;
  });

  it('offers a separate "none" button instead of "Save 0" when no card is required', async () => {
    const wrapper = mountWithMin(0);
    const buttons = () => wrapper.findAllComponents({name: 'AppButton'});
    expect(buttons()[0].props('disabled')).to.be.true;
    expect(buttons()[1].props('disabled')).to.be.false;
    await wrapper.setData({cards: [{name: CardName.ANTS}]});
    expect(buttons()[0].props('disabled')).to.be.false;
    expect(buttons()[1].props('disabled')).to.be.true;
  });

  // Header row: "Select all" on the left, hand sorting on the right
  function mountSelection(max: number, hand: Array<CardName>, buttonLabel = 'Sell', extraProps: Record<string, unknown> = {}) {
    const cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}, {name: CardName.CARTEL}];
    return shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel({cardsInHand: hand.map((name) => ({name}))}),
        playerinput: {
          title: 'Sell patents',
          buttonLabel,
          type: 'card',
          cards,
          max,
          min: 0,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: false,
          showOwner: false,
          showSelectAll: false,
        },
        onsave: () => {},
        showsave: true,
        showtitle: false,
        ...extraProps,
      },
    });
  }

  it('offers select all when every card may be chosen, and selects them all', async () => {
    const wrapper = mountSelection(3, []);
    const selectAll = wrapper.findAllComponents({name: 'AppButton'}).find((button) => button.classes('select-card-toolbar__select-all'));
    expect(selectAll).is.not.undefined;
    selectAll?.vm.$emit('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.cards).to.have.length(3);
  });

  // The confirm button counts the chosen cards and, when buying, shows the total price
  it('shows chosen cards and the total price in the buy button', async () => {
    const wrapper = mountSelection(3, [], 'Buy');
    wrapper.props('playerView').thisPlayer.cardCost = 3;
    wrapper.vm.cards = [{name: CardName.ANTS}, {name: CardName.BIRDS}];
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.buttonCounts()).to.deep.eq([
      {kind: 'card', value: 2},
      {kind: 'megacredits', value: 6, gain: undefined, word: 'for'},
    ]);
  });

  it('shows the income when selling patents', async () => {
    const wrapper = mountSelection(3, []);
    wrapper.vm.cards = [{name: CardName.ANTS}];
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.buttonCounts()).to.deep.eq([
      {kind: 'card', value: 1},
      {kind: 'megacredits', value: 1, gain: true, word: 'for'},
    ]);
  });

  it('never offers select all when buying cards', () => {
    const wrapper = mountSelection(3, [], 'Buy');
    expect(wrapper.find('.select-card-toolbar__select-all').exists()).is.false;
  });

  // Initial cards: no own confirm button, but still "Select all"
  it('offers select all for the initial cards even without save button', () => {
    const wrapper = mountSelection(3, [], 'Buy', {showsave: false, selectAllAllowed: true});
    expect(wrapper.find('.select-card-toolbar__select-all').exists()).is.true;
  });

  it('hides select all when only some cards may be chosen', () => {
    const wrapper = mountSelection(2, []);
    expect(wrapper.find('.select-card-toolbar__select-all').exists()).is.false;
  });

  it('shows the filter and sort row only for cards from the hand', () => {
    expect(mountSelection(3, [CardName.ANTS, CardName.BIRDS, CardName.CARTEL]).findComponent({name: 'CardFilterBar'}).exists()).is.true;
    expect(mountSelection(3, [CardName.ANTS]).findComponent({name: 'CardFilterBar'}).exists()).is.false;
  });

  it('disables buying and offers discarding when the money is not enough', async () => {
    let saved = false;
    const wrapper = shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'You cannot afford any cards',
          buttonLabel: 'Ok',
          type: 'card',
          cards: [{name: CardName.INDUSTRIAL_CENTER}],
          max: 0,
          min: 0,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: false,
          showOwner: false,
          showSelectAll: false,
        },
        onsave: () => {
          saved = true;
        },
        showsave: true,
        showtitle: true,
      },
    });
    expect(wrapper.find('.select-card-unaffordable').exists()).is.true;
    expect(wrapper.find('.cardbox--unaffordable').exists()).is.true;
    const buttons = wrapper.findAllComponents({name: 'AppButton'});
    expect(buttons[0].props('disabled')).is.true;
    expect(buttons[1].props('disabled')).is.not.true;
    wrapper.vm.saveData();
    expect(saved).is.true;
  });

  it('calls the "none" button Discard when buying', () => {
    const wrapper = shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Select card(s) to buy', buttonLabel: 'Buy', type: 'card', cards: [{name: CardName.GREENHOUSES}],
          max: 1, min: 0, showOnlyInLearnerMode: false, selectBlueCardAction: false, showOwner: false, showSelectAll: false,
        },
        onsave: () => {},
        showsave: true,
        showtitle: true,
      },
    });
    const buttons = wrapper.findAllComponents({name: 'AppButton'});
    expect(buttons[0].props('disabled')).is.true;
    expect(buttons[1].props('title')).eq('Discard');
  });

  it('offers filter and sorting when choosing an action card, the zoom row otherwise', () => {
    const actions = mountSelection(1, []);
    expect(actions.findComponent({name: 'CardZoomBar'}).exists()).is.true;
    const wrapper = shallowMount(SelectCard, {
      ...globalConfig,
      props: {
        playerView: fakePlayerViewModel(),
        playerinput: {
          title: 'Perform an action from a played card',
          buttonLabel: 'Take action',
          type: 'card',
          cards: [{name: CardName.ANTS}],
          max: 1,
          min: 1,
          showOnlyInLearnerMode: false,
          selectBlueCardAction: true,
          showOwner: false,
          showSelectAll: false,
        },
        onsave: () => {},
        showsave: true,
        showtitle: false,
      },
    });
    // Filter of the played cards, without the cost filter
    const bar = wrapper.findComponent({name: 'CardFilterBar'});
    expect(bar.exists()).is.true;
    expect(bar.props('context')).deep.eq({withCost: false});
  });
});
