/**
 * Turns a save from an earlier version of the app into the current format. Each
 * step changes one version into the next, and readSave checks the result.
 */
import type { Rng } from '../engine/loot.ts';
import { applySession, NO_PROGRESS } from '../engine/progression.ts';
import { newWallet, receive, sessionRewards } from '../engine/rewards.ts';
import { NEW_STREAK } from '../engine/streak.ts';
import { gameData } from './gameData.ts';
import type { Progress, SaveData, SessionEvent } from './saveSchema.ts';

type Loose = Record<string, unknown>;

/** Adds the fields that version 2 introduced to every exercise in a session or log entry. */
function withNewStepFields(entry: unknown): unknown {
  const { steps, ...rest } = entry as { steps: Loose[] };
  return { ...rest, steps: steps.map((step) => ({ ...step, goodForm: null, trial: false })) };
}

/** Version 1 (Milestone 1) had no progress, Trials or question about form. */
function fromVersion1(save: Loose): Loose {
  return {
    ...save,
    saveVersion: 2,
    progress: NO_PROGRESS,
    session: save.session === null ? null : withNewStepFields(save.session),
    events: (save.events as unknown[]).map(withNewStepFields),
  };
}

/** Version 2 (Milestone 2) had no rewards, streak or Away mode, and weeks held only their goal. */
function fromVersion2(save: Loose): Loose {
  return {
    ...save,
    saveVersion: 3,
    wallet: newWallet(gameData),
    streak: NEW_STREAK,
    weeks: (save.weeks as Loose[]).map((week) => ({ ...week, away: false, result: null, tokensUsed: 0, rewards: [] })),
    away: false,
    news: [],
    events: (save.events as Loose[]).map((event) => ({ ...event, rewards: [] })),
  };
}

/** Brings a save up to date. It may throw on a damaged save, which readSave reports. */
export function upgradeSave(raw: Loose): Loose {
  let save = raw;
  if (save.saveVersion === 1) save = fromVersion1(save);
  if (save.saveVersion === 2) save = fromVersion2(save);
  return save;
}

/**
 * Pays for the training done before rewards existed, as if they had been there
 * all along. The weeks themselves are settled when the game opens (see startDay).
 */
export function creditEarlierTraining(save: SaveData, rng: Rng): SaveData {
  const oldestFirst = [...save.events].sort((a, b) => a.id - b.id);
  const unpaid = new Map(Object.entries(save.progress.mastered));
  const events: SessionEvent[] = [];
  let { wallet } = save;
  for (const event of oldestFirst) {
    const mastered = [...unpaid].filter(([, day]) => day === event.day).map(([skill]) => skill);
    mastered.forEach((skill) => unpaid.delete(skill));
    const rewards = sessionRewards(gameData, wallet, events, event, mastered, rng);
    wallet = receive(wallet, rewards);
    events.push({ ...event, rewards });
  }
  return { ...save, wallet, events, news: events.flatMap((event) => event.rewards) };
}

/**
 * Uses the effort answers saved in Milestone 1, when targets did not move yet.
 * Only the latest result of each exercise counts. Every session back then used
 * the starting target, so adding them all up would jump ahead of real ability.
 */
export function creditFirstSessions(save: SaveData): Progress {
  const latestFirst = [...save.events].sort((a, b) => b.id - a.id);
  const seen = new Set<string>();
  let progress = save.progress;
  for (const event of latestFirst) {
    const steps = event.steps.filter((step) => step.results.length > 0 && !seen.has(step.exerciseId));
    steps.forEach((step) => seen.add(step.exerciseId));
    progress = applySession(gameData, progress, save.profile, { ...event, steps }).progress;
  }
  return progress;
}
