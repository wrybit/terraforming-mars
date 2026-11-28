<template>
  <div id="player-home" :class="{'with-turmoil': game.turmoil, 'player-home--acting': isPlayerActing(playerView), 'player-home--fixed': usesFixedLayout}"
    :style="ownCubeStyle">
    <!-- player-home--acting: red frame around the viewport while this player is taking their turn (active_player_outline.less).
         Comment deliberately inside the root, otherwise the component would have two root nodes ($el would not be an element) -->
    <TopBar :playerView="playerView" />

    <Sidebar
      :playerColor="thisPlayer.color"
      :coloniesCount="game.colonies.length"
      :temperature="game.temperature"
      :oxygen="game.oxygenLevel"
      :oceans="game.oceans"
      :venus="game.venusScaleLevel"
      :turmoil="game.turmoil"
      :moonData="game.moon"
      :gameOptions="game.gameOptions"
      :playerNumber="playerView.players.length"
      :lastSoloGeneration="game.lastSoloGeneration"
      :deckSize="game.deckSize"
      :discardPileSize="game.discardPileSize"
      :otherDeckSizes="game.otherDeckSizes"
      :spectatorId="game.spectatorId"
      :expectedPurgeTimeMs="game.expectedPurgeTimeMs" />

    <!-- Two-column layout (HomeColumns) also in the start phase (choosing starting cards): selection on the left, board and log on the right -->
    <div>
      <!-- Start phase: game board collapsible (SetupBoardToggle), then the selection columns get the full width -->
      <HomeColumns :boardCollapsed="isSetupPhase && boardCollapsed">
        <template #board>
          <div class="player_home_block player-home-columns__mars">
            <GameBoardView
              ref="gameBoardView"
              :game="game"
              :tileView="tileView"
              :players="playerView.players"
              :viewerColor="playerView.thisPlayer.color"
              @toggleTileView="cycleTileView()"
            />
            <!-- Game end: message above Mars, then automatically to the results page -->
            <GameOverNotice v-if="game.phase === 'end'" :participantId="playerView.id" />
          </div>
          <!-- Start phase: milestones and awards below Mars instead of the log (on phones a step of the selection) -->
          <SetupGoals v-if="isSetupPhase && game.milestones.length + game.awards.length > 0" class="player-home-columns__goals"
            :milestones="game.milestones" :awards="game.awards" :cards="startingCards" />
          <!-- Height of the Mars card, the log below gets the rest (only in the fixed layout) -->
          <RowResizeHandle v-if="!isSetupPhase" kind="mars" />

          <!-- Log below the board: both stay visible together in the two-column layout -->
          <div v-if="!isSetupPhase" class="player_home_block nofloat player-home-columns__log">
            <LogPanel :viewModel="playerView" milestonesAwards :acting="isPlayerActing(playerView)" @spaceClicked="onSpaceClicked" />
          </div>
        </template>

        <template #main>
          <!-- Start phase: only the turn order – the player bars show nothing but zeros there yet -->
          <SetupTurnOrder v-if="isSetupPhase" :players="playerView.players">
            <SetupBoardToggle />
          </SetupTurnOrder>
          <PlayersOverview v-else class="player_home_block player_home_block--players nofloat" :playerView="playerView" id="shortkey-playersoverview" />
          <!-- Height of the players card, the tab box below gets the rest (only in the fixed layout) -->
          <RowResizeHandle v-if="!isSetupPhase" kind="players" />

          <!-- Start phase: starting card selection or draft instead of action menu and hand cards -->
          <PlayerSetupView v-if="isSetupPhase" :playerView="playerView" />

          <template v-else>
            <!-- Invisible without an own input (the note on whose turn it is then appears as a red tab by the hand cards);
               WaitingFor stays mounted though, because it polls the server after the own turn -->
            <div class="player_home_block player_home_block--actions nofloat" v-show="playerView.waitingFor !== undefined">
              <a name="actions" class="player_home_anchor"></a>
              <WaitingFor v-if="game.phase !== 'end'" :playerView="playerView" :waitingfor="playerView.waitingFor" :requestId="playerView.requestId" />
            </div>

            <div class="player_home_block player_home_block--hand" v-if="showsDraftedCardsBlock(playerView)">
              <DynamicTitle title="Drafted cards" :color="thisPlayer.color" />
              <div v-for="card in playerView.draftedCards" :key="card.name" class="cardbox">
                <Card :card="card" />
              </div>
            </div>

            <a name="cards" class="player_home_anchor"></a>
            <!-- Without a pending input (not our turn) the hand cards sit alone in the same tab container.
               Otherwise they are the first tab there above the input (isHandInInputTabs), and this block is dropped. -->
            <div class="player_home_block player_home_block--hand" v-if="hasHandPanelContent && !isHandInInputTabs(playerView)" id="shortkey-hand">
              <div class="or-tabs" role="tablist">
                <DevToolsTab />
                <HandCardsTab :count="cardsInHandCount" :active="!devTools.open" @select="closeDevTools" />
                <WaitingForPlayersTab :playerView="playerView" />
              </div>
              <div v-docked-tab :class="['or-tab-panel', 'or-tab-panel--view', {'or-tab-panel--devtools': devTools.open}]" role="tabpanel">
                <DevToolsOverlay :playerView="playerView" />
                <HandCardsPanel :playerView="playerView" />
              </div>
            </div>

          <!-- Own played cards: as for opponents, via "show" in the player bar (modal) -->
          </template>
        </template>
      </HomeColumns>
    </div>

    <HotkeyHelpDialog :open="keyboardShortcutOpened" :expansions="hotkeyExpansions" @close="keyboardShortcutOpened = false" />
  </div>
</template>

<script lang="ts">
import {computed, defineComponent} from 'vue';
import {SPRITE_ROWS} from '@/client/components/common/playerCubeSprite';
import {GAME_MENU_CONTEXT, GameMenuContext} from '@/client/components/gameMenu/gameMenuContext';
import {vDockedTab} from '@/client/directives/DockedTab';

import PlayersOverview from '@/client/components/overview/PlayersOverview.vue';
import WaitingFor from '@/client/components/WaitingFor.vue';
import Sidebar from '@/client/components/Sidebar.vue';
import Card from '@/client/components/card/Card.vue';
import LogPanel from '@/client/components/logpanel/LogPanel.vue';
import GameBoardView from '@/client/components/GameBoardView.vue';
import SetupGoals from '@/client/components/setupGoals/SetupGoals.vue';
import {CardModel} from '@/common/models/CardModel';
import PlayerSetupView from '@/client/components/PlayerSetupView.vue';
import HomeColumns from '@/client/components/HomeColumns.vue';
import RowResizeHandle from '@/client/components/RowResizeHandle.vue';
import SetupTurnOrder from '@/client/components/SetupTurnOrder.vue';
import SetupBoardToggle from '@/client/components/SetupBoardToggle.vue';
import {setupBoardCollapsed} from '@/client/components/setupBoardCollapsed';
import DynamicTitle from '@/client/components/common/DynamicTitle.vue';
import GameOverNotice from '@/client/components/gameend/GameOverNotice.vue';
import HandCardsPanel from '@/client/components/HandCardsPanel.vue';
import HandCardsTab from '@/client/components/HandCardsTab.vue';
import DevToolsTab from '@/client/components/devtools/DevToolsTab.vue';
import DevToolsOverlay from '@/client/components/devtools/DevToolsOverlay.vue';
import {closeDevTools, devToolsState} from '@/client/devtools/devToolsState';
import WaitingForPlayersTab from '@/client/components/WaitingForPlayersTab.vue';
import TopBar from '@/client/components/TopBar.vue';
import HotkeyHelpDialog from '@/client/components/hotkeys/HotkeyHelpDialog.vue';
import {gameExpansions} from '@/client/hotkeys/hotkeyActions';
import {GameModel} from '@/common/models/GameModel';
import {PlayerViewModel, PublicPlayerModel} from '@/common/models/PlayerModel';
import {HomeMixin} from '@/client/mixins/HomeMixin';
import {isHandInInputTabs} from '@/client/utils/handCards';
import {showsDraftedCardsBlock} from '@/client/utils/draftedCards';
import {ownActiveCards} from '@/client/utils/ownActiveCards';

export default defineComponent({
  name: 'PlayerHome',
  mixins: [HomeMixin],
  props: {
    playerView: {
      type: Object as () => PlayerViewModel,
      required: true,
    },
  },
  // Data of the game menu (GameMenu.vue in the players table header and the setup turn order)
  provide() {
    return {
      [GAME_MENU_CONTEXT as symbol]: computed((): GameMenuContext => {
        const game = this.playerView.game;
        return {
          playerName: this.playerView.thisPlayer.name,
          playerColor: this.playerView.thisPlayer.color,
          deckSize: game.deckSize,
          discardPileSize: game.discardPileSize,
          coloniesCount: game.colonies.length,
          gameOptions: game.gameOptions,
          playerNumber: this.playerView.players.length,
          lastSoloGeneration: game.lastSoloGeneration,
          otherDeckSizes: game.otherDeckSizes,
          spectatorId: game.spectatorId,
          expectedPurgeTimeMs: game.expectedPurgeTimeMs,
        };
      }),
    };
  },
  computed: {
    devTools(): typeof devToolsState {
      return devToolsState;
    },
    // Only the tabs of this game's expansions are listed in the shortcut dialog
    hotkeyExpansions(): Array<string> {
      return gameExpansions(this.game.gameOptions.expansions, this.game.dune !== undefined);
    },
    // Game board collapsed in the start phase (shared state, setupBoardCollapsed.ts)
    boardCollapsed(): boolean {
      return setupBoardCollapsed.value;
    },
    // Start phase: no card played yet (corporation, preludes, starting cards are being chosen)
    // Dealt starting cards: the goals' detail cards name those that count towards a goal
    startingCards(): Array<CardModel> {
      return [...this.playerView.dealtCorporationCards, ...this.playerView.dealtPreludeCards, ...this.playerView.dealtProjectCards];
    },
    isSetupPhase(): boolean {
      return this.thisPlayer.tableau.length === 0;
    },
    // Fixed app layout (player_home_fixed.less): only when nothing is left below the columns,
    // otherwise underground markers etc. would no longer be reachable (colonies live in the board tabs)
    // Claimed underground tokens live in the hand cards tab (HandCardsPanel), so they no longer need the scrolling page
    usesFixedLayout(): boolean {
      return this.game.phase !== 'end';
    },
    thisPlayer(): PublicPlayerModel {
      return this.playerView.thisPlayer;
    },
    // Row of the own color in the player cube sheet: pictures on cards draw the viewer's cube with it
    // (Dune: Land Claim, theme-extra.css; Jens, 22 Oct 2026)
    ownCubeStyle(): Record<string, string> {
      return {'--own-cube-row': String(Math.max(0, SPRITE_ROWS.indexOf(this.thisPlayer.color)))};
    },
    game(): GameModel {
      return this.playerView.game;
    },
    cardsInHandCount(): number {
      const playerView = this.playerView;
      return playerView.cardsInHand.length + playerView.preludeCardsInHand.length + playerView.ceoCardsInHand.length;
    },
    // The hand cards block also shows the own active cards – so it stays visible even without hand cards
    hasHandPanelContent(): boolean {
      return this.cardsInHandCount > 0 || ownActiveCards(this.playerView).length > 0 || this.thisPlayer.underworldData.tokens.length > 0;
    },
  },

  directives: {
    dockedTab: vDockedTab,
  },
  components: {
    DynamicTitle,
    GameOverNotice,
    Card,
    PlayersOverview,
    WaitingFor,
    Sidebar,
    LogPanel,
    HandCardsPanel,
    HandCardsTab,
    DevToolsTab,
    DevToolsOverlay,
    WaitingForPlayersTab,
    TopBar,
    GameBoardView,
    SetupGoals,
    HomeColumns,
    RowResizeHandle,
    PlayerSetupView,
    SetupTurnOrder,
    SetupBoardToggle,
    HotkeyHelpDialog,
  },
  methods: {
    closeDevTools,
    showsDraftedCardsBlock,
    isHandInInputTabs,
    isPlayerActing(playerView: PlayerViewModel) : boolean {
      return playerView.players.length > 1 && playerView.waitingFor !== undefined && !playerView.waitingFor.optional;
    },
  },
});

</script>
