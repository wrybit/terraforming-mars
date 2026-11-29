import {reactive} from 'vue';
import {safeLocalStorage} from '@/client/utils/SafeLocalStorage';
import {isKnownSlowDevice} from '@/client/utils/slowDevice';
import {browserLanguage} from '@/client/utils/browserLanguage';

export type Preferences = {
  learner_mode: boolean,
  enable_sounds: boolean,
  show_alerts: boolean,
  hide_hand: boolean,
  hide_awards_and_milestones: boolean,
  auto_milestones_tab: boolean,
  separate_milestones_log: boolean,
  show_milestone_details: boolean,
  show_award_details: boolean,
  hide_top_bar: boolean,
  remove_background: boolean,
  // Mobile view without frosted glass, large shadows and animations (reduced_effects.less)
  reduced_effects: boolean,
  hide_active_cards: boolean,
  hide_automated_cards: boolean,
  hide_event_cards: boolean,
  hide_tile_confirmation: boolean,
  hide_discount_on_cards: boolean,
  hide_zero_tags: boolean,
  debug_view: boolean,
  symbol_overlay: boolean,
  animated_title: boolean,
  experimental_ui: boolean,
  remember_create_game_settings: boolean,
  // Push messages of the lobby, one switch per kind (LobbyPushKind; sent along with the subscription)
  push_joined: boolean,
  push_request: boolean,
  push_started: boolean,
  // Chime when a lobby message appears inside the page (PushToast.vue); the turn sound is enable_sounds
  toast_sound: boolean,
  lang: string,
}

export type Preference = keyof Preferences;

// Former settings, no longer offered: 'small_cards' (smaller cards), 'magnify_cards' (enlarge on hover),
// 'hide_animated_sidebar' (coloured sidebar on one's turn – the sidebar became the icon group without a background)
const REMOVED_PREFERENCES: ReadonlyArray<string> = ['small_cards', 'magnify_cards', 'hide_animated_sidebar'];

// Reduced effects from the start: asked for by the system (less motion) or a device known to be slow
// (slowDevice.ts); a choice of the person in the settings always wins
function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// The fork's defaults: apply to everyone who has never changed a setting themselves
const defaults: Preferences = {
  learner_mode: true,
  enable_sounds: true,
  toast_sound: true,
  show_alerts: true,
  lang: 'en',

  hide_hand: false,
  hide_awards_and_milestones: false,
  // On one's own turn the log box switches to milestones & awards (toggle in that tab)
  auto_milestones_tab: true,
  // Milestones & awards as their own box above the log instead of a tab of the log box (toggle in that box)
  separate_milestones_log: false,
  show_milestone_details: true,
  show_award_details: true,
  hide_top_bar: false,
  remove_background: false,
  reduced_effects: prefersReducedMotion() || isKnownSlowDevice(),
  hide_active_cards: false,
  hide_automated_cards: false,
  hide_event_cards: false,
  hide_tile_confirmation: false,
  hide_discount_on_cards: false,
  // Hide tags with count 0 in the player overview (replaces the former toggle above the player bars)
  hide_zero_tags: true,

  symbol_overlay: false,
  animated_title: true,

  experimental_ui: true,
  debug_view: false,

  // Fork: the create game form keeps restoring the last settings unless switched off
  remember_create_game_settings: true,

  push_joined: true,
  push_request: true,
  push_started: true,
};

export class PreferencesManager {
  public static INSTANCE = new PreferencesManager();
  private readonly _values: Preferences;

  public static resetForTest() {
    this.INSTANCE = new PreferencesManager();
  }

  private constructor() {
    // Reactive so components update when preferences change, without a page refresh.
    this._values = reactive({...defaults});
    // Removed settings: whoever had them on gets the normal cards again (the key would otherwise linger)
    for (const removed of REMOVED_PREFERENCES) {
      safeLocalStorage.removeItem(removed);
    }
    for (const key of Object.keys(defaults) as Array<Preference>) {
      const value = safeLocalStorage.getItem(key);
      if (value) {
        this._set(key, value);
      }
    }
    // Until the person picks a language, the browser's applies; not stored, so a later browser change still applies
    if (!safeLocalStorage.getItem('lang')) {
      this._values.lang = browserLanguage();
    }
  }

  private _set(key: Preference, val: string | boolean) {
    if (key === 'lang') {
      this._values.lang = String(val);
    } else {
      this._values[key] = typeof(val) === 'boolean' ? val : (val === '1');
    }
  }

  // Making this Readonly means that it's Typescript-impossible to
  // set preferences through the fields themselves.
  values(): Readonly<Preferences> {
    return this._values;
  }

  /** True when the person chose this setting on this device; automatic defaults must not override that choice. */
  isChosen(name: Preference): boolean {
    return safeLocalStorage.getItem(name) !== null;
  }

  /** Changes a default for this page view without storing it as a choice (e.g. reduced effects on a slow phone). */
  setDefault(name: Preference, val: boolean): void {
    if (name !== 'lang' && !this.isChosen(name)) {
      this._values[name] = val;
    }
  }

  set(name: Preference, val: string | boolean, setOnChange = false): void {
    // Don't set values if nothing has changed.
    if (setOnChange && this._values[name] === val) {
      return;
    }
    this._set(name, val);
    if (name === 'lang') {
      safeLocalStorage.setItem(name, this._values.lang);
    } else {
      safeLocalStorage.setItem(name, val ? '1' : '0');
    }
  }
}

export function getPreferences(): Readonly<Preferences> {
  return PreferencesManager.INSTANCE.values();
}
