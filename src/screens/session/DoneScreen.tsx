/**
 * What changed: the results of the session, with the next target and any skill
 * progress for each exercise. Then XP, Embers and the loot roll.
 */
import { ScreenTitle } from '../../components/controls.tsx';
import { countOf, describeAmount, describeResults } from '../../components/format.ts';
import { LevelBar, LootRolls, RewardList } from '../../components/Rewards.tsx';
import { gameData } from '../../data/gameData.ts';
import type { Reward, SaveData, SessionEvent } from '../../data/saveSchema.ts';
import type { Day } from '../../engine/days.ts';
import { getExercise } from '../../engine/library.ts';
import { listWords } from '../../engine/messages.ts';
import { daysOnTheRoad, type StepChange } from '../../engine/progression.ts';
import { levelFor, totalOf } from '../../engine/rewards.ts';
import { weekProgress } from '../../engine/week.ts';

export interface DoneProps {
  save: SaveData;
  event: SessionEvent;
  changes: StepChange[];
  /** Everything this session earned, including the week if it met the goal. */
  rewards: Reward[];
  today: Day;
  saved: boolean;
  onClose: () => void;
}

export function DoneScreen({ save, event, changes, rewards, today, saved, onClose }: DoneProps) {
  const { goal, done } = weekProgress(gameData, save.weeks, save.events, today);
  const masteries = changes.filter((change) => change.mastered);
  return (
    <main className="page session">
      <ScreenTitle>Quest complete</ScreenTitle>
      <p>
        {event.kind === 'recovery' ? 'Rest is part of training.' : `${done} of ${countOf(goal, 'session')} this week.`} Day{' '}
        {daysOnTheRoad(save.events)} on the road.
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
      <Earned save={save} event={event} rewards={rewards} />
      {saved && <p role="status">✓ Saved on this phone</p>}
      <button type="button" className="primary" onClick={onClose}>
        Back to camp
      </button>
    </main>
  );
}

/** XP, Embers and loot from this session, and the level they led to. */
function Earned({ save, event, rewards }: Pick<DoneProps, 'save' | 'event' | 'rewards'>) {
  const isExtra = !rewards.some((reward) => reward.reason === event.kind);
  const { level } = levelFor(gameData, save.wallet.xp);
  const isNewLevel = level > levelFor(gameData, save.wallet.xp - totalOf(rewards).xp).level;
  return (
    <section className="earned">
      <h2>Rewards</h2>
      {isExtra && <p>You already earned today’s reward, so this one was extra. Rest is part of training too.</p>}
      {rewards.length > 0 && <RewardList rewards={rewards} weeks={save.weeks} />}
      {isNewLevel && <p className="new-level">▲ You reached level {level}!</p>}
      <LevelBar xp={save.wallet.xp} />
      <LootRolls rewards={rewards} />
    </section>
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
