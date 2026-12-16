/**
 * Countdowns that stay correct when iOS pauses the app. A running timer stores
 * the clock time it ends, so the time left is always worked out fresh.
 */
import type { Timer } from '../data/saveSchema.ts';

/** Starts a countdown now. */
export function startTimer(purpose: Timer['purpose'], seconds: number, now: number): Timer {
  const totalMs = seconds * 1000;
  return { purpose, totalMs, leftMs: totalMs, endsAt: now + totalMs };
}

/** Milliseconds left, never below zero. */
export function remainingMs(timer: Timer, now: number): number {
  return timer.endsAt === null ? timer.leftMs : Math.max(0, timer.endsAt - now);
}

/** Stops the countdown where it is. */
export function pauseTimer(timer: Timer, now: number): Timer {
  return { ...timer, leftMs: remainingMs(timer, now), endsAt: null };
}

/** Carries on from where the countdown was paused. */
export function resumeTimer(timer: Timer, now: number): Timer {
  return { ...timer, endsAt: now + timer.leftMs };
}
