import prometheus from '@prometheus-io/client';
import {Clock} from '../../common/Timer';
import {paths} from '../../common/app/paths';
import {Request} from '../Request';
import {Response} from '../Response';
import {SessionId} from '../auth/Session';
import {GameLoader} from '../database/GameLoader';
import {ApiCloneableGame} from '../routes/ApiCloneableGame';
import {ApiCreateGame} from '../routes/ApiCreateGame';
import {SERVER_EXTENSIONS} from '../../genfiles/extensionsServer';
import {ApiGame} from '../routes/ApiGame';
import {ApiGameDeletion} from '../routes/ApiGameDeletion';
import {ApiGameHistory} from '../routes/ApiGameHistory';
import {ApiAiFeedback} from '../routes/ApiAiFeedback';
import {ApiGameLogs} from '../routes/ApiGameLogs';
import {ApiReplay} from '../routes/ApiReplay';
import {ApiAdminDeleteGame} from '../routes/ApiAdminDeleteGame';
import {ApiAdminGames} from '../routes/ApiAdminGames';
import {ApiAdminCompactGame} from '../routes/ApiAdminCompactGame';
import {ApiAdminDashboard} from '../routes/ApiAdminDashboard';
import {DASHBOARD_SECTIONS, dashboardSectionPath} from '../../common/admin/dashboardSections';
import {ApiAdminLiveLoad} from '../routes/ApiAdminLiveLoad';
import {ApiAdminRestart} from '../routes/ApiAdminRestart';
import {ApiAdminRustAiUpdate} from '../routes/ApiAdminRustAiUpdate';
import {ApiAdminTrainingShare} from '../routes/ApiAdminTrainingShare';
import {ApiFeedback} from '../feedback/ApiFeedback';
import {ApiFeedbackConfig} from '../feedback/ApiFeedbackConfig';
import {FEEDBACK_PATHS} from '../../common/feedback/feedbackPaths';
import {ApiAdminUpdate} from '../routes/ApiAdminUpdate';
import {ApiAdminServerLogo} from '../routes/ApiAdminServerLogo';
import {ApiAdminSettings} from '../routes/ApiAdminSettings';
import {ApiAdminImportGame} from '../routes/ApiAdminImportGame';
import {ImportedScreenshot} from '../routes/ImportedScreenshot';
import {InstallScript} from '../routes/InstallScript';
import {ApiGames} from '../routes/ApiGames';
import {ApiHeapSnapshot} from '../routes/ApiHeapSnapshot';
import {ApiIPs} from '../routes/ApiIPs';
import {ApiLobby} from '../routes/ApiLobby';
import {ApiLobbyChat} from '../routes/ApiLobbyChat';
import {ApiLobbyPush} from '../routes/ApiLobbyPush';
import {ApiAdminChatWords} from '../routes/ApiAdminChatWords';
import {LobbySubPage} from '../routes/LobbySubPage';
import {LOBBY_CREATE_PATH, LOBBY_ROOM_PATH} from '../../common/lobby/lobbyUrl';
import {themeOfPath, withoutTheme} from '../../common/theme/themeUrl';
import {ApiLogout} from '../routes/ApiLogout';
import {ApiAdminLogout} from '../routes/ApiAdminLogout';
import {ApiAdminMusic} from '../routes/ApiAdminMusic';
import {ApiMusic} from '../routes/ApiMusic';
import {ServeMusic} from '../routes/ServeMusic';
import {ApiAdminPush} from '../routes/ApiAdminPush';
import {ApiAdminPlayerAliases} from '../routes/ApiAdminPlayerAliases';
import {ApiAdminSession} from '../routes/ApiAdminSession';
import {ApiDevTools} from '../routes/ApiDevTools';
import {ApiMetrics} from '../routes/ApiMetrics';
import {ApiPlayer} from '../routes/ApiPlayer';
import {ApiProfile} from '../routes/ApiProfile';
import {ApiSpectator} from '../routes/ApiSpectator';
import {ApiStats} from '../routes/ApiStats';
import {ApiBoardPreview} from '../routes/ApiBoardPreview';
import {ApiStatsBoard} from '../routes/ApiStatsBoard';
import {ApiStatsGames} from '../routes/ApiStatsGames';
import {ApiWaitingFor} from '../routes/ApiWaitingFor';
import {ApiStatus} from '../routes/ApiStatus';
import {ApiAiSupport} from '../routes/ApiAiSupport';
import {Autopass} from '../routes/Autopass';
import {DiscordAuth} from '../routes/DiscordAuth';
import {GameHandler} from '../routes/Game';
import {Context, IHandler} from '../routes/IHandler';
import {LoadGame} from '../routes/LoadGame';
import {Login} from '../routes/Login';
import {CancelAction} from '../routes/CancelAction';
import {PlayerInput} from '../routes/PlayerInput';
import {Reset} from '../routes/Reset';
import {ServeApp} from '../routes/ServeApp';
import {ServeCardView} from '../routes/ServeCardView';
import {ApiAiTrainingGame} from '../routes/ApiAiTrainingGame';
import {ApiDecisionLog} from '../routes/ApiDecisionLog';
import {ServeAsset} from '../routes/ServeAsset';
import {serverId} from '../utils/server-ids';
import {adminCookieName} from './auth/adminCookie';
import {newIpBlocklist} from './IPBlocklist';
import {newIpTracker} from './IPTracker';
import {SessionManager} from './auth/SessionManager';
import * as authcookies from './auth/authcookies';
import {DiscordUser} from './auth/discord';
import {clientAddress} from './clientAddress';
import {setSecurityHeaders} from './securityHeaders';
import * as responses from './responses';
import {EndGameLog} from '../routes/EndGameLog';
import {UrlParams} from '../routes/UrlParams';

const metrics = {
  request_count: new prometheus.Counter({
    name: 'http_request_count',
    help: 'Request count',
    registers: [prometheus.register],
    labelNames: ['path', 'method'] as const,
  }),
  request_bytes: new prometheus.Histogram({
    name: 'http_request_bytes',
    help: 'Request bytes',
    registers: [prometheus.register],
    labelNames: ['path'] as const,
    buckets: [64, 256, 1024, 4096, 16384, 65536, 262144, 1048576, 4194304],
  }),
  latency: new prometheus.Histogram({
    name: 'http_request_latency',
    help: 'Request latency in milliseconds',
    registers: [prometheus.register],
    labelNames: ['path'] as const,
    buckets: [0, 0.1, 0.5, 1, 5, 10, 50, 100, 500, 1000, 2500, 5000, 10000, 20000],
  }),
  response_count: new prometheus.Counter({
    name: 'http_response_count',
    help: 'Response count',
    registers: [prometheus.register],
    labelNames: ['code', 'path', 'method'] as const,
  }),
  response_bytes: new prometheus.Histogram({
    name: 'http_response_bytes',
    help: 'Response bytes',
    registers: [prometheus.register],
    labelNames: ['path'] as const,
    buckets: [64, 256, 1024, 4096, 16384, 65536, 262144, 1048576, 4194304],
  }),
};


const clock = new Clock();

const ips = (process.env.IP_BLOCKLIST ?? '').trim().split(' ');
const ipBlocklist = newIpBlocklist(ips);
const ipTracker = newIpTracker();

const handlers: Map<string, IHandler> = new Map(
  [
    ['', ServeApp.INSTANCE],
    [paths.ADMIN, ServeApp.INSTANCE],
    [paths.ADMIN_RAW, ServeApp.INSTANCE],
    [paths.ADMIN_MUSIC, ServeApp.INSTANCE],
    [paths.ADMIN_PUSH, ServeApp.INSTANCE],
    [paths.ADMIN_PLAYERS, ServeApp.INSTANCE],
    [paths.ADMIN_AI, ServeApp.INSTANCE],
    [paths.ADMIN_DASHBOARD, ServeApp.INSTANCE],
    [paths.ADMIN_SETTINGS, ServeApp.INSTANCE],
    [paths.API_ADMIN_DELETE_GAME, ApiAdminDeleteGame.INSTANCE],
    [paths.API_ADMIN_GAMES, ApiAdminGames.INSTANCE],
    [paths.API_ADMIN_COMPACT_GAME, ApiAdminCompactGame.INSTANCE],
    ...DASHBOARD_SECTIONS.map((section) => [dashboardSectionPath(section), ApiAdminDashboard.forSection(section)] as const),
    [paths.API_ADMIN_IMPORT_GAME, ApiAdminImportGame.INSTANCE],
    [paths.API_ADMIN_LIVE_LOAD, ApiAdminLiveLoad.INSTANCE],
    [paths.API_ADMIN_LOGOUT, ApiAdminLogout.INSTANCE],
    [paths.API_ADMIN_MUSIC, ApiAdminMusic.INSTANCE],
    [paths.API_ADMIN_PLAYER_ALIASES, ApiAdminPlayerAliases.INSTANCE],
    [paths.API_ADMIN_PUSH, ApiAdminPush.INSTANCE],
    [paths.API_ADMIN_RESTART, ApiAdminRestart.INSTANCE],
    [paths.API_ADMIN_RUST_AI_UPDATE, ApiAdminRustAiUpdate.INSTANCE],
    [paths.API_ADMIN_TRAINING_SHARE, ApiAdminTrainingShare.INSTANCE],
    [FEEDBACK_PATHS.send, ApiFeedback.INSTANCE],
    [FEEDBACK_PATHS.config, ApiFeedbackConfig.INSTANCE],
    [paths.API_ADMIN_SERVER_LOGO, ApiAdminServerLogo.INSTANCE],
    [paths.API_ADMIN_SESSION, ApiAdminSession.INSTANCE],
    [paths.API_ADMIN_SETTINGS, ApiAdminSettings.INSTANCE],
    [paths.API_ADMIN_UPDATE, ApiAdminUpdate.INSTANCE],
    [paths.API_CLONEABLEGAME, ApiCloneableGame.INSTANCE],
    [paths.API_CREATEGAME, ApiCreateGame.INSTANCE],
    [paths.API_DEVTOOLS, ApiDevTools.INSTANCE],
    [paths.API_GAME, ApiGame.INSTANCE],
    [paths.API_GAME_DELETION, ApiGameDeletion.INSTANCE],
    [paths.API_GAME_HISTORY, ApiGameHistory.INSTANCE],
    [paths.API_GAME_LOGS, ApiGameLogs.INSTANCE],
    [paths.API_REPLAY, ApiReplay.INSTANCE],
    [paths.API_AI_FEEDBACK, ApiAiFeedback.INSTANCE],
    [paths.AI_TRAINING_GAME, ApiAiTrainingGame.INSTANCE],
    [paths.API_DECISION_LOG, ApiDecisionLog.INSTANCE],
    [paths.DECISION_LOG, ServeApp.INSTANCE],
    [paths.CARD_VIEW, ServeCardView.INSTANCE],
    [paths.API_GAMES, ApiGames.INSTANCE],
    [paths.API_HEAP_SNAPSHOT, ApiHeapSnapshot.INSTANCE],
    [paths.API_IPS, ApiIPs.INSTANCE],
    [paths.API_METRICS, ApiMetrics.INSTANCE],
    [paths.API_MUSIC, ApiMusic.INSTANCE],
    [paths.API_PLAYER, ApiPlayer.INSTANCE],
    [paths.API_STATS, ApiStats.INSTANCE],
    [paths.API_STATS_BOARD, ApiStatsBoard.INSTANCE],
    [paths.API_BOARD_PREVIEW, ApiBoardPreview.INSTANCE],
    [paths.API_STATS_GAMES, ApiStatsGames.INSTANCE],
    [paths.API_STATUS, ApiStatus.INSTANCE],
    [paths.API_AI_SUPPORT, ApiAiSupport.INSTANCE],
    [paths.API_SPECTATOR, ApiSpectator.INSTANCE],
    [paths.API_WAITING_FOR, ApiWaitingFor.INSTANCE],
    [paths.AUTOPASS, Autopass.INSTANCE],
    [paths.CARDS, ServeApp.INSTANCE],
    [paths.END_GAME_LOG, EndGameLog.INSTANCE],
    ['favicon.ico', ServeAsset.INSTANCE],
    // Dune: the global stylesheet stays its own file for the Dune colours (index.html, ServeAsset.ts)
    ['styles.css', ServeAsset.INSTANCE],
    [paths.GAME, GameHandler.INSTANCE],
    [paths.GAMES_OVERVIEW, ServeApp.INSTANCE],
    [paths.HELP, ServeApp.INSTANCE],
    [paths.IMPORTED_SCREENSHOT, ImportedScreenshot.INSTANCE],
    // One-command installer: curl https://<server>/install | sh, irm https://<server>/install | iex
    [paths.INSTALL, InstallScript.INSTANCE],
    [paths.INSTALL_SH, InstallScript.INSTANCE],
    [paths.INSTALL_PS1, InstallScript.INSTANCE],
    [paths.LOAD, ServeApp.INSTANCE],
    [paths.LOBBY, LobbySubPage.LOBBY],
    [paths.LOAD_GAME, LoadGame.INSTANCE],
    [paths.LOGIN, Login.INSTANCE],
    [paths.API_LOBBY, ApiLobby.INSTANCE],
    [paths.API_LOBBY_CHAT, ApiLobbyChat.INSTANCE],
    [paths.API_LOBBY_PUSH, ApiLobbyPush.INSTANCE],
    [paths.API_ADMIN_CHAT_WORDS, ApiAdminChatWords.INSTANCE],
    [paths.API_LOGOUT, ApiLogout.INSTANCE],
    // Service worker (client/sw.ts): push messages of the lobby, notification fallback of the game
    ['sw.js', ServeAsset.INSTANCE],
    [paths.AUTH_DISCORD_CALLBACK, DiscordAuth.INSTANCE],
    [paths.NEW_GAME, ServeApp.INSTANCE],
    [paths.PLAYER, ServeApp.INSTANCE],
    [paths.PLAYER_INPUT, PlayerInput.INSTANCE],
    [paths.PLAYER_CANCEL_ACTION, CancelAction.INSTANCE],
    [paths.API_PROFILE, ApiProfile.INSTANCE],
    [paths.RESET, Reset.INSTANCE],
    [paths.SPECTATOR, ServeApp.INSTANCE],
    [paths.STATS, ServeApp.INSTANCE],
    ['sw.js', ServeAsset.INSTANCE],
    [paths.THE_END, ServeApp.INSTANCE],
    [paths.REPLAY, ServeApp.INSTANCE],
  ],
);
// Routes of the optional extensions present (src/extensions/, see make_extensions.ts)
for (const extension of SERVER_EXTENSIONS) {
  for (const [route, handler] of extension.routes ?? []) {
    handlers.set(route, handler);
  }
}

function getIPAddress(req: Request): string {
  return clientAddress(req);
}

function getHandler(pathname: string): IHandler | undefined {
  const handler: IHandler | undefined = handlers.get(pathname);
  if (handler !== undefined) {
    return handler;
  }
  // Background music: streamed in parts (Range), see ServeMusic.ts
  if (ServeMusic.handles(pathname)) {
    return ServeMusic.INSTANCE;
  }
  if (pathname.startsWith('assets/')) {
    return ServeAsset.INSTANCE;
  }
  if (pathname.startsWith('chunks/')) {
    return ServeAsset.INSTANCE;
  }
  // Invitation links of the lobby carry the room in the path (lobby/room/<id>-<name>)
  if (pathname.startsWith(LOBBY_ROOM_PATH)) {
    return LobbySubPage.ROOM;
  }
  if (pathname === LOBBY_CREATE_PATH || pathname === LOBBY_CREATE_PATH + '/') {
    return LobbySubPage.CREATE;
  }
  // Hashed Vite entry and component stylesheet (build/index.html points at them).
  if (/^main-[A-Za-z0-9_-]+\.js$/.test(pathname)) {
    return ServeAsset.INSTANCE;
  }
  if (/^client-[A-Za-z0-9_-]+\.css$/.test(pathname)) {
    return ServeAsset.INSTANCE;
  }
  return undefined;
}

// Metrics labels must survive a deploy: strip the Vite content hash from build files.
// assets/ stays aggregated as before; chunks keep their logical name.
export function metricsPathOf(pathname: string): string {
  if (pathname.startsWith('assets/')) {
    return 'assets/';
  }
  // Remove the hash part from the name, eg: main-A1b2C3d4.js => main.js
  return pathname.replace(/-[A-Za-z0-9_-]{8}(?=\.(?:js|css)(?:\.map)?$)/, '');
}

function getAuthenticatedUser(req: Request): { user: DiscordUser | undefined; sessionid: SessionId | undefined } {
  const sessionManager = SessionManager.getInstance();
  let user: DiscordUser | undefined = undefined;
  let sessionid: SessionId | undefined = undefined;
  try {
    sessionid = authcookies.extract(req);
    if (sessionid !== undefined) {
      user = sessionManager.get(sessionid);
    }
  } catch (e) {
    console.error('While extracting cookies', e);
  }
  return {user, sessionid};
}

export async function processRequest(req: Request, res: Response): Promise<void> {
  const start = process.hrtime.bigint();
  let metricsPathname = '_unknown_';
  try {
    setSecurityHeaders(res);
    const ipAddress = getIPAddress(req);
    ipTracker.add(ipAddress);
    if (ipBlocklist.isBlocked(ipAddress)) {
      responses.notFound(req, res);
      return;
    }

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    if (req.url === undefined) {
      responses.notFound(req, res);
      return;
    }

    // A world in front of the address (/dune/lobby, /mars/stats, common/theme/themeUrl.ts) is a transparent folder:
    // everything below it is served like the address without it, the page reads the world from its own address
    const requested = new URL(req.url, `http://${req.headers.host}`);
    const theme = themeOfPath(requested.pathname.substring(1));
    const themePrefix = theme === undefined ? '' : '/' + theme;
    if (theme !== undefined) {
      // "/dune" without the slash: the page's relative addresses would point next to the world instead of into it
      if (requested.pathname === themePrefix) {
        responses.redirect(res, themePrefix + '/' + requested.search);
        return;
      }
      req.url = '/' + withoutTheme(requested.pathname.substring(1)) + requested.search;
    }

    const url = new URL(req.url, `http://${req.headers.host}`);

    const pathname = url.pathname.substring(1); // Remove leading '/'
    // "/admin/" and the like: forward to the address without the slash. Served directly, the page would
    // load its styles and scripts relative to the wrong folder.
    const withoutSlash = pathname.replace(/\/+$/, '');
    if (withoutSlash !== pathname && withoutSlash !== '' && getHandler(pathname) === undefined && getHandler(withoutSlash) !== undefined) {
      responses.redirect(res, themePrefix + '/' + withoutSlash + url.search);
      return;
    }
    const handler = getHandler(pathname);
    if (handler !== undefined) {
      metricsPathname = metricsPathOf(pathname);
      const {user, sessionid} = getAuthenticatedUser(req);
      const ctx: Context = {
        url: url,
        clock,
        gameLoader: GameLoader.getInstance(),
        sessionManager: SessionManager.getInstance(),
        ip: getIPAddress(req),
        ipTracker: ipTracker,
        ids: {
          serverId,
        },
        adminToken: authcookies.readCookie(req, adminCookieName),
        sessionid: sessionid,
        user: user,
        urlParams: new UrlParams(url.searchParams),
      };

      await handler.processRequest(req, res, ctx);
    } else {
      responses.notFound(req, res);
    }
  } finally {
    const durationNanos = Number(process.hrtime.bigint() - start);
    const durationMillis = durationNanos / 1_000_000;
    metrics.request_count.inc({path: metricsPathname, method: req.method});
    metrics.request_bytes.observe({path: metricsPathname}, Number(req.headers['content-length'] || 0));
    metrics.response_count.inc({code: res.statusCode.toString(), path: metricsPathname, method: req.method});
    metrics.response_bytes.observe({path: metricsPathname}, Number(res.getHeader('content-length') || 0));
    metrics.latency.observe({path: metricsPathname}, Number(durationMillis));
  }
}
