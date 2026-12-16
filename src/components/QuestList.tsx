/** Lists the parts of a planned quest: warm-up, each exercise with its target, and cooldown. */
import { gameData } from '../data/gameData.ts';
import type { SessionStep } from '../data/saveSchema.ts';
import { stressesAny } from '../engine/availability.ts';
import { getExercise } from '../engine/library.ts';
import type { Plan } from '../engine/planner.ts';
import { describeTarget } from './format.ts';

/** One exercise, with a plain name first and its branch and target below. */
function QuestLine({ step, sore }: { step: SessionStep; sore: readonly string[] }) {
  const { exercise, branch } = getExercise(gameData, step.exerciseId);
  return (
    <li>
      <span>{exercise.name}</span>
      <small>
        {branch.name} · {describeTarget(exercise, step)}
        {stressesAny(exercise, sore) && ' · Go gently'}
      </small>
    </li>
  );
}

/** The whole quest in order. */
export function QuestList({ plan, sore }: { plan: Plan; sore: readonly string[] }) {
  const { warmupMinutes, cooldownMinutes } = gameData.rules.schedule;
  return (
    <ol className="quest-list">
      {plan.warmup.length > 0 && <li className="quest-edge">Warm-up · {warmupMinutes} min</li>}
      {plan.steps.map((step) => (
        <QuestLine key={step.exerciseId} step={step} sore={sore} />
      ))}
      {plan.cooldown.length > 0 && <li className="quest-edge">Cooldown · {cooldownMinutes} min</li>}
    </ol>
  );
}
