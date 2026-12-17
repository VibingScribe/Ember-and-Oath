/**
 * Trials: once a day in each branch, the player may try the goal straight away,
 * so a fitter player is not held back. Missing a Trial changes nothing.
 */
import type { Session, SessionEvent, SessionStep } from '../data/saveSchema.ts';
import { stressesAny } from './availability.ts';
import { getExercise, lookUpExercise } from './library.ts';
import { exerciseProgress } from './progression.ts';
import type { Trainee } from './skills.ts';

/** Trials already attempted in a branch today, in finished sessions and in this one. */
function trialsToday({ data }: Trainee, session: Session, events: readonly SessionEvent[], branchId: string): number {
  const earlier = events.filter((event) => event.day === session.day).flatMap((event) => event.steps);
  return [...earlier, ...session.steps].filter(
    (step) =>
      step.trial && step.results.length > 0 && lookUpExercise(data, step.exerciseId)?.branch.id === branchId,
  ).length;
}

/** True when the current exercise may be turned into a Trial. */
export function canTryGoal(
  trainee: Trainee,
  session: Session,
  step: SessionStep,
  events: readonly SessionEvent[],
): boolean {
  const { data, progress } = trainee;
  const { exercise, skill, branch } = getExercise(data, step.exerciseId);
  const isLong = exercise.metric === 'minutes' || exercise.metric === 'rounds';
  return (
    session.kind !== 'recovery' &&
    !(session.kind === 'short' && isLong) &&
    !step.trial &&
    step.results.length === 0 &&
    progress.mastered[skill.id] === undefined &&
    exerciseProgress(progress, exercise).target < exercise.clear &&
    !stressesAny(exercise, session.sore) &&
    trialsToday(trainee, session, events, branch.id) < data.rules.progression.trialsPerBranchPerDay
  );
}
