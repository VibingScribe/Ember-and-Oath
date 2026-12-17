/** Shows the right screen for the current point in a session, and the panels for pausing and pain. */
import { useState } from 'react';
import { AreaPicker } from '../../components/BodyAreas.tsx';
import { Sheet } from '../../components/controls.tsx';
import { useWakeLock } from '../../components/hooks.ts';
import { gameData } from '../../data/gameData.ts';
import type { Reward, SaveData, Session } from '../../data/saveSchema.ts';
import type { StepChange } from '../../engine/progression.ts';
import { traineeOn } from '../../engine/saveChanges.ts';
import { changeSave } from '../../data/store.ts';
import { getExercise, lookUpMove } from '../../engine/library.ts';
import { currentStep, finishEarly, isWorthLogging, reportPain, stageMoves } from '../../engine/session.ts';
import { pauseTimer } from '../../engine/timer.ts';
import { CheckoutScreen } from './CheckoutScreen.tsx';
import { ExerciseScreen } from './ExerciseScreen.tsx';
import { MoveScreen } from './MoveScreen.tsx';
import './session.css';

/** Changes the open session and saves it. Returning the same session changes nothing. */
export function changeSession(change: (session: Session) => Session): void {
  changeSave((save) => {
    if (!save.session) return save;
    const session = change(save.session);
    return session === save.session ? save : { ...save, session };
  });
}

/** Pauses any running countdown, so time does not slip away while the player decides. */
function holdTimer(): void {
  changeSession((session) =>
    session.timer?.endsAt ? { ...session, timer: pauseTimer(session.timer, Date.now()) } : session,
  );
}

export function SessionScreen(props: {
  save: SaveData & { session: Session };
  onLeave: () => void;
  onFinished: (eventId: number | null, changes: StepChange[], rewards: Reward[]) => void;
}) {
  const { session, profile } = props.save;
  const [sheet, setSheet] = useState<'pause' | 'pain' | null>(null);
  useWakeLock();

  const step = currentStep(session);
  const move = lookUpMove(gameData, stageMoves(session)[session.moveIndex] ?? '');
  const open = (name: 'pause' | 'pain') => {
    holdTimer();
    setSheet(name);
  };

  if (session.stage === 'checkout') {
    return <CheckoutScreen save={props.save} onFinished={props.onFinished} />;
  }
  return (
    <main className="page session">
      <div className="session-bar">
        <p className="hint">{progressText(session)}</p>
        <button type="button" className="hurts" onClick={() => open('pain')}>
          This hurts
        </button>
        <button type="button" onClick={() => open('pause')}>
          Pause
        </button>
      </div>
      {session.notice && (
        <p className="note" role="status">
          {session.notice}
        </p>
      )}
      {step ? (
        <ExerciseScreen
          key={step.exerciseId}
          trainee={traineeOn(gameData, props.save, session.day)}
          session={session}
          step={step}
          events={props.save.events}
        />
      ) : (
        move && <MoveScreen key={`${session.stage}-${session.moveIndex}`} session={session} move={move} />
      )}

      {sheet === 'pause' && (
        <Sheet title="Paused" onClose={() => setSheet(null)}>
          <p>Everything so far is saved.</p>
          <div className="button-stack">
            <button type="button" className="primary" onClick={() => setSheet(null)}>
              Keep going
            </button>
            <button type="button" onClick={props.onLeave}>
              Come back later today
            </button>
            <button type="button" onClick={() => changeSession(finishEarly)}>
              {isWorthLogging(session) ? 'Finish here' : 'Stop this quest'}
            </button>
          </div>
        </Sheet>
      )}
      {sheet === 'pain' && (
        <PainSheet
          name={step ? getExercise(gameData, step.exerciseId).exercise.name : (move?.name ?? '')}
          likely={step ? getExercise(gameData, step.exerciseId).exercise.stresses : (move?.stresses ?? [])}
          resting={profile.injuries}
          onClose={() => setSheet(null)}
        />
      )}
    </main>
  );
}

/** Where the player is, such as "Exercise 2 of 4". */
function progressText(session: Session): string {
  const moves = stageMoves(session);
  if (moves.length) return `${session.stage === 'warmup' ? 'Warm-up' : 'Cooldown'}: ${session.moveIndex + 1} of ${moves.length}`;
  const index = session.steps.findIndex((step) => step.status === 'todo');
  return `Exercise ${index + 1} of ${session.steps.length}`;
}

/** Stops whatever hurts, and asks whether any body area should rest as well. */
function PainSheet(props: { name: string; likely: string[]; resting: string[]; onClose: () => void }) {
  const [areas, setAreas] = useState<string[]>([]);
  const stop = () => {
    changeSave((save) =>
      save.session ? { ...save, ...reportPain(traineeOn(gameData, save, save.session.day), save.session, areas) } : save,
    );
    props.onClose();
  };
  return (
    <Sheet title="Stop now. That is the right call." onClose={props.onClose}>
      <p>
        {props.name} will be switched off until you turn it back on in Settings. It is not a miss, and you keep full credit
        for this quest.
      </p>
      <h3>Should any area rest too?</h3>
      <AreaPicker resting={props.resting} likely={props.likely} picked={areas} onChange={setAreas} />
      <div className="button-stack">
        <button type="button" className="primary" onClick={stop}>
          {areas.length ? 'Stop it and rest these areas' : 'Stop this exercise only'}
        </button>
        <button type="button" className="quiet" onClick={props.onClose}>
          Nothing hurts, go back
        </button>
      </div>
      <p className="hint">If the pain is severe, or does not ease, get medical help.</p>
    </Sheet>
  );
}
