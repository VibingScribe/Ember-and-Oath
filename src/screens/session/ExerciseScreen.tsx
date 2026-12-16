/**
 * One exercise: how to do it, the set to do now, rest between sets, and the
 * question about effort. Timed exercises add a countdown.
 */
import { useState } from 'react';
import { Choices, ScreenTitle, Sheet, Stepper } from '../../components/controls.tsx';
import { describeAmount, describeResults, describeTarget } from '../../components/format.ts';
import { useNow } from '../../components/hooks.ts';
import { gameData } from '../../data/gameData.ts';
import type { Exercise } from '../../data/gameDataSchema.ts';
import type { Effort, Profile, Session, SessionStep } from '../../data/saveSchema.ts';
import { stressesAny } from '../../engine/availability.ts';
import { getExercise } from '../../engine/library.ts';
import { soreMessage } from '../../engine/messages.ts';
import { answerEffort, logSet, skipStep, swapChoices, swapStep } from '../../engine/session.ts';
import { pauseTimer, remainingMs, resumeTimer, startTimer } from '../../engine/timer.ts';
import { CountdownRing } from './CountdownRing.tsx';
import { changeSession } from './SessionScreen.tsx';

/** Highest number the player can enter for one set. Only there to stop a runaway tap. */
const MOST_PER_SET = 999;

export function ExerciseScreen({ session, step, profile }: { session: Session; step: SessionStep; profile: Profile }) {
  const { exercise, branch } = getExercise(gameData, step.exerciseId);
  const [swapping, setSwapping] = useState(false);
  const { timer } = session;
  const resting = timer?.purpose === 'rest' ? timer : null;
  const restNow = useNow(resting?.endsAt != null);
  const restLeft = resting ? remainingMs(resting, restNow) : 0;
  const setNumber = step.results.length + 1;
  const soreAreas = session.sore.filter((area) => stressesAny(exercise, [area]));

  return (
    <>
      <ScreenTitle>{exercise.name}</ScreenTitle>
      <p className="hint">
        {branch.title} · {branch.name} · {describeTarget(exercise, step)}
      </p>
      <p>{exercise.how}</p>
      {soreAreas.length > 0 && <p className="note">{soreMessage(gameData, soreAreas)}</p>}

      {setNumber > step.sets ? (
        <EffortQuestion exercise={exercise} step={step} />
      ) : resting && restLeft > 0 ? (
        <>
          <CountdownRing leftMs={restLeft} totalMs={resting.totalMs} label="rest" />
          <button type="button" className="primary" onClick={() => changeSession((current) => ({ ...current, timer: null }))}>
            Start set {setNumber} now
          </button>
        </>
      ) : (
        <SetLogger key={setNumber} session={session} exercise={exercise} step={step} setNumber={setNumber} />
      )}

      {setNumber <= step.sets && (
        <div className="button-row">
          {step.results.length === 0 && (
            <button type="button" onClick={() => setSwapping(true)}>
              Swap
            </button>
          )}
          <button type="button" onClick={() => changeSession(skipStep)}>
            {step.results.length ? 'Leave the rest out' : 'Skip'}
          </button>
        </div>
      )}
      {swapping && <SwapSheet session={session} profile={profile} onClose={() => setSwapping(false)} />}
    </>
  );
}

/** Seconds in one unit of a timed exercise, or null when it is counted in reps. */
function secondsPerUnit(exercise: Exercise): number | null {
  if (exercise.metric === 'seconds') return 1;
  if (exercise.metric === 'minutes') return 60;
  if (exercise.metric === 'rounds') return gameData.rules.schedule.minutesPerRound * 60;
  return null;
}

/**
 * Logs one set. Reps show the counter straight away. Timed exercises show a
 * countdown first, then the counter already filled with the time done.
 */
function SetLogger(props: { session: Session; exercise: Exercise; step: SessionStep; setNumber: number }) {
  const { exercise, step, setNumber } = props;
  const unit = secondsPerUnit(exercise);
  const timer = props.session.timer?.purpose === 'set' ? props.session.timer : null;
  const running = timer?.endsAt != null;
  const now = useNow(running);
  const leftMs = timer ? remainingMs(timer, now) : step.amount * (unit ?? 0) * 1000;
  const timeIsUp = timer !== null && leftMs === 0;
  const [counting, setCounting] = useState(unit === null);
  const [amount, setAmount] = useState(step.amount);

  const toggle = () =>
    changeSession((current) => {
      const time = Date.now();
      const currentTimer = current.timer?.purpose === 'set' ? current.timer : null;
      if (!currentTimer) return { ...current, timer: startTimer('set', step.amount * unit!, time) };
      return { ...current, timer: running ? pauseTimer(currentTimer, time) : resumeTimer(currentTimer, time) };
    });

  /** Ends the countdown early and fills in the whole seconds or minutes done so far. */
  const stopTimer = () => {
    if (timer) setAmount(Math.max(1, Math.floor((timer.totalMs - leftMs) / 1000 / unit!)));
    changeSession((current) => ({ ...current, timer: null }));
    setCounting(true);
  };

  if (unit !== null && !counting && !timeIsUp) {
    return (
      <>
        <CountdownRing leftMs={leftMs} totalMs={step.amount * unit * 1000} label={setLabel(step, setNumber)} />
        <button type="button" className="primary" onClick={toggle}>
          {running ? 'Hold the timer' : timer ? 'Carry on' : 'Start timer'}
        </button>
        <button type="button" className="quiet" onClick={stopTimer}>
          {timer ? 'Stop and log' : 'Log without the timer'}
        </button>
      </>
    );
  }
  return (
    <section className="set-logger" aria-label={setLabel(step, setNumber)}>
      <p role="status">{timeIsUp ? 'Time is up. Well done.' : setLabel(step, setNumber)}</p>
      <Stepper
        label="amount done"
        text={describeAmount(exercise, amount)}
        value={amount}
        min={1}
        max={MOST_PER_SET}
        onChange={setAmount}
      />
      <button
        type="button"
        className="primary"
        onClick={() => changeSession((current) => logSet(gameData, current, amount, Date.now()))}
      >
        {step.sets > 1 ? `Log set ${setNumber}` : 'Log it'}
      </button>
    </section>
  );
}

/** Names the set, or just the target when there is only one. */
function setLabel(step: SessionStep, setNumber: number): string {
  return step.sets > 1 ? `set ${setNumber} of ${step.sets}` : 'one set';
}

/** The one question after the last set. The answer is saved now and moves targets from Milestone 2. */
function EffortQuestion({ exercise, step }: { exercise: Exercise; step: SessionStep }) {
  const [effort, setEffort] = useState<Effort | null>(null);
  return (
    <>
      <p className="note">Done: {describeResults(exercise, step.results)}</p>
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
      <button
        type="button"
        className="primary"
        disabled={!effort}
        onClick={() => effort && changeSession((current) => answerEffort(current, effort))}
      >
        Next
      </button>
    </>
  );
}

/** Other exercises for the same skill, or the reason there are none. */
function SwapSheet({ session, profile, onClose }: { session: Session; profile: Profile; onClose: () => void }) {
  const { choices, message } = swapChoices(gameData, session, profile);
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
            onClick={() => run((current) => swapStep(gameData, current, profile, choice.id))}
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
