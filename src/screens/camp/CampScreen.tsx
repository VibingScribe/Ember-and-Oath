/** Camp, the home screen: how the week is going, and the one quest to do next. */
import { ScreenTitle } from '../../components/controls.tsx';
import { QuestList } from '../../components/QuestList.tsx';
import { gameData } from '../../data/gameData.ts';
import type { SaveData, SessionKind } from '../../data/saveSchema.ts';
import type { Day } from '../../engine/days.ts';
import { planMinutes, planTraining } from '../../engine/planner.ts';
import { isBackAfterBreak } from '../../engine/progression.ts';
import { backupIsDue, soreToday, traineeOn } from '../../engine/saveChanges.ts';
import { trainedOn, weekProgress } from '../../engine/week.ts';
import { CampScene } from './CampScene.tsx';
import './camp.css';

export interface CampProps {
  save: SaveData;
  today: Day;
  onPrepare: (kind: SessionKind) => void;
  onResume: () => void;
  onOpenSettings: () => void;
}

export function CampScreen(props: CampProps) {
  const { save, today } = props;
  return (
    <main className="camp">
      <CampScene />
      <div className="camp-body">
        <ScreenTitle>{save.profile.name ? `${save.profile.name}’s camp` : 'Your camp'}</ScreenTitle>
        <WeekCount save={save} today={today} />
        {isBackAfterBreak(gameData, save.events, today) && (
          <p className="note">Welcome back. Targets start gently today, and every skill you mastered is still yours.</p>
        )}
        <TodayCard {...props} />
        {backupIsDue(gameData, save, today) && (
          <section className="camp-panel">
            <h2>Time for a backup</h2>
            <p>Your progress is stored only on this phone. A fresh backup keeps it safe.</p>
            <button type="button" onClick={props.onOpenSettings}>
              Open Settings
            </button>
          </section>
        )}
      </div>
    </main>
  );
}

/** Sessions this week as small fires, with the same count in words. */
function WeekCount({ save, today }: { save: SaveData; today: Day }) {
  const { goal, done } = weekProgress(gameData, save.weeks, save.events, today);
  return (
    <p className="week-count">
      <span aria-hidden="true">
        {Array.from({ length: Math.max(goal, done) }, (_, index) => (
          <i key={index} className={index < done ? 'lit' : undefined} />
        ))}
      </span>
      {done} of {goal} {goal === 1 ? 'session' : 'sessions'} this week
    </p>
  );
}

/** Today's main card. It shows exactly one of: resume, done for today, goal met, or the quest that is due. */
function TodayCard({ save, today, onPrepare, onResume }: CampProps) {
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
  return (
    <section className="camp-panel">
      <h2>{plan ? `Today’s quest: ${plan.type}` : 'A day of rest'}</h2>
      {plan && <p className="hint">About {planMinutes(gameData, plan)} min</p>}
      {messages.map((message) => (
        <p key={message} className="note">
          {message}
        </p>
      ))}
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
