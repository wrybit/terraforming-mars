<template>
  <!-- Games still stored the old way: how many and how much space, converting one after the other starts and stops here -->
  <section class="games-overview-card games-overview-compact">
    <h2 v-i18n>Storage</h2>
    <div class="games-overview-compact-row">
      <p class="games-overview-note">{{ summaryText }}</p>
      <button type="button" class="btn" :class="state === 'idle' ? 'btn-primary' : 'btn-tone-quiet'" :disabled="state === 'stopping'"
        @click="$emit(state === 'idle' ? 'start' : 'stop')" v-i18n>{{ buttonLabel }}</button>
    </div>
    <p v-if="error !== ''" class="games-overview-note games-overview-note--error">{{ error }}</p>
  </section>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {translateTextWithParams} from '@/client/directives/i18n';

export type CompactState = 'idle' | 'running' | 'stopping';

export default defineComponent({
  name: 'CompactGamesCard',
  props: {
    count: {type: Number, required: true},
    sizeText: {type: String, required: true},
    state: {type: String as PropType<CompactState>, required: true},
    error: {type: String, default: ''},
  },
  emits: ['start', 'stop'],
  computed: {
    summaryText(): string {
      return translateTextWithParams('${0} games in the old format: ${1}', [String(this.count), this.sizeText]);
    },
    buttonLabel(): string {
      if (this.state === 'running') {
        return 'Stop';
      }
      return this.state === 'stopping' ? 'Stopping…' : 'Convert all';
    },
  },
});
</script>
