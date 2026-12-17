/** Turns exercises into session steps, and measures how long they take. */
import type { Exercise, GameData } from '../data/gameDataSchema.ts';
import type { Progress, SessionStep } from '../data/saveSchema.ts';
import { getExercise } from './library.ts';
import { exerciseProgress } from './progression.ts';

/** Minutes for an amount of a timed exercise, or null for reps and short holds. */
function timedMinutes(data: GameData, exercise: Exercise, amount: number): number | null {
  if (exercise.metric === 'minutes') return amount;
  if (exercise.metric === 'rounds') return amount * data.rules.schedule.minutesPerRound;
  return null;
}

/**
 * Makes a step at the exercise's current target. With `maxMinutes`, a timed
 * exercise is shortened to fit.
 */
export function makeStep(data: GameData, progress: Progress, exercise: Exercise, maxMinutes = Infinity): SessionStep {
  const { target } = exerciseProgress(progress, exercise);
  const perUnit = timedMinutes(data, exercise, 1);
  const longest = perUnit === null ? target : Math.max(1, Math.floor(maxMinutes / perUnit));
  return {
    exerciseId: exercise.id,
    sets: exercise.sets,
    amount: Math.min(target, longest),
    results: [],
    effort: null,
    goodForm: null,
    trial: false,
    status: 'todo',
  };
}

/** Minutes set aside for a step. Reps and holds get the standard allowance for one exercise. */
export function stepMinutes(data: GameData, step: SessionStep): number {
  const { exercise } = getExercise(data, step.exerciseId);
  return timedMinutes(data, exercise, step.amount) ?? data.rules.schedule.minutesPerStrengthExercise;
}
