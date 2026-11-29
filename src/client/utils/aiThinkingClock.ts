import {ref} from 'vue';

// The countdown needs no more: higher rates only cost frames, the last digits can't be read anyway
const FRAMES_PER_SECOND = 30;
const FRAME_MS = 1000 / FRAMES_PER_SECOND;

/** Shared time of all AI countdowns, so only the numbers re-render and not the log rows. */
export const aiThinkingNow = ref(Date.now());

type Countdown = {deadline: () => number};

const countdowns = new Set<Countdown>();
let frame: number | undefined;

function tick(): void {
  const now = Date.now();
  const running = [...countdowns].some((countdown) => countdown.deadline() > now);
  // The last step always shows: the countdown ends on 0, not on a value from the previous update
  if (!running || now - aiThinkingNow.value >= FRAME_MS) {
    aiThinkingNow.value = now;
  }
  // Only while a countdown runs: a per-frame update without end forced the whole page to be composited anew in
  // every frame, which dropped frames (visible as flicker) even when no AI was thinking
  frame = running ? window.requestAnimationFrame(tick) : undefined;
}

/** Runs the shared clock until every countdown has reached its deadline; call again when a deadline moves. */
export function startAiThinkingClock(): void {
  aiThinkingNow.value = Date.now();
  if (frame === undefined && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    frame = window.requestAnimationFrame(tick);
  }
}

/**
 * Adds a countdown to the shared clock and starts it.
 *
 * Returns the function that removes the countdown again; the clock stops with the last one.
 */
export function subscribeAiThinkingClock(deadline: () => number): () => void {
  const countdown = {deadline};
  countdowns.add(countdown);
  startAiThinkingClock();
  return () => {
    countdowns.delete(countdown);
    if (countdowns.size === 0 && frame !== undefined) {
      window.cancelAnimationFrame(frame);
      frame = undefined;
    }
  };
}
