import {LANGUAGE} from '@/common/constants';

// Base language of a browser tag (fr-CA -> fr, pt-BR -> pt) to the game's language code. Keyed by the real
// language codes, not the game's: some game codes are other languages in the browser (br is Breton).
// Chinese has only the simplified translation, Portuguese only the Brazilian one.
const BROWSER_TO_GAME: ReadonlyMap<string, LANGUAGE> = new Map<string, LANGUAGE>([
  ['en', 'en'], ['de', 'de'], ['fr', 'fr'], ['ru', 'ru'], ['pl', 'pl'], ['es', 'es'], ['it', 'it'], ['ko', 'ko'],
  ['nl', 'nl'], ['hu', 'hu'], ['bg', 'bg'], ['fi', 'fi'], ['nb', 'nb'], ['no', 'nb'], ['nn', 'nb'], ['pt', 'br'],
  ['zh', 'cn'], ['uk', 'ua'], ['ja', 'jp'],
]);

/**
 * First browser language the game is translated into, or English.
 *
 * `languages` defaults to the browser's list in the person's order (`navigator.languages`, else `navigator.language`).
 */
export function browserLanguage(languages?: ReadonlyArray<string>): LANGUAGE {
  for (const tag of languages ?? navigatorLanguages()) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    const language = BROWSER_TO_GAME.get(base);
    if (language !== undefined) {
      return language;
    }
  }
  return 'en';
}

function navigatorLanguages(): ReadonlyArray<string> {
  if (typeof navigator === 'undefined') {
    return [];
  }
  if (navigator.languages !== undefined && navigator.languages.length > 0) {
    return navigator.languages;
  }
  return navigator.language ? [navigator.language] : [];
}
