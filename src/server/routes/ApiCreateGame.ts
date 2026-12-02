import {startGame} from '../ai/rust/startRustGame';
import {quotaExemptions} from '../server/QuotaExemptions';
import {DEFAULT_THEME, THEMES, isTheme, themeConflicts} from '../../common/theme/Theme';
import {duneModuleConflicts} from '../../common/dune/DuneModule';
import {aiPlayerName, isAiLevel} from '../../common/ai/AiLevel';
import * as responses from '../server/responses';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Database} from '../database/Database';
import {Cloner} from '../database/Cloner';
import {Game} from '../Game';
import {GameOptions} from '../game/GameOptions';
import {Player} from '../Player';
import {Server} from '../models/ServerModel';
import {NewGameConfig} from '../../common/game/NewGameConfig';
import {safeCast, isGameId, isSpectatorId, isPlayerId} from '../../common/Types';
import {generateRandomId} from '../utils/server-ids';
import {IGame} from '../IGame';
import {Request} from '../Request';
import {Response} from '../Response';
import {QuotaConfig, QuotaHandler} from '../server/QuotaHandler';
import {durationToMilliseconds} from '../utils/durations';
import {readBody} from './readBody';
import {RouteError} from './RouteError';
import {CEO_CARDS_DEALT_PER_PLAYER} from '../../common/constants';
import {hasNegativeEscapeVelocityOption, sanitizeEscapeVelocityOptions} from '../../common/game/escapeVelocity';
import {boardRandom, pickBoard} from '../boards/newGameBoard';
import {boardPool} from '../../common/boards/boardPool';
import {BoardName} from '../../common/boards/BoardName';
import {GAME_NAME_MAX_LENGTH} from '../../common/game/GameName';
import {validateCustomMA} from '../../common/ma/CustomMA';
import {RandomMAOptionType} from '../../common/ma/RandomMAOptionType';
import {validateCustomMAExpansions} from '../ma/MilestoneAwardSelector';
import {AiEngineDecision, aiBlockerText, aiOptionsInEffect} from '../../common/ai/aiCompatibility';
import {decideAiEngine as decideServerAiEngine} from '../ai/aiEngineChoice';
import {banRustUnknownCards, rustOptionsText} from '../ai/rust/rustSetup';
import {logGameLifecycle} from '../logs/gameLifecycleLog';

import {isObject} from '@/common/utils/utils';
import {isShowVP, showVPFromLegacy} from '@/common/game/ShowVP';
import {StrongRandom} from '@/common/utils/Random';

function parseQuotaConfig(struct: unknown): QuotaConfig {
  if (!isObject(struct)) {
    throw new Error('quota config is not an object');
  }
  if (!('limit' in struct)) {
    throw new Error('limit is absent');
  }
  if (!('per' in struct)) {
    throw new Error('per is absent');
  }
  const {limit, per} = struct;
  const parsedLimit = Number.parseInt(String(limit));
  if (isNaN(parsedLimit)) {
    throw new Error('limit is invalid');
  }
  if (typeof per !== 'string') {
    throw new Error('per is invalid');
  }
  const perMs = durationToMilliseconds(per);
  if (isNaN(perMs)) {
    throw new Error('per is invalid');
  }
  return {limit: parsedLimit, perMs};
}

// GAME_QUOTA accepts either a single {limit, per} object, or a JSON array of
// them for multiple independent tiers (e.g. a burst limit and a daily limit).
// A request must satisfy every configured tier to succeed.
function getQuotaConfigs(): Array<QuotaConfig> {
  const defaultQuota = {limit: 1, perMs: 1}; // Effectively, no limit.
  const val = process.env.GAME_QUOTA;
  if (val) {
    try {
      const parsed = JSON.parse(val);
      const structs = Array.isArray(parsed) ? parsed : [parsed];
      if (structs.length === 0) {
        throw new Error('GAME_QUOTA array is empty');
      }
      return structs.map(parseQuotaConfig);
    } catch (e) {
      console.warn('While initializing quota:', (e instanceof Error ? e.message : e));
    }
  }
  return [defaultQuota];
}

export class ApiCreateGame extends Handler {
  public static readonly INSTANCE = new ApiCreateGame();
  private quotaHandlers: Array<QuotaHandler>;

  public constructor(quotaConfigs: Array<QuotaConfig> = getQuotaConfigs(),
    private readonly decideAiEngine: (config: NewGameConfig, boardName: BoardName) => AiEngineDecision = decideServerAiEngine,
    private readonly isExempt: (address: string) => boolean = (address) => quotaExemptions().isExempt(address)) {
    super();
    this.quotaHandlers = quotaConfigs.map((config) => new QuotaHandler(config));
  }

  /** Game options of a request whose board is already drawn (also used by the board preview). */
  public static gameOptions(gameReq: NewGameConfig, boardName: BoardName): GameOptions {
    const options: GameOptions = {
      altVenusBoard: gameReq.altVenusBoard,
      aresExtension: gameReq.expansions.ares,
      aresHazards: true, // Not a runtime option.
      aresExtremeVariant: gameReq.aresExtremeVariant,
      automa: false, // No create-game UI yet.
      bannedCards: gameReq.bannedCards,
      boardName,
      ceoExtension: gameReq.expansions.ceo,
      clonedGamedId: gameReq.clonedGamedId,
      coloniesExtension: gameReq.expansions.colonies,
      communityCardsOption: gameReq.expansions.community,
      expansions: gameReq.expansions,
      ceosDraftVariant: gameReq.ceosDraftVariant,
      corporateEra: gameReq.expansions.corpera,
      customCeos: gameReq.customCeos,
      customColoniesList: gameReq.customColoniesList,
      customCorporationsList: gameReq.customCorporationsList,
      customMA: gameReq.customMA,
      customPreludes: gameReq.customPreludes,
      draftVariant: gameReq.draftVariant,
      escapeVelocity: gameReq.escapeVelocity === undefined ? undefined : sanitizeEscapeVelocityOptions(gameReq.escapeVelocity),
      fastModeOption: gameReq.fastModeOption,
      includedCards: gameReq.includedCards,
      includeFanMA: gameReq.includeFanMA,
      initialDraftVariant: gameReq.initialDraft,
      modularMA: gameReq.modularMA,
      moonExpansion: gameReq.expansions.moon,
      moonStandardProjectVariant: gameReq.moonStandardProjectVariant,
      moonStandardProjectVariant1: gameReq.moonStandardProjectVariant1,
      pathfindersExpansion: gameReq.expansions.pathfinders,
      politicalAgendasExtension: gameReq.politicalAgendasExtension,
      prelude2Expansion: gameReq.expansions.prelude2,
      preludeDraftVariant: gameReq.preludeDraftVariant,
      preludeExtension: gameReq.expansions.prelude,
      promoCardsOption: gameReq.expansions.promo,
      randomMA: gameReq.randomMA,
      removeNegativeGlobalEventsOption: gameReq.removeNegativeGlobalEventsOption,
      requiresMoonTrackCompletion: gameReq.requiresMoonTrackCompletion,
      requiresVenusTrackCompletion: gameReq.requiresVenusTrackCompletion,
      // Fork: a create form loaded before the update still sends the boolean showOtherPlayersVP
      showVP: isShowVP(gameReq.showVP) ? gameReq.showVP : showVPFromLegacy((gameReq as {showOtherPlayersVP?: boolean}).showOtherPlayersVP),
      showTimers: gameReq.showTimers,
      // Only meaningful with an AI player; never opens up the private log of humans
      aiAnalysis: gameReq.aiAnalysis === true && gameReq.players.some((p) => isAiLevel(p.aiLevel)),
      shuffleMapOption: gameReq.shuffleMapOption,
      solarPhaseOption: gameReq.solarPhaseOption,
      soloTR: gameReq.soloTR,
      startingCeos: gameReq.startingCeos,
      startingCorporations: gameReq.startingCorporations,
      startingPreludes: gameReq.startingPreludes,
      starWarsExpansion: gameReq.expansions.starwars,
      turmoilExtension: gameReq.expansions.turmoil,
      twoCorpsVariant: gameReq.twoCorpsVariant,
      theme: gameReq.theme ?? DEFAULT_THEME,
      duneModules: gameReq.duneModules ?? [],
      underworldExpansion: gameReq.expansions.underworld,
      deltaProjectExpansion: gameReq.expansions.deltaProject,
      undoOption: gameReq.undoOption,
      venusNextExtension: gameReq.expansions.venus,
    };
    // KI-relevante Schalter gelten nur dort, wo sie wirken – dieselbe Regel wie die Prüfung im Formular
    // (aiOptionsInEffect). Ein ausgeblendeter, aber gesetzter Schalter darf ein KI-Spiel nie blockieren.
    return {...options, ...aiOptionsInEffect(gameReq)};
  }

  /**
   * Validates that each custom list can deal every player their starting cards.
   *
   * Throws a bad request `RouteError` naming the minimum size when a list is too small. Matches the checks in
   * CreateGameForm.
   */
  public validateCustomLists(gameReq: NewGameConfig): void {
    const playerCount = gameReq.players.length;

    function validate(list: ReadonlyArray<unknown> | undefined, perPlayerCount: number, type: string): void {
      if (list === undefined) {
        return;
      }
      const required = playerCount * perPlayerCount;
      if (list.length > 0 && list.length < required) {
        throw RouteError.badRequest(`Must select at least ${required} ${type}`);
      }
    }
    validate(gameReq.customCorporationsList, gameReq.startingCorporations, 'corporations');
    validate(gameReq.customPreludes, gameReq.startingPreludes, 'preludes');
    validate(gameReq.customCeos, Math.max(gameReq.startingCeos ?? 0, CEO_CARDS_DEALT_PER_PLAYER), 'CEOs');
  }

  // TODO(kberg): much of this code can be moved outside of handler, and that
  // would be better.
  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    if (!this.isWithinQuota(ctx)) {
      responses.quotaExceeded(req, res);
      return;
    }

    const body = await readBody(req);
    try {
      const gameReq = JSON.parse(body) as NewGameConfig;
      const game = await this.createGame(gameReq, ctx);
      responses.writeJson(res, ctx, Server.getSimpleGameModel(game));
    } catch (error) {
      if (error instanceof RouteError) {
        throw error;
      }
      responses.internalServerError(req, res, error);
    }
  }

  /** Whether one more game fits into the quota (GAME_QUOTA) of this client */
  public isWithinQuota(ctx: Context): boolean {
    if (this.isExempt(ctx.ip)) {
      return true;
    }
    return this.quotaHandlers.every((handler) => handler.isWithinQuota(ctx));
  }

  /**
   * Validates the request and creates the game; shared by this route and the lobby (server/lobby), which
   * starts a game with the create form's settings once all seats are taken. Counts against the quota.
   * Throws a `RouteError` for invalid settings.
   */
  public async createGame(gameReq: NewGameConfig, ctx: Context): Promise<IGame> {
    this.validateCustomLists(gameReq);
    if (gameReq.escapeVelocity !== undefined && hasNegativeEscapeVelocityOption(gameReq.escapeVelocity)) {
      throw RouteError.badRequest('Escape Velocity values cannot be negative.');
    }
    // Older API clients send only `board` (see pickBoard), so `boards` may be missing
    if (Array.isArray(gameReq.boards) && gameReq.boards.length === 0) {
      throw RouteError.badRequest('Must select at least one board');
    }
    // Same rule as the create-game form (common/theme/Theme.ts): Dune only on Arrakis with the expansions it has texts for
    if (gameReq.theme !== undefined && !isTheme(gameReq.theme)) {
      throw RouteError.badRequest(`Unknown theme "${String(gameReq.theme)}" (known: ${THEMES.join(', ')})`);
    }
    const themeErrors = themeConflicts(gameReq.theme ?? DEFAULT_THEME, boardPool(gameReq.boards, (gameReq as {board?: unknown}).board), gameReq.expansions);
    if (themeErrors.length > 0) {
      throw RouteError.badRequest(themeErrors.join(' '));
    }
    const duneErrors = duneModuleConflicts(gameReq.theme ?? DEFAULT_THEME, gameReq.duneModules);
    if (duneErrors.length > 0) {
      throw RouteError.badRequest(duneErrors.join(' '));
    }
    // A game of AI players only plays itself without pause and keeps the server busy for everyone.
    // The create form always has at least one human; only an admin may start such a game (e.g. for tests).
    if (gameReq.players.every((p) => isAiLevel(p.aiLevel)) && !this.isServerIdValid(ctx)) {
      throw RouteError.badRequest('A game needs at least one human player');
    }
    const gameId = safeCast(generateRandomId('g'), isGameId);
    const spectatorId = safeCast(generateRandomId('s'), isSpectatorId);
    const players = gameReq.players.map((p) => {
      const aiLevel = isAiLevel(p.aiLevel) ? p.aiLevel : undefined;
      const player = new Player(
        aiLevel === undefined ? p.name : aiPlayerName(p.name, aiLevel),
        p.color,
        p.beginner,
        Number(p.handicap), // For some reason handicap is coming up a string.
        safeCast(generateRandomId('p'), isPlayerId),
      );
      player.aiLevel = aiLevel;
      return player;
    });
    let firstPlayerIdx = 0;
    for (let i = 0; i < gameReq.players.length; i++) {
      if (gameReq.players[i].first === true) {
        firstPlayerIdx = i;
        break;
      }
    }

    // Board drawn from the board seed of the request: the same board the preview on the page showed
    const boardRng = boardRandom(gameReq.boardSeed);
    const gameOptions = ApiCreateGame.gameOptions(gameReq, pickBoard(gameReq, boardRng));
    // Same decision as the create form (common/ai/aiCompatibility.ts); binding, stored with each AI player
    const aiPlayers = players.filter((player) => player.aiLevel !== undefined);
    if (aiPlayers.length > 0) {
      const decision = this.decideAiEngine(gameReq, gameOptions.boardName);
      // Only the Rust AI plays: any other decision gets no AI seats at all
      if (decision.engine !== 'rust') {
        throw RouteError.badRequest(`AI players are not available with: ${decision.reasons.map(aiBlockerText).join(', ') || 'this server (no Rust AI installed)'}`);
      }
      banRustUnknownCards(gameOptions);
      // The setup check of the Rust mirror is the last word: what it refuses gets no AI, never a silent TypeScript AI
      const mirror = decision.engine === 'rust' ? rustOptionsText(gameOptions, players.length) : undefined;
      if (mirror !== undefined && 'unsupported' in mirror) {
        throw RouteError.badRequest(`AI players are not available with: ${mirror.unsupported}`);
      }
      if (gameOptions.clonedGamedId !== undefined && !gameOptions.clonedGamedId.startsWith('#')) {
        throw RouteError.badRequest('AI players are not available with: a copied game');
      }
      aiPlayers.forEach((player) => player.aiEngine = 'rust');
    }

    try {
      validateCustomMA(gameOptions.customMA, gameOptions.randomMA);
      // Upstream (01398fd91) only checks this while building the game, which ends in a 500 here.
      // Checking it up front keeps the precise message as a 400 the create form can show.
      if (gameOptions.randomMA === RandomMAOptionType.MANUAL) {
        validateCustomMAExpansions(gameOptions.customMA, gameOptions.expansions);
      }
    } catch (e) {
      throw RouteError.badRequest(e instanceof Error ? e.message : String(e));
    }

    let game: IGame;
    if (gameOptions.clonedGamedId !== undefined && !gameOptions.clonedGamedId.startsWith('#')) {
      const serialized = await Database.getInstance().getGameVersion(gameOptions.clonedGamedId, 0);
      game = Cloner.clone(gameId, spectatorId, players, firstPlayerIdx, serialized);
    } else {
      const name = typeof gameReq.name === 'string' ? gameReq.name.trim().slice(0, GAME_NAME_MAX_LENGTH) : undefined;
      game = startGame(players, () => Game.newInstance(gameId, players, players[firstPlayerIdx], spectatorId, gameOptions, StrongRandom.newInstance(), boardRng, name));
    }
    // a cloned game cannot be mirrored by the Rust AI (its setup lies in the past): TS AI
    if (gameOptions.clonedGamedId !== undefined && !gameOptions.clonedGamedId.startsWith('#')) {
      players.forEach((player) => {
        player.aiEngine = undefined;
        player.aiVersion = undefined;
      });
    }
    ctx.gameLoader.add(game);
    // Only games that are actually created count against the quota; exempt addresses never do.
    if (!this.isExempt(ctx.ip)) {
      this.quotaHandlers.forEach((handler) => handler.record(ctx));
    }
    const aiCount = players.filter((player) => player.aiLevel !== undefined).length;
    const expansions = Object.entries(gameOptions.expansions)
      .filter(([, enabled]) => enabled)
      .map(([name]) => name)
      .join(',');
    logGameLifecycle('created', {
      id: game.id,
      mode: gameOptions.clonedGamedId === undefined ? 'new' : 'clone',
      clone: gameOptions.clonedGamedId,
      players: game.players.length,
      humans: game.players.length - aiCount,
      ai: aiCount,
      board: gameOptions.boardName,
      expansions,
    });
    return game;
  }
}

