/** Small helpers that connect screens to the phone: the clock, the game day and the screen lock. */
import { useEffect, useState } from 'react';
import { gameData } from '../data/gameData.ts';
import { gameDay, type Day } from '../engine/days.ts';

const TICK_MS = 250;
const MINUTE_MS = 60_000;

/** Today's game day, straight from the phone's clock. */
export function readToday(): Day {
  return gameDay(new Date(), gameData.rules.schedule.dayStartsAtHour);
}

/** Calls back on a regular beat, and at once when the player returns to the app, because iOS stops timers in the background. */
function useBeat(active: boolean, everyMs: number, onBeat: () => void): void {
  useEffect(() => {
    if (!active) return;
    const beat = setInterval(onBeat, everyMs);
    document.addEventListener('visibilitychange', onBeat);
    return () => {
      clearInterval(beat);
      document.removeEventListener('visibilitychange', onBeat);
    };
    // `onBeat` is left out on purpose: the callbacks here only set state, so any copy of them does the same.
  }, [active, everyMs]);
}

/** The current time, redrawing several times a second while a countdown is running. */
export function useNow(running: boolean): number {
  const [, redraw] = useState(0);
  useBeat(running, TICK_MS, () => redraw(Date.now()));
  return Date.now();
}

/** Today's game day, kept right while the app stays open overnight. */
export function useToday(): Day {
  const [today, setToday] = useState(readToday);
  useBeat(true, MINUTE_MS, () => setToday(readToday()));
  return today;
}

/** Keeps the screen on during a session where the phone allows it. The app works the same without it. */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let mounted = true;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      const granted = await navigator.wakeLock?.request('screen').catch(() => undefined);
      if (mounted) lock = granted;
      else void granted?.release();
    };
    void request();
    // The phone drops the lock whenever the app is hidden, so ask again on return.
    document.addEventListener('visibilitychange', request);
    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, []);
}
