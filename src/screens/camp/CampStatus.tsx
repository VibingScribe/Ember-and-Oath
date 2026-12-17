/** The top of Camp: title, level, sessions this week, the streak, and a button that opens the pack. */
import { useState } from 'react';
import { countOf } from '../../components/format.ts';
import { LevelBar } from '../../components/Rewards.tsx';
import { gameData } from '../../data/gameData.ts';
import type { SaveData } from '../../data/saveSchema.ts';
import type { Day } from '../../engine/days.ts';
import { weekProgress } from '../../engine/week.ts';
import { PackSheet } from './PackSheet.tsx';

/** The streak in words. After a missed week it says how to carry on, never what went wrong. */
function streakText({ streak, away }: SaveData): string {
  if (streak.current === 0) return 'Meet this week’s goal to light the fire.';
  const count = `${streak.current}-week streak`;
  if (away) return `${count}, safe while you are away`;
  return streak.missedInRow ? `${count}. The fire burns low; meet this week’s goal to carry it on.` : count;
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
      {done} of {countOf(goal, 'session')} this week
    </p>
  );
}

export function CampStatus({ save, today }: { save: SaveData; today: Day }) {
  const [packIsOpen, setPackIsOpen] = useState(false);
  const { wallet } = save;
  return (
    <div className="camp-status">
      {wallet.titles.length > 0 && <p className="player-title">{wallet.titles.at(-1)}</p>}
      <LevelBar xp={wallet.xp} />
      <WeekCount save={save} today={today} />
      <div className="streak-row">
        <p>{streakText(save)}</p>
        <button type="button" onClick={() => setPackIsOpen(true)}>
          Pack: {wallet.embers} Embers
        </button>
      </div>
      {packIsOpen && <PackSheet save={save} onClose={() => setPackIsOpen(false)} />}
    </div>
  );
}
