<template>
  <!-- Ticks every second: the hotkey caps ignore this text (hotkeyIgnore.ts) -->
  <div class="player-timer" data-hotkey-ignore-content>
    <template v-if="hasHours">
      <div class="player-timer-hours">{{ hours }}</div>
      <div class="timer-delimiter">:</div>
    </template>
    <div class="player-timer-minutes">{{ minutes }}</div>
    <div class="timer-delimiter">:</div>
    <div class="player-timer-seconds">{{ seconds }}</div>
  </div>
</template>

<script lang="ts">
import {defineComponent} from 'vue';
import {Timer} from '@/common/Timer';
import {TimerModel} from '@/common/models/TimerModel';
import {secondTick, subscribeSecondClock} from '@/client/utils/secondClock';

export default defineComponent({
  name: 'PlayerTimer',
  props: {
    timer: {
      type: Object as () => TimerModel,
      required: true,
    },
    live: {
      type: Boolean,
    },
  },
  data() {
    return {
      timerText: '',
      unsubscribe: undefined as (() => void) | undefined,
    };
  },
  mounted() {
    this.updateTimer();
    this.unsubscribe = subscribeSecondClock();
  },
  beforeUnmount() {
    this.unsubscribe?.();
  },
  watch: {
    // All clocks of the page step on the same tick, so they repaint in one frame
    secondTick() {
      if (this.live) {
        this.updateTimer();
      }
    },
    timer() {
      this.updateTimer();
    },
  },
  computed: {
    secondTick(): number {
      return secondTick.value;
    },
    hasHours(): number {
      if (this.timerText.split(':').length > 2) {
        return 1;
      }
      return 0;
    },
    hours(): string {
      if (this.hasHours) {
        return this.timerText.split(':')[0];
      }
      return '';
    },
    minutes(): string {
      if (this.hasHours) {
        return this.timerText.split(':')[1];
      }
      return this.timerText.split(':')[0];
    },
    seconds(): string {
      if (this.hasHours) {
        return this.timerText.split(':')[2];
      }
      return this.timerText.split(':')[1];
    },
  },
  methods: {
    updateTimer() {
      this.timerText = Timer.toString(this.timer);
    },
  },
});
</script>
