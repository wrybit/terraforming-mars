<template>
  <!-- Milestones and awards of the game while the starting cards are chosen: one row per goal; hovering, focusing
       or tapping a row opens its detail card (setup_goals.less). `layout` panel = box below Mars (desktop),
       list = content of the "Goals" step on phones, with the detail card below the row. -->
  <section :class="['setup-goals', 'setup-goals--' + layout]" :aria-label="$t('Goals of this game')">
    <header v-if="layout === 'panel'" class="setup-goals-head">
      <h2 class="setup-goals-title" v-i18n>Goals of this game</h2>
    </header>

    <div class="setup-goals-groups">
      <div v-for="group in groups" :key="group.kind" :class="['setup-goals-group', 'setup-goals-group--' + group.kind]">
        <div class="setup-goals-group-head">
          <h3 class="setup-goals-group-title">{{ $t(group.title) }}</h3>
          <span class="setup-goals-group-cost">{{ group.cost }}</span>
        </div>
        <ul class="setup-goals-list">
          <li v-for="goal in group.goals" :key="goal.name" class="setup-goal"
            @pointerenter="hover(goal.name, $event)" @pointerleave="unhover(goal.name, $event)">
            <button type="button" :class="['setup-goal-row', {'setup-goal-row--open': open === goal.name}]"
              :aria-expanded="open === goal.name ? 'true' : 'false'" :data-test="'setup-goal-' + goal.name"
              @pointerdown="press($event)" @click="click(goal.name)" @blur="close(goal.name)">
              <span class="setup-goal-icon"><MilestoneAwardIcon :parts="goal.icon" /></span>
              <span class="setup-goal-text">
                <span class="setup-goal-name">{{ $t(goal.name) }}</span>
                <span class="setup-goal-rule">{{ $t(goal.description) }}</span>
              </span>
              <span v-if="goal.threshold !== undefined" class="setup-goal-threshold">{{ goal.threshold }}</span>
            </button>
            <div v-if="open === goal.name" class="setup-goal-detail" role="tooltip" :data-test="'setup-goal-detail-' + goal.name">
              <div v-if="layout === 'panel'" class="setup-goal-detail-head">
                <span class="setup-goal-icon"><MilestoneAwardIcon :parts="goal.icon" /></span>
                <span class="setup-goal-detail-title">
                  <span class="setup-goal-name">{{ $t(goal.name) }}</span>
                  <span class="setup-goal-detail-meta">{{ meta(goal) }}</span>
                </span>
                <span v-if="goal.threshold !== undefined" class="setup-goal-threshold">{{ goal.threshold }}</span>
              </div>
              <span v-else class="setup-goal-detail-meta">{{ meta(goal) }}</span>
              <p class="setup-goal-detail-text">{{ $t(goal.description) }}</p>
              <p v-if="goal.fits.length > 0" class="setup-goal-detail-fits">
                <span v-i18n>Fits your starting cards:</span>
                <b>{{ goal.fits.map((name) => $t(name)).join(', ') }}</b>
              </p>
            </div>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue';
import {ClaimedMilestoneModel} from '@/common/models/ClaimedMilestoneModel';
import {FundedAwardModel} from '@/common/models/FundedAwardModel';
import {CardModel} from '@/common/models/CardModel';
import {AWARD_COSTS, MAX_MILESTONES, MILESTONE_COST} from '@/common/constants';
import {$t, translateTextWithParams} from '@/client/directives/i18n';
import MilestoneAwardIcon from '@/client/components/milestoneAwardTable/MilestoneAwardIcon.vue';
import {awardGoals, milestoneGoals, SetupGoal} from '@/client/components/setupGoals/setupGoals';

const props = withDefaults(defineProps<{
  milestones: ReadonlyArray<ClaimedMilestoneModel>,
  awards: ReadonlyArray<FundedAwardModel>,
  // Dealt starting cards: the detail card names those that count towards a goal
  cards?: ReadonlyArray<CardModel>,
  layout?: 'panel' | 'list',
}>(), {
  cards: () => [],
  layout: 'panel',
});

// Goal whose detail card is open; undefined = none
const open = ref<string | undefined>(undefined);

const awardCosts = AWARD_COSTS.join(' → ') + ' M€';

const groups = computed(() => [
  {
    kind: 'milestone',
    title: 'Milestones',
    cost: translateTextWithParams('${0} M€ each, max. ${1}', [String(MILESTONE_COST), String(MAX_MILESTONES)]),
    goals: milestoneGoals(props.milestones, props.cards),
  },
  {
    kind: 'award',
    title: 'Awards',
    cost: awardCosts,
    goals: awardGoals(props.awards, props.cards),
  },
].filter((group) => group.goals.length > 0));

function meta(goal: SetupGoal): string {
  return goal.kind === 'milestone' ?
    `${$t('Milestone')} · ${MILESTONE_COST} M€ · 5 ${$t('VP')}` :
    `${$t('Award')} · ${awardCosts}`;
}

// Pointer of the last press on a row: a mouse has already opened the card by hovering, so its click keeps it open
let pointerType = '';

function press(event: PointerEvent) {
  pointerType = event.pointerType;
}

function click(name: string) {
  if (pointerType === 'mouse') {
    open.value = name;
  } else {
    open.value = open.value === name ? undefined : name;
  }
  pointerType = '';
}

function close(name: string) {
  if (open.value === name) {
    open.value = undefined;
  }
}

// Mouse only: on touch screens the tap (toggle) decides, a hover would open and close it again at once
function hover(name: string, event: PointerEvent) {
  if (event.pointerType === 'mouse') {
    open.value = name;
  }
}

function unhover(name: string, event: PointerEvent) {
  if (event.pointerType === 'mouse') {
    close(name);
  }
}
</script>
