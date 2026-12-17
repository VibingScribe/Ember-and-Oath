/**
 * One exercise: how to do it, the set to do now, rest between sets, and the
 * questions that decide the next target.
 */
import { useState } from 'react';
import { Choices, ScreenTitle, Sheet } from '../../components/controls.tsx';
import { describeAmount, describeResults, describeTarget } from '../../components/format.ts';
import { useNow } from '../../components/hooks.ts';
import { gameData } from '../../data/gameData.ts';
import type { Effort, SessionEvent, Session, SessionStep } from '../../data/saveSchema.ts';
import { stressesAny } from '../../engine/availability.ts';
import { getExercise } from '../../engine/library.ts';
import { soreMessage } from '../../engine/messages.ts';
import { reachedGoal } from '../../engine/progression.ts';
import { answerEffort, skipStep, startTrial, swapChoices, swapStep } from '../../engine/session.ts';
import type { Trainee } from '../../engine/skills.ts';
import { remainingMs } from '../../engine/timer.ts';
import { canTryGoal } from '../../engine/trial.ts';
import { CountdownRing } from './CountdownRing.tsx';
import { changeSession } from './SessionScreen.tsx';
import { SetLogger } from './SetLogger.tsx';

export interface ExerciseProps {
  trainee: Trainee;
  session: Session;
  step: SessionStep;
  events: readonly SessionEvent[];
}

export function ExerciseScreen({ trainee, session, step, events }: ExerciseProps) {
  const { exercise, branch } = getExercise(gameData, step.exerciseId);
  const [swapping, setSwapping] = useState(false);
  const resting = session.timer?.purpose === 'rest' ? session.timer : null;
  const restNow = useNow(resting?.endsAt != null);
  const restLeft = resting ? remainingMs(resting, restNow) : 0;
  const setNumber = step.results.length + 1;
  const soreAreas = session.sore.filter((area) => stressesAny(exercise, [area]));
  const notStarted = step.results.length === 0;

  return (
    <>
      <ScreenTitle>{exercise.name}</ScreenTitle>
      <p className="hint">
        {branch.title} · {branch.name} · {describeTarget(exercise, step)}
      </p>
      <p>{exercise.how}</p>
      {step.trial && <p className="note">Trial: meet the goal in every set. If you miss it, nothing changes.</p>}
      {soreAreas.length > 0 && <p className="note">{soreMessage(gameData, soreAreas)}</p>}

      {setNumber > step.sets ? (
        <AfterQuestions trainee={trainee} session={session} step={step} />
      ) : resting && restLeft > 0 ? (
        <>
          <CountdownRing leftMs={restLeft} totalMs={resting.totalMs} label="rest" />
          <button type="button" className="primary" onClick={() => changeSession((current) => ({ ...current, timer: null }))}>
            Start set {setNumber} now
          </button>
        </>
      ) : (
        <SetLogger key={`${setNumber}-${step.trial}`} session={session} exercise={exercise} step={step} setNumber={setNumber} />
      )}

      {setNumber <= step.sets && (
        <div className="button-row">
          {notStarted && (
            <button type="button" onClick={() => setSwapping(true)}>
              Swap
            </button>
          )}
          <button type="button" onClick={() => changeSession(skipStep)}>
            {notStarted ? 'Skip' : 'Leave the rest out'}
          </button>
        </div>
      )}
      {canTryGoal(trainee, session, step, events) && (
        <button type="button" className="quiet" onClick={() => changeSession((current) => startTrial(gameData, current))}>
          Feeling strong? Try the goal: {describeAmount(exercise, exercise.clear)}
        </button>
      )}
      {step.trial && notStarted && (
        <button
          type="button"
          className="quiet"
          onClick={() => changeSession((current) => swapStep(trainee, current, exercise.id))}
        >
          Go back to my target
        </button>
      )}
      {swapping && <SwapSheet trainee={trainee} session={session} onClose={() => setSwapping(false)} />}
    </>
  );
}

/**
 * The question about effort after the last set. When the goal was met on the way
 * to mastering a skill, it also asks about form, because mastery needs both.
 */
function AfterQuestions({ trainee, session, step }: Omit<ExerciseProps, 'events'>) {
  const { exercise, skill } = getExercise(gameData, step.exerciseId);
  const [effort, setEffort] = useState<Effort | null>(null);
  const [form, setForm] = useState<'yes' | 'no' | null>(null);
  const asksForm =
    reachedGoal(gameData, step) &&
    trainee.progress.mastered[skill.id] === undefined &&
    !stressesAny(exercise, session.sore);
  const ready = effort !== null && (!asksForm || form !== null);
  return (
    <>
      <p className="note">
        Done: {describeResults(exercise, step.results)}
        {asksForm && '. You reached the goal!'}
      </p>
      <Choices<Effort>
        legend="How did that feel?"
        layout="stack"
        choices={[
          { value: 'easy', label: 'Too easy' },
          { value: 'right', label: 'About right' },
          { value: 'hard', label: 'Very hard' },
        ]}
        value={effort}
        onChange={setEffort}
      />
      {asksForm && (
        <Choices
          legend="Did your form stay good in every set?"
          layout="row"
          choices={[
            { value: 'yes', label: 'Yes' },
            { value: 'no', label: 'Not quite' },
          ]}
          value={form}
          onChange={setForm}
        />
      )}
      <button
        type="button"
        className="primary"
        disabled={!ready}
        onClick={() =>
          effort && changeSession((current) => answerEffort(current, effort, asksForm ? form === 'yes' : null))
        }
      >
        Next
      </button>
    </>
  );
}

/** Other exercises for the same skill, or the reason there are none. */
function SwapSheet({ trainee, session, onClose }: { trainee: Trainee; session: Session; onClose: () => void }) {
  const { choices, message } = swapChoices(gameData, session, trainee.profile);
  const run = (change: (current: Session) => Session) => {
    onClose();
    changeSession(change);
  };
  return (
    <Sheet title={choices.length ? 'Swap for' : 'No swap today'} onClose={onClose}>
      {message && <p>{message}</p>}
      <div className="button-stack">
        {choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            className="swap-choice"
            onClick={() => run((current) => swapStep(trainee, current, choice.id))}
          >
            <span>
              {choice.name}
              <small>{stressesAny(choice, session.sore) ? `${choice.how} Go gently.` : choice.how}</small>
            </span>
          </button>
        ))}
        {!choices.length && (
          <button type="button" onClick={() => run(skipStep)}>
            Skip this exercise
          </button>
        )}
        <button type="button" className="quiet" onClick={onClose}>
          Keep this one
        </button>
      </div>
    </Sheet>
  );
}
