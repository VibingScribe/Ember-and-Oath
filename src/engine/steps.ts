/** Turns exercises into session steps, and measures how long they take. */
import type { Exercise, GameData } from '../data/gameDataSchema.ts';
import type { SessionStep } from '../data/saveSchema.ts';
import { getExercise } from './library.ts';

/** Minutes for an amount of a timed exercise, or null for reps and short holds. */
function timedMinutes(data: GameData, exercise: Exercise, amount: number): number | null {
  if (exercise.metric === 'minutes') return amount;
  if (exercise.metric === 'rounds') return amount * data.rules.schedule.minutesPerRound;
  return null;
}

/**
 * Makes a step at the exercise's current target, shortened to fit the minutes
 * available. Until Milestone 2 makes targets move, that target is always the start.
 */
export function makeStep(data: GameData, exercise: Exercise, maxMinutes: number): SessionStep {
  const perUnit = timedMinutes(data, exercise, 1);
  const longest = perUnit === null ? exercise.start : Math.max(1, Math.floor(maxMinutes / perUnit));
  return {
    exerciseId: exercise.id,
    sets: exercise.sets,
    amount: Math.min(exercise.start, longest),
    results: [],
    effort: null,
    status: 'todo',
  };
}

/** Minutes set aside for a step. Reps and holds get the standard allowance for one exercise. */
export function stepMinutes(data: GameData, step: SessionStep): number {
  const { exercise } = getExercise(data, step.exerciseId);
  return timedMinutes(data, exercise, step.amount) ?? data.rules.schedule.minutesPerStrengthExercise;
}
