/** One warm-up or cooldown move. Once started, the moves follow each other without another tap. */
import { useEffect } from 'react';
import { ScreenTitle } from '../../components/controls.tsx';
import { useNow } from '../../components/hooks.ts';
import { StopWarning } from '../../components/SafetyText.tsx';
import { gameData } from '../../data/gameData.ts';
import type { Move } from '../../data/gameDataSchema.ts';
import type { Session } from '../../data/saveSchema.ts';
import { nextMove, skipMoves } from '../../engine/session.ts';
import { pauseTimer, remainingMs, resumeTimer, startTimer } from '../../engine/timer.ts';
import { CountdownRing } from './CountdownRing.tsx';
import { changeSession } from './SessionScreen.tsx';

export function MoveScreen({ session, move }: { session: Session; move: Move }) {
  const { timer, stage } = session;
  const running = timer?.endsAt != null;
  const now = useNow(running);
  const leftMs = timer ? remainingMs(timer, now) : move.seconds * 1000;
  const finished = running && leftMs === 0;
  const stageName = stage === 'warmup' ? 'warm-up' : 'cooldown';

  // Checks the saved timer again, so one finished move can never skip two.
  useEffect(() => {
    if (!finished) return;
    changeSession((current) =>
      current.timer && remainingMs(current.timer, Date.now()) === 0 ? nextMove(gameData, current, Date.now()) : current,
    );
  }, [finished]);

  const toggle = () =>
    changeSession((current) => {
      const time = Date.now();
      if (!current.timer) return { ...current, timer: startTimer('move', move.seconds, time) };
      return { ...current, timer: running ? pauseTimer(current.timer, time) : resumeTimer(current.timer, time) };
    });

  return (
    <>
      <ScreenTitle>{move.name}</ScreenTitle>
      <p>{move.how}</p>
      <CountdownRing leftMs={leftMs} totalMs={move.seconds * 1000} label={stageName} />
      <div className="button-stack">
        <button type="button" className="primary" onClick={toggle}>
          {running ? 'Hold the timer' : timer ? 'Carry on' : `Start ${stageName}`}
        </button>
        <div className="button-row">
          <button type="button" onClick={() => changeSession((current) => nextMove(gameData, current, Date.now()))}>
            Next move
          </button>
          <button type="button" onClick={() => changeSession(skipMoves)}>
            Skip {stageName}
          </button>
        </div>
      </div>
      {stage === 'warmup' && <StopWarning />}
    </>
  );
}
