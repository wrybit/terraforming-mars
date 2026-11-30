<template>
  <!-- Milestones and awards picked by hand (randomMA MANUAL): the chosen ones as goal rows like "Goals of this game",
       a search above adds more. Between MIN_CUSTOM_GOALS and MAX_CUSTOM_GOALS of each kind. -->
  <div class="setup-goals setup-goals--list manual-goals">
    <div class="manual-goals-search">
      <input ref="search" class="create-game-text-input" v-model="searchTerm" :placeholder="$t('Search milestones and awards')"
        @keydown.down.prevent="moveActive(1)" @keydown.up.prevent="moveActive(-1)" @keydown.enter.prevent="addActive">
      <ul v-if="matches.length > 0" class="setup-goals-list manual-goals-matches" data-test="manual-goals-matches">
        <li v-for="(goal, index) in matches" :key="goal.kind + goal.name" class="setup-goal">
          <button type="button" :class="['setup-goal-row', 'manual-goals-match', {'setup-goal-row--open': index === activeIndex}]"
            :disabled="isFull(goal.kind)" :data-test="'manual-goal-add-' + goal.name" @click="add(goal)" @pointerenter="activeIndex = index">
            <span class="setup-goal-icon"><MilestoneAwardIcon :parts="goal.icon" /></span>
            <span class="setup-goal-text">
              <span class="setup-goal-name">{{ $t(goal.name) }}</span>
              <span class="setup-goal-rule">{{ $t(goal.description) }}</span>
            </span>
            <span class="manual-goals-kind">{{ $t(goal.kind === 'milestone' ? 'Milestone' : 'Award') }}</span>
          </button>
        </li>
      </ul>
    </div>

    <div class="setup-goals-groups">
      <div v-for="group in groups" :key="group.kind" :class="['setup-goals-group', 'setup-goals-group--' + group.kind]">
        <div class="setup-goals-group-head">
          <h3 class="setup-goals-group-title">{{ $t(group.title) }}</h3>
          <span :class="['manual-goals-count', {'manual-goals-count--bad': !inRange(group.goals.length)}]" :data-test="'manual-goals-count-' + group.kind">
            {{ group.goals.length }} · {{ MIN }}–{{ MAX }}
          </span>
        </div>
        <ul class="setup-goals-list">
          <li v-for="goal in group.goals" :key="goal.name" class="setup-goal">
            <div class="setup-goal-row">
              <span class="setup-goal-icon"><MilestoneAwardIcon :parts="goal.icon" /></span>
              <span class="setup-goal-text">
                <span class="setup-goal-name">{{ $t(goal.name) }}</span>
                <span class="setup-goal-rule">{{ $t(goal.description) }}</span>
              </span>
              <button type="button" class="manual-goals-remove" :aria-label="$t('Remove')" :title="$t('Remove')"
                :data-test="'manual-goal-remove-' + goal.name" @click="remove(goal)">×</button>
            </div>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {CustomMA, MAX_CUSTOM_GOALS, MIN_CUSTOM_GOALS} from '@/common/ma/CustomMA';
import {MilestoneName} from '@/common/ma/MilestoneName';
import {AwardName} from '@/common/ma/AwardName';
import {Expansion} from '@/common/cards/GameModule';
import {ClientMilestone, ClientAward} from '@/common/ma/ClientMilestoneAward';
import {AWARD_ICONS, IconPart, MILESTONE_ICONS} from '@/client/components/milestoneAwardTable/milestoneAwardIcons';
import MilestoneAwardIcon from '@/client/components/milestoneAwardTable/MilestoneAwardIcon.vue';
import {translateText} from '@/client/directives/i18n';
import milestonejson from '@/genfiles/milestones.json';
import awardjson from '@/genfiles/awards.json';

type Kind = 'milestone' | 'award';
type Goal = {kind: Kind, name: string, description: string, icon: ReadonlyArray<IconPart>, requirements: Expansion | undefined};

const MAX_MATCHES = 8;

function goal(kind: Kind, entry: ClientMilestone | ClientAward): Goal {
  const icon = kind === 'milestone' ? MILESTONE_ICONS[entry.name as MilestoneName] : AWARD_ICONS[entry.name as AwardName];
  return {kind, name: entry.name, description: entry.description, icon: icon ?? [], requirements: entry.requirements};
}

const ALL_GOALS: ReadonlyArray<Goal> = [
  ...(milestonejson as ReadonlyArray<ClientMilestone>).map((entry) => goal('milestone', entry)),
  ...(awardjson as ReadonlyArray<ClientAward>).map((entry) => goal('award', entry)),
];

export default defineComponent({
  name: 'ManualGoalPicker',
  components: {MilestoneAwardIcon},
  props: {
    modelValue: {type: Object as PropType<CustomMA | undefined>, default: undefined},
    // Goals of an expansion that is not in the game can't be picked (the server rejects them)
    expansions: {type: Object as PropType<Readonly<Record<Expansion, boolean>>>, required: true},
  },
  emits: ['update:modelValue'],
  data() {
    return {
      searchTerm: '',
      activeIndex: 0,
      MIN: MIN_CUSTOM_GOALS,
      MAX: MAX_CUSTOM_GOALS,
    };
  },
  computed: {
    milestones(): ReadonlyArray<string> {
      return this.modelValue?.milestones ?? [];
    },
    awards(): ReadonlyArray<string> {
      return this.modelValue?.awards ?? [];
    },
    groups(): Array<{kind: Kind, title: string, goals: Array<Goal>}> {
      const find = (kind: Kind, name: string) => ALL_GOALS.find((g) => g.kind === kind && g.name === name) ??
        {kind, name, description: '', icon: [], requirements: undefined};
      return [
        {kind: 'milestone', title: 'Milestones', goals: this.milestones.map((name) => find('milestone', name))},
        {kind: 'award', title: 'Awards', goals: this.awards.map((name) => find('award', name))},
      ];
    },
    // Name or rule, in English or in the language of the page; chosen goals and goals of missing expansions are left out
    matches(): Array<Goal> {
      const term = this.searchTerm.trim().toLowerCase();
      if (term === '') {
        return [];
      }
      const text = (value: string) => value.toLowerCase();
      return ALL_GOALS
        .filter((g) => g.requirements === undefined || this.expansions[g.requirements] === true)
        .filter((g) => !(g.kind === 'milestone' ? this.milestones : this.awards).includes(g.name))
        .filter((g) => [g.name, g.description, translateText(g.name), translateText(g.description)].some((value) => text(value).includes(term)))
        .slice(0, MAX_MATCHES);
    },
  },
  watch: {
    searchTerm() {
      this.activeIndex = 0;
    },
  },
  methods: {
    inRange(count: number): boolean {
      return count >= MIN_CUSTOM_GOALS && count <= MAX_CUSTOM_GOALS;
    },
    isFull(kind: Kind): boolean {
      return (kind === 'milestone' ? this.milestones : this.awards).length >= MAX_CUSTOM_GOALS;
    },
    emit(milestones: ReadonlyArray<string>, awards: ReadonlyArray<string>) {
      this.$emit('update:modelValue', {milestones: [...milestones], awards: [...awards]} as CustomMA);
    },
    add(g: Goal) {
      if (this.isFull(g.kind)) {
        return;
      }
      if (g.kind === 'milestone') {
        this.emit([...this.milestones, g.name], this.awards);
      } else {
        this.emit(this.milestones, [...this.awards, g.name]);
      }
      this.searchTerm = '';
      (this.$refs.search as HTMLInputElement | undefined)?.focus();
    },
    remove(g: Goal) {
      if (g.kind === 'milestone') {
        this.emit(this.milestones.filter((name) => name !== g.name), this.awards);
      } else {
        this.emit(this.milestones, this.awards.filter((name) => name !== g.name));
      }
    },
    moveActive(step: number) {
      const count = this.matches.length;
      if (count > 0) {
        this.activeIndex = (this.activeIndex + step + count) % count;
      }
    },
    addActive() {
      const g = this.matches[this.activeIndex];
      if (g !== undefined) {
        this.add(g);
      }
    },
  },
});
</script>
