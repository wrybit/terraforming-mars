<template>
  <!-- Approves the commit the update script refused (missing signature) and starts the update; asks first, like every update -->
  <div class="server-dashboard-actions server-dashboard-approve">
    <span v-if="message !== ''" class="server-dashboard-message server-dashboard-message--error">{{ message }}</span>
    <template v-if="confirming">
      <span class="server-dashboard-updated">{{ playersOnlineText }}</span>
      <button type="button" class="btn btn-sm btn-tone-quiet" @click="confirming = false" v-i18n>Cancel</button>
      <button type="button" class="btn btn-sm btn-primary" :disabled="busy" @click="run" v-i18n>Yes, approve</button>
    </template>
    <button v-else type="button" class="btn btn-sm btn-primary" :disabled="busy" @click="confirming = true" v-i18n>Approve and update</button>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {DashboardSectionData} from '@/common/admin/dashboardSections';
import {translateText} from '@/client/directives/i18n';
import {approveCommitAndUpdate} from '@/client/components/admin/adminActions';

type DataModel = {
  confirming: boolean,
  busy: boolean,
  message: string,
};

export default defineComponent({
  name: 'DashboardApproveCommit',
  props: {
    dashboard: {type: Object as PropType<DashboardSectionData['deploy']>, required: true},
    commit: {type: String, required: true},
  },
  emits: ['changed'],
  data(): DataModel {
    return {confirming: false, busy: false, message: ''};
  },
  computed: {
    playersOnlineText(): string {
      return `${translateText('Players online now')}: ${this.dashboard.playersOnline}`;
    },
  },
  methods: {
    async run(): Promise<void> {
      this.busy = true;
      try {
        await approveCommitAndUpdate(this.commit);
        this.message = '';
        this.$emit('changed');
      } catch (error) {
        this.message = translateText('Could not approve the commit:') + ' ' + (error instanceof Error ? error.message : '');
      } finally {
        this.busy = false;
        this.confirming = false;
      }
    },
  },
});
</script>
