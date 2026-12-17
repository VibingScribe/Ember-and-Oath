/** Shows what was earned: the level bar, a list of rewards, and the d20 rolls. Used after a quest and in Camp. */
import { useEffect, useRef, useState } from 'react';
import { gameData } from '../data/gameData.ts';
import type { Loot, Reward, Week } from '../data/saveSchema.ts';
import { lookUpExercise } from '../engine/library.ts';
import { rarityOf } from '../engine/loot.ts';
import { listWords } from '../engine/messages.ts';
import { levelFor, totalOf } from '../engine/rewards.ts';
import { countOf } from './format.ts';
import './rewards.css';

/** The character level, with XP toward the next one as a bar and as numbers. */
export function LevelBar({ xp }: { xp: number }) {
  const { level, into, needed } = levelFor(gameData, xp);
  return (
    <div className="level">
      <p>
        <strong>Level {level}</strong>
        <small>
          {into} of {needed} XP to level {level + 1}
        </small>
      </p>
      <div className="level-bar" aria-hidden="true">
        <i style={{ width: `${(100 * into) / needed}%` }} />
      </div>
    </div>
  );
}

/** The names behind a group of rewards, such as the exercises with a new best. */
function aboutNames(rewards: readonly Reward[]): string {
  const name = ({ reason, about }: Reward) => {
    if (reason === 'best') return lookUpExercise(gameData, about ?? '')?.exercise.name;
    return reason === 'mastery' ? gameData.nodes.find((skill) => skill.id === about)?.title : about;
  };
  return listWords(rewards.flatMap((reward) => name(reward) ?? []));
}

/** Says what a group of rewards was for. All of them share one reason. */
function describe(rewards: readonly Reward[], weeks: readonly Week[]): string {
  const count = rewards.length;
  const counted = (one: string, many: string) => (count > 1 ? countOf(count, many) : one);
  switch (rewards[0]!.reason) {
    case 'training':
      return counted('Training session', 'training session');
    case 'short':
      return counted('Short quest', 'short quest');
    case 'recovery':
      return counted('Recovery quest', 'recovery quest');
    case 'best':
      return `New best: ${aboutNames(rewards)}`;
    case 'mastery':
      return `Skill mastered: ${aboutNames(rewards)}`;
    case 'streak':
      return `New title: ${aboutNames(rewards)}`;
    case 'chapter':
      return `${counted('Chapter', 'chapter')} complete. A story page is saved for your library`;
    case 'week': {
      const tokens = weeks
        .filter((week) => rewards.some((reward) => reward.about === week.start))
        .reduce((sum, week) => sum + week.tokensUsed, 0);
      const goal = count > 1 ? `Weekly goal met ${count} times` : 'Weekly goal met';
      return tokens ? `${goal}, with ${countOf(tokens, 'rest token')}` : goal;
    }
  }
}

/** One line for each kind of reward, with its XP and Embers. Loot is shown by LootRolls instead. */
export function RewardList({ rewards, weeks }: { rewards: readonly Reward[]; weeks: readonly Week[] }) {
  const reasons = [...new Set(rewards.map((reward) => reward.reason))];
  return (
    <ul className="reward-list">
      {reasons.map((reason) => {
        const group = rewards.filter((reward) => reward.reason === reason);
        const { xp, embers } = totalOf(group.map((reward) => ({ ...reward, loot: null })));
        return (
          <li key={reason}>
            <span>{describe(group, weeks)}</span>
            <strong>
              {xp > 0 && <span>+{xp} XP</span>} {embers > 0 && <span>+{embers} Embers</span>}
            </strong>
          </li>
        );
      })}
    </ul>
  );
}

/** Why a roll gave something better than its number, or nothing when it did not. */
function liftedBecause(loot: Loot, isChest: boolean): string {
  if (rarityOf(gameData, loot.roll) === loot.rarity) return '';
  return isChest ? ' A weekly chest is always uncommon or better.' : ' After a run of commons, this one was lifted.';
}

/** One revealed roll. It takes focus as it appears, so VoiceOver reads it. */
function RolledLoot({ loot, isChest }: { loot: Loot; isChest: boolean }) {
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => row.current?.focus(), []);
  const item = gameData.loot.find((entry) => entry.id === loot.itemId);
  return (
    <li ref={row} tabIndex={-1} className={`loot loot-${loot.rarity}`}>
      <span className="die" aria-hidden="true">
        {loot.roll}
      </span>
      <div>
        <strong>{item ? item.name : `+${loot.embers} Embers`}</strong>
        <small>
          You rolled {loot.roll}: {loot.rarity}.{!item && ` You have found every ${loot.rarity} item.`}
          {liftedBecause(loot, isChest)}
        </small>
      </div>
    </li>
  );
}

/**
 * Lets the player roll for each piece of loot in turn. The results are already
 * saved, so leaving without rolling loses nothing.
 */
export function LootRolls({ rewards }: { rewards: readonly Reward[] }) {
  const [shown, setShown] = useState(0);
  const rolls = rewards.flatMap(({ reason, loot }) => (loot ? [{ loot, isChest: reason === 'week' }] : []));
  const next = rolls[shown];
  if (!rolls.length) return null;
  return (
    <div className="loot-rolls">
      <ul>
        {rolls.slice(0, shown).map(({ loot, isChest }, index) => (
          <RolledLoot key={index} loot={loot} isChest={isChest} />
        ))}
      </ul>
      {next && (
        <button type="button" onClick={() => setShown(shown + 1)}>
          {next.isChest ? 'Open the weekly chest' : 'Roll the d20'}
        </button>
      )}
    </div>
  );
}
