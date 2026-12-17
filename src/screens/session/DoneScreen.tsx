/**
 * What changed: the results of the session, with the next target and any skill
 * progress for each exercise. XP and loot join this screen in Milestone 3.
 */
import { ScreenTitle } from '../../components/controls.tsx';
import { describeAmount, describeResults } from '../../components/format.ts';
import { gameData } from '../../data/gameData.ts';
import type { SaveData, SessionEvent } from '../../data/saveSchema.ts';
import type { Day } from '../../engine/days.ts';
import { getExercise } from '../../engine/library.ts';
import { listWords } from '../../engine/messages.ts';
import type { StepChange } from '../../engine/progression.ts';
import { weekProgress } from '../../engine/week.ts';

export interface DoneProps {
  save: SaveData;
  event: SessionEvent;
  changes: StepChange[];
  today: Day;
  saved: boolean;
  onClose: () => void;
}

export function DoneScreen({ save, event, changes, today, saved, onClose }: DoneProps) {
  const { goal, done } = weekProgress(gameData, save.weeks, save.events, today);
  const masteries = changes.filter((change) => change.mastered);
  return (
    <main className="page session">
      <ScreenTitle>Quest complete</ScreenTitle>
      <p>
        {event.kind === 'recovery' ? 'Rest is part of training.' : `${done} of ${goal} ${goal === 1 ? 'session' : 'sessions'} this week.`}
      </p>
      {masteries.map((change) => (
        <MasteryNote key={change.mastered} change={change} />
      ))}
      <ul className="done-list">
        {event.steps.map((step) => {
          const { exercise } = getExercise(gameData, step.exerciseId);
          const change = changes.find((entry) => entry.exerciseId === step.exerciseId);
          return (
            <li key={step.exerciseId}>
              {exercise.name}
              {step.status === 'hurt' ? (
                <small>Stopped for pain. Switched off until you turn it back on in Settings.</small>
              ) : (
                <small>{describeResults(exercise, step.results)}</small>
              )}
              {change && step.status !== 'hurt' && <NextTarget change={change} />}
            </li>
          );
        })}
      </ul>
      {saved && <p role="status">✓ Saved on this phone</p>}
      <button type="button" className="primary" onClick={onClose}>
        Back to camp
      </button>
    </main>
  );
}

/** Celebrates a mastered skill, and names what it opened. */
function MasteryNote({ change }: { change: StepChange }) {
  const title = (id: string | null) => gameData.nodes.find((skill) => skill.id === id)?.title ?? '';
  const opened = listWords(change.opened.map(title));
  return (
    <p className="note mastery">
      <strong>★ Skill mastered: {title(change.mastered)}</strong>
      {opened && <span>Now open on the star map: {opened}.</span>}
    </p>
  );
}

/** One line about what comes next for an exercise. It never describes a lower target as a loss. */
function NextTarget({ change }: { change: StepChange }) {
  const { exercise } = getExercise(gameData, change.exerciseId);
  const { clearsToMaster } = gameData.rules.progression;
  const next = describeAmount(exercise, change.to);
  const lines: string[] = [];
  if (change.trial === 'passed') lines.push('Trial passed!');
  if (change.trial === 'missed') lines.push(`Good try. Your target is still ${next}.`);
  if (change.goalDays !== null && !change.mastered) {
    lines.push(`Goal reached on ${change.goalDays} of ${clearsToMaster} days.`);
  }
  if (change.held === 'sore') lines.push(`Target held at ${next} while you are sore.`);
  else if (change.held === 'pain') lines.push(`Target held at ${next} while this heals.`);
  else if (change.to > change.from) lines.push(`▲ Next time: ${change.from} → ${next}`);
  else if (change.to < change.from) lines.push(`Next time: ${next}, to build up from solid ground.`);
  else if (change.trial !== 'missed' && !change.mastered) lines.push(`Next time: ${next}`);
  return lines.map((line) => (
    <p key={line} className="next-target">
      {line}
    </p>
  ));
}
