import {appRootUrl} from '@/client/theme/themeChoice';
import {createApp, defineAsyncComponent} from 'vue';
import {handleRenderError} from '@/client/utils/renderErrors';

// Dune: the global Less is not bundled here but built as styles.css (npm run make:css), linked in index.html:
// the Dune theme swaps exactly that stylesheet for its recoloured copy (applyTheme.ts). Vite bundles the component styles.
import App from '@/client/components/App.vue';
import {getPreferences} from '@/client/utils/PreferencesManager';

import i18nPlugin from '@/client/plugins/i18n.plugin';
import {startOauth} from '@/client/oauth';
import {installOverlayScrollbars} from '@/client/utils/overlayScrollbars';
import {installAmbientMotion} from '@/client/utils/ambientMotion';
const PlayerInputFactory = defineAsyncComponent(() => import('@/client/components/PlayerInputFactory.vue'));

// A deploy replaces the hashed chunks. An already open tab still runs the old entry and cannot
// load them any more: reload once to pick up the new entry instead of leaving a broken page.
const PRELOAD_RELOAD_KEY = 'vite-preload-reload';
let preloadReloadTriggered = false;
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (preloadReloadTriggered) {
    return;
  }
  preloadReloadTriggered = true;
  try {
    if (sessionStorage.getItem(PRELOAD_RELOAD_KEY) === '1') {
      return;
    }
    sessionStorage.setItem(PRELOAD_RELOAD_KEY, '1');
  } catch {
    // Storage unavailable: the in-memory guard still prevents a loop on this page.
  }
  window.location.reload();
});
// A successful load clears the guard, so the next deploy can recover as well.
window.setTimeout(() => {
  try {
    sessionStorage.removeItem(PRELOAD_RELOAD_KEY);
  } catch {
    // Nothing to clear.
  }
}, 10_000);

declare global {
  interface Window {
    _translations: { [key: string]: string } | undefined;
  }
}

async function bootstrap() {
  const lang = getPreferences().lang;
  // Real language tag, so the browser hyphenates long words (CSS hyphens: auto) and reads text correctly
  const htmlLang: Record<string, string> = {cn: 'zh-Hans', br: 'pt-BR', jp: 'ja', ua: 'uk', ko: 'ko'};
  document.documentElement.lang = htmlLang[lang] ?? lang;

  // Also for English: src/locales/en/ holds optional overrides of single English texts
  try {
    window._translations = await fetch(`assets/locales/${lang}.json`).then((res) => res.json());
  } catch (err) {
    console.warn(`Cannot load ${lang} translations. See network for details.`);
  }

  const app = createApp(App);
  app.config.errorHandler = handleRenderError;

  app.use(i18nPlugin);

  app.component('PlayerInputFactory', PlayerInputFactory);

  if (window.isSecureContext && 'serviceWorker' in navigator) {
    window.addEventListener('load', function() {
      // One worker for the whole app: below /dune/ or /mars/ it would be a second one (common/theme/themeUrl.ts)
      navigator.serviceWorker.register(new URL('sw.js', appRootUrl()).href).then(function(registration) {
        console.log('registered the service worker', registration);
      });
    });
  }

  app.mount('#app');
  // Endless decorative animations on a shared 30 Hz clock, paused while idle (ambientMotion.ts)
  installAmbientMotion();
  installOverlayScrollbars();

  window.onload = startOauth;
}

bootstrap();
