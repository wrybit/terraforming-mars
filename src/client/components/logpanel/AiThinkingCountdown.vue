<template>
  <!-- Milliseconds left of an AI's thinking time, counting down on the shared clock (aiThinkingClock.ts) -->
  <span v-if="millisecondsLeft > 0" class="log-ai-thinking-countdown">{{ millisecondsLeft }}</span>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, watch} from 'vue';
import {aiThinkingNow, startAiThinkingClock, subscribeAiThinkingClock} from '@/client/utils/aiThinkingClock';

const props = defineProps<{at: number}>();

const unsubscribe = subscribeAiThinkingClock(() => props.at);
onBeforeUnmount(unsubscribe);
// A new decision of the same AI brings a new deadline: the clock may have stopped at the old one
watch(() => props.at, startAiThinkingClock);

const millisecondsLeft = computed(() => Math.max(0, Math.round(props.at - aiThinkingNow.value)));
</script>
