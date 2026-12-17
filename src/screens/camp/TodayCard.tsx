/** Camp's main card: the one thing to do next, whatever kind of day it is. */
import { countOf } from '../../components/format.ts';
import { QuestList } from '../../components/QuestList.tsx';
import { gameData } from '../../data/gameData.ts';
import type { SaveData } from '../../data/saveSchema.ts';
import { planMinutes, planTraining } from '../../engine/planner.ts';
import { daysOnTheRoad, isBackAfterBreak, isReturning } from '../../engine/progression.ts';
import { soreToday, traineeOn } from '../../engine/saveChanges.ts';
import { trainedOn, weekProgress } from '../../engine/week.ts';
import type { CampProps } from './CampScreen.tsx';

/** One line about what the player has already built. It never mentions the time away. */
function builtSoFar(save: SaveData): string {
  const skills = Object.keys(save.progress.mastered).length;
  const days = `${countOf(daysOnTheRoad(save.events), 'day')} on the road`;
  return `${skills ? `${countOf(skills, 'skill')} mastered and ${days}` : days}, and all of it is still yours.`;
}

/** Shows exactly one of: resume, done for today, goal met, a welcome back, or the quest that is due. */
export function TodayCard({ save, today, onPrepare, onResume }: CampProps) {
  const { weeks, events } = save;
  if (save.session) {
    return (
      <section className="camp-panel">
        <h2>Your quest is waiting</h2>
        <p>Everything so far is saved. Pick up where you left off.</p>
        <button type="button" className="primary" onClick={onResume}>
          Resume quest
        </button>
      </section>
    );
  }

  const rest = (title: string, message: string, extra: string) => (
    <section className="camp-panel">
      <h2>{title}</h2>
      <p>{message}</p>
      <button type="button" className="primary" onClick={() => onPrepare('recovery')}>
        Recovery quest
      </button>
      <button type="button" className="quiet" onClick={() => onPrepare('training')}>
        {extra}
      </button>
    </section>
  );
  if (trainedOn(events, today)) {
    return rest('Today’s training is done', 'Rest is how you get stronger.', 'Log extra training');
  }
  const progress = weekProgress(gameData, weeks, events, today);
  if (progress.done >= progress.goal) {
    return rest('This week’s goal is met', 'Recovery is part of training. Enjoy it.', 'Train anyway');
  }

  const sore = soreToday(save, today);
  const { plan, messages } = planTraining({ ...traineeOn(gameData, save, today), weeks, events, sore, today });
  const notes = messages.map((message) => (
    <p key={message} className="note">
      {message}
    </p>
  ));

  if (isReturning(gameData, events, today)) {
    return (
      <section className="camp-panel">
        <h2>Welcome back</h2>
        <p>{builtSoFar(save)}</p>
        {isBackAfterBreak(gameData, events, today) && <p>Targets start gently today.</p>}
        {notes}
        <button type="button" className="primary" onClick={() => onPrepare('short')}>
          Short quest
        </button>
        <div className="button-row">
          {plan && (
            <button type="button" onClick={() => onPrepare('training')}>
              Full quest
            </button>
          )}
          <button type="button" onClick={() => onPrepare('recovery')}>
            Recovery
          </button>
        </div>
        {plan && (
          <>
            <h3>The full quest, if you want it</h3>
            <QuestList plan={plan} sore={sore} />
          </>
        )}
      </section>
    );
  }
  return (
    <section className="camp-panel">
      <h2>{plan ? `Today’s quest: ${plan.type}` : 'A day of rest'}</h2>
      {plan && <p className="hint">About {planMinutes(gameData, plan)} min</p>}
      {notes}
      {!plan && !save.away && (
        <p>If this will take a while, Away mode in Settings pauses your weeks, so your streak can wait for you.</p>
      )}
      <button type="button" className="primary" onClick={() => onPrepare(plan ? 'training' : 'recovery')}>
        {plan ? 'Start quest' : 'Recovery quest'}
      </button>
      <div className="button-row">
        <button type="button" onClick={() => onPrepare('short')}>
          Short quest
        </button>
        {plan && (
          <button type="button" onClick={() => onPrepare('recovery')}>
            Recovery
          </button>
        )}
      </div>
      {plan && <QuestList plan={plan} sore={sore} />}
    </section>
  );
}
