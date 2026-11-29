import {ref} from 'vue';

/**
 * One shared tick per second for all clocks of the page.
 *
 * Each clock with its own interval ticked at its own moment, so the page painted once per clock and second;
 * on the shared tick all clocks change in the same frame.
 */
export const secondTick = ref(0);

let subscribers = 0;
let intervalId: number | undefined;

/** Starts the shared tick for one more clock; returns the function that removes the clock again. */
export function subscribeSecondClock(): () => void {
  subscribers++;
  if (intervalId === undefined) {
    intervalId = window.setInterval(() => secondTick.value++, 1000);
  }
  let subscribed = true;
  return () => {
    if (!subscribed) {
      return;
    }
    subscribed = false;
    subscribers--;
    if (subscribers === 0 && intervalId !== undefined) {
      window.clearInterval(intervalId);
      intervalId = undefined;
    }
  };
}
