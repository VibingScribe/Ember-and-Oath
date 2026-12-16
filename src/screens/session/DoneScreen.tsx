/** What was just logged. XP, loot and the fuller "What changed" screen arrive in Milestone 3. */
import { ScreenTitle } from '../../components/controls.tsx';
import { describeResults } from '../../components/format.ts';
import { gameData } from '../../data/gameData.ts';
import type { SaveData, SessionEvent } from '../../data/saveSchema.ts';
import type { Day } from '../../engine/days.ts';
import { getExercise } from '../../engine/library.ts';
import { weekProgress } from '../../engine/week.ts';

export function DoneScreen(props: { save: SaveData; event: SessionEvent; today: Day; saved: boolean; onClose: () => void }) {
  const { save, event } = props;
  const { goal, done } = weekProgress(gameData, save.weeks, save.events, props.today);
  return (
    <main className="page session">
      <ScreenTitle>Quest complete</ScreenTitle>
      <p>
        {event.kind === 'recovery' ? 'Rest is part of training.' : `${done} of ${goal} ${goal === 1 ? 'session' : 'sessions'} this week.`}
      </p>
      <ul className="done-list">
        {event.steps.map((step) => {
          const { exercise } = getExercise(gameData, step.exerciseId);
          return (
            <li key={step.exerciseId}>
              {exercise.name}
              <small>
                {step.status === 'hurt' && 'Stopped for pain. Switched off until you turn it back on in Settings. '}
                {(step.status !== 'hurt' || step.results.length > 0) && describeResults(exercise, step.results)}
              </small>
            </li>
          );
        })}
      </ul>
      {props.saved && <p role="status">✓ Saved on this phone</p>}
      <button type="button" className="primary" onClick={props.onClose}>
        Back to camp
      </button>
    </main>
  );
}
