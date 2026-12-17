/**
 * Closes weeks: success or not, rest tokens, the streak, and four-week chapters.
 * A week succeeds the moment its goal is met. Otherwise it waits until the week
 * is over, when rest tokens may cover what is left.
 */
import type { GameData } from '../data/gameDataSchema.ts';
import type { Reward, SaveData, Streak, Wallet, Week } from '../data/saveSchema.ts';
import type { Day } from './days.ts';
import { rollLoot, type Rng } from './loot.ts';
import { receive } from './rewards.ts';
import { sessionsInWeek } from './week.ts';

export const NEW_STREAK: Streak = {
  current: 0, best: 0, missedInRow: 0, successes: 0, chapterWeeks: 0, chapterSuccesses: 0, chapters: 0,
};

type Result = { result: NonNullable<Week['result']>; tokensUsed: number };

/**
 * Decides a week, or returns null when it is too early to say. Tokens are spent
 * only when they complete the goal, and only if the player trained at all.
 */
function decide(data: GameData, save: SaveData, week: Week, isOver: boolean): Result | null {
  const { minSessionsToUseToken } = data.rules.streak;
  const done = sessionsInWeek(save.events, week.start);
  const short = week.goal - done;
  // Away mode pauses the whole week. Once the player is back, meeting the goal still counts.
  if (short <= 0 && !save.away) return { result: 'success', tokensUsed: 0 };
  if (!isOver) return null;
  if (week.away) return { result: 'away', tokensUsed: 0 };
  const covered = short <= 0 || (done >= minSessionsToUseToken && save.wallet.tokens >= short);
  return covered ? { result: 'success', tokensUsed: Math.max(0, short) } : { result: 'missed', tokensUsed: 0 };
}

/** The streak after a week that counts. One miss only pauses it; a longer absence halves it a single time. */
function nextStreak(data: GameData, streak: Streak, isSuccess: boolean): Streak {
  const { missedWeeksBeforeHalving, halveOncePerAbsence } = data.rules.streak;
  const chapterWeeks = streak.chapterWeeks + 1;
  if (isSuccess) {
    const current = streak.current + 1;
    return {
      ...streak, current, best: Math.max(streak.best, current), missedInRow: 0, successes: streak.successes + 1,
      chapterWeeks, chapterSuccesses: streak.chapterSuccesses + 1,
    };
  }
  const missedInRow = streak.missedInRow + 1;
  const halves = halveOncePerAbsence ? missedInRow === missedWeeksBeforeHalving : missedInRow >= missedWeeksBeforeHalving;
  return { ...streak, current: halves ? Math.floor(streak.current / 2) : streak.current, missedInRow, chapterWeeks };
}

/** What a successful week pays: XP, Embers, a chest, and any streak title reached for the first time. */
function weekRewards(data: GameData, wallet: Wallet, streak: Streak, week: Week, rng: Rng): Reward[] {
  const { xp, embers } = data.rules;
  const chest = rollLoot(data, wallet, rng, true);
  const titles = data.rules.streak.milestones.filter(
    (milestone) => streak.current >= milestone.weeks && !wallet.titles.includes(milestone.title),
  );
  return [
    { reason: 'week', xp: xp.weeklyGoal, embers: embers.weeklyGoal, about: week.start, loot: chest },
    ...titles.map((milestone) => ({
      reason: 'streak' as const, xp: 0, embers: milestone.embers, about: milestone.title, loot: null,
    })),
  ];
}

/**
 * Closes one week if it is decided, and pays its rewards. Returns the same save
 * when there is nothing to do. `isOver` is true once a later week has begun.
 */
export function settleWeek(
  data: GameData,
  save: SaveData,
  start: Day,
  isOver: boolean,
  rng: Rng,
): { save: SaveData; rewards: Reward[] } {
  const week = save.weeks.find((entry) => entry.start === start);
  const decided = week && week.result === null ? decide(data, save, week, isOver) : null;
  if (!week || !decided) return { save, rewards: [] };

  const isSuccess = decided.result === 'success';
  const rewards: Reward[] = [];
  let { wallet, streak } = save;
  if (decided.result !== 'away') {
    streak = nextStreak(data, streak, isSuccess);
  }
  if (isSuccess) {
    rewards.push(...weekRewards(data, wallet, streak, week, rng));
    const { successfulWeeksPerToken, maxTokens } = data.rules.streak;
    const earned = streak.successes % successfulWeeksPerToken === 0 ? 1 : 0;
    wallet = { ...wallet, tokens: Math.min(maxTokens, wallet.tokens - decided.tokensUsed + earned) };
  }
  // An Away week is not counted, so the chapter waits for the player too.
  const { chapter, xp, embers } = data.rules;
  if (streak.chapterWeeks >= chapter.weeks) {
    if (streak.chapterSuccesses >= chapter.successfulWeeksNeeded) {
      streak = { ...streak, chapters: streak.chapters + 1 };
      rewards.push({ reason: 'chapter', xp: xp.chapter, embers: embers.chapter, about: null, loot: null });
    }
    streak = { ...streak, chapterWeeks: 0, chapterSuccesses: 0 };
  }
  const closed: Week = { ...week, ...decided, rewards };
  return {
    save: {
      ...save,
      wallet: receive(wallet, rewards),
      streak,
      weeks: save.weeks.map((entry) => (entry === week ? closed : entry)),
    },
    rewards,
  };
}

/** How big the camp fire is: 0 for a single ember, then 1 and one more for each streak milestone reached. */
export function fireSize(data: GameData, streak: Streak): number {
  if (streak.current === 0) return 0;
  return 1 + data.rules.streak.milestones.filter((milestone) => streak.current >= milestone.weeks).length;
}
