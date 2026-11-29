import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {afterEach, beforeEach, vi} from 'vitest';
import {globalConfig} from '../getLocalVue';
import AiThinkingCountdown from '@/client/components/logpanel/AiThinkingCountdown.vue';

describe('AiThinkingCountdown', () => {
  let frames: Map<number, (time: number) => void>;
  let nextFrame: number;

  // Runs one animation frame at the fake time
  function runFrame() {
    const due = [...frames.values()];
    frames.clear();
    due.forEach((callback) => callback(Date.now()));
  }

  beforeEach(() => {
    vi.useFakeTimers({toFake: ['Date']});
    frames = new Map();
    nextFrame = 1;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.set(nextFrame, callback);
      return nextFrame++;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      frames.delete(id);
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('counts down and stops the clock at 0', async () => {
    const wrapper = mount(AiThinkingCountdown, {...globalConfig, props: {at: Date.now() + 100}});
    expect(Number(wrapper.text())).eq(100);

    vi.advanceTimersByTime(60);
    runFrame();
    await wrapper.vm.$nextTick();
    expect(Number(wrapper.text())).eq(40);

    vi.advanceTimersByTime(60);
    runFrame();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.log-ai-thinking-countdown').exists()).is.false;
    expect(frames.size).eq(0);
  });

  it('updates at most 30 times a second', async () => {
    const wrapper = mount(AiThinkingCountdown, {...globalConfig, props: {at: Date.now() + 1000}});
    vi.advanceTimersByTime(16);
    runFrame();
    await wrapper.vm.$nextTick();
    expect(Number(wrapper.text())).eq(1000);
    vi.advanceTimersByTime(20);
    runFrame();
    await wrapper.vm.$nextTick();
    expect(Number(wrapper.text())).eq(964);
  });

  it('starts again for a new deadline and stops when removed', async () => {
    const wrapper = mount(AiThinkingCountdown, {...globalConfig, props: {at: Date.now() - 1}});
    runFrame();
    expect(frames.size).eq(0);

    await wrapper.setProps({at: Date.now() + 500});
    expect(frames.size).eq(1);
    expect(Number(wrapper.text())).eq(500);

    wrapper.unmount();
    expect(frames.size).eq(0);
  });
});
