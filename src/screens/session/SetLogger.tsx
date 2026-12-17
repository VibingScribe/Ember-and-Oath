/**
 * Logs one set. Reps show the counter straight away. Timed exercises show a
 * countdown first, then the counter already filled with the time done.
 */
import { useState } from 'react';
import { Stepper } from '../../components/controls.tsx';
import { describeAmount } from '../../components/format.ts';
import { useNow } from '../../components/hooks.ts';
import { gameData } from '../../data/gameData.ts';
import type { Exercise } from '../../data/gameDataSchema.ts';
import type { Session, SessionStep } from '../../data/saveSchema.ts';
import { logSet } from '../../engine/session.ts';
import { pauseTimer, remainingMs, resumeTimer, startTimer } from '../../engine/timer.ts';
import { CountdownRing } from './CountdownRing.tsx';
import { changeSession } from './SessionScreen.tsx';

/** Highest number the player can enter for one set. Only there to stop a runaway tap. */
const MOST_PER_SET = 999;

const { minutesPerRound, fastMinutesPerRound } = gameData.rules.schedule;

interface SetProps {
  session: Session;
  exercise: Exercise;
  step: SessionStep;
  setNumber: number;
}

/** Seconds in one unit of a timed exercise, or null when it is counted in reps. */
function secondsPerUnit(exercise: Exercise): number | null {
  if (exercise.metric === 'seconds') return 1;
  if (exercise.metric === 'minutes') return 60;
  return exercise.metric === 'rounds' ? minutesPerRound * 60 : null;
}

/** Names the set, or says there is only one. */
function setLabel({ step, setNumber }: SetProps): string {
  return step.sets > 1 ? `set ${setNumber} of ${step.sets}` : 'one set';
}

/** Shows the countdown, the counter, or one after the other. */
export function SetLogger(props: SetProps) {
  const unit = secondsPerUnit(props.exercise);
  // Filled in once the countdown is over. Reps have no countdown, so they start with the target.
  const [done, setDone] = useState<number | null>(unit === null ? props.step.amount : null);
  if (unit !== null && done === null) return <SetTimer {...props} unitSeconds={unit} onDone={setDone} />;
  return <SetCounter {...props} start={done ?? props.step.amount} />;
}

/** Confirms how much was done. The player can correct it before it is saved. */
function SetCounter(props: SetProps & { start: number; timeIsUp?: boolean }) {
  const { exercise, step, setNumber } = props;
  const [amount, setAmount] = useState(props.start);
  return (
    <section className="set-logger" aria-label={setLabel(props)}>
      <p role="status">{props.timeIsUp ? 'Time is up. Well done.' : setLabel(props)}</p>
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

/** Counts down the set. Exercises done one side at a time get a countdown for each side. */
function SetTimer(props: SetProps & { unitSeconds: number; onDone: (amount: number) => void }) {
  const { exercise, step, unitSeconds } = props;
  const timer = props.session.timer?.purpose === 'set' ? props.session.timer : null;
  const [firstSide, setFirstSide] = useState<number | null>(null);
  const totalMs = step.amount * unitSeconds * 1000;
  const running = timer?.endsAt != null;
  const now = useNow(running);
  const leftMs = timer ? remainingMs(timer, now) : totalMs;
  const timeIsUp = timer !== null && leftMs === 0;
  const onFirstSide = exercise.perSide && firstSide === null;

  const start = () =>
    changeSession((current) => ({ ...current, timer: startTimer('set', step.amount * unitSeconds, Date.now()) }));
  const toggle = () =>
    changeSession((current) =>
      current.timer
        ? { ...current, timer: running ? pauseTimer(current.timer, Date.now()) : resumeTimer(current.timer, Date.now()) }
        : current,
    );

  /** Ends this countdown with the whole seconds, minutes or rounds done. Both sides count as the shorter one. */
  const finish = () => {
    const amount = timer ? Math.max(1, Math.floor((timer.totalMs - leftMs) / 1000 / unitSeconds)) : step.amount;
    changeSession((current) => ({ ...current, timer: null }));
    if (onFirstSide && timer) setFirstSide(amount);
    else props.onDone(Math.min(amount, firstSide ?? amount));
  };

  if (timeIsUp && !onFirstSide) {
    return <SetCounter {...props} start={Math.min(step.amount, firstSide ?? step.amount)} timeIsUp />;
  }
  const side = exercise.perSide ? (firstSide === null ? 'first side, ' : 'second side, ') : '';
  return (
    <>
      {firstSide !== null && !timer && <p className="note">First side done. Switch sides when you are ready.</p>}
      <CountdownRing leftMs={leftMs} totalMs={totalMs} label={`${side}${setLabel(props)}`} />
      {exercise.metric === 'rounds' && <RoundGuide doneMs={totalMs - leftMs} rounds={step.amount} />}
      {timeIsUp ? (
        <>
          <p role="status">Time is up. Well done.</p>
          <button type="button" className="primary" onClick={finish}>
            Switch sides
          </button>
        </>
      ) : (
        <>
          <button type="button" className="primary" onClick={timer ? toggle : start}>
            {running ? 'Hold the timer' : timer ? 'Carry on' : firstSide === null ? 'Start timer' : 'Start second side'}
          </button>
          <button type="button" className="quiet" onClick={finish}>
            {timer ? 'Stop here' : 'Log without the timer'}
          </button>
        </>
      )}
    </>
  );
}

/** For intervals: which round this is, and whether it is the easy or the fast part. */
function RoundGuide({ doneMs, rounds }: { doneMs: number; rounds: number }) {
  const roundMs = minutesPerRound * 60_000;
  const round = Math.min(rounds, Math.floor(doneMs / roundMs) + 1);
  const isFast = doneMs % roundMs >= (minutesPerRound - fastMinutesPerRound) * 60_000;
  return (
    <p className="round-guide" role="status">
      Round {round} of {rounds}: <strong>{isFast ? '▲ Fast' : '▽ Easy'}</strong>
    </p>
  );
}
