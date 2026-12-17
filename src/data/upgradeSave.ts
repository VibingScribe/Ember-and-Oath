/**
 * Turns a save from an earlier version of the app into the current format. Each
 * step changes one version into the next, and readSave checks the result.
 */
import { applySession, NO_PROGRESS } from '../engine/progression.ts';
import { gameData } from './gameData.ts';
import type { Progress, SaveData } from './saveSchema.ts';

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

/** Brings a save up to date. It may throw on a damaged save, which readSave reports. */
export function upgradeSave(raw: Loose): Loose {
  return raw.saveVersion === 1 ? fromVersion1(raw) : raw;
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
