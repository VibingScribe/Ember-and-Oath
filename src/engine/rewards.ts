/**
 * XP, levels, Embers, and what a session pays. Rewards only ever add up: nothing
 * here can take anything away, and XP never opens an exercise.
 */
import type { GameData } from '../data/gameDataSchema.ts';
import type { Reward, SessionEvent, SessionStep, Wallet } from '../data/saveSchema.ts';
import { stressesAny } from './availability.ts';
import { lookUpExercise } from './library.ts';
import { rollLoot, type Rng } from './loot.ts';

/** A new player's wallet. They start with rest tokens, so an early bad week is already covered. */
export function newWallet(data: GameData): Wallet {
  return { xp: 0, embers: 0, tokens: data.rules.streak.startTokens, items: [], titles: [], commonsInRow: 0 };
}

export interface Level {
  level: number;
  /** XP earned since this level began, and how much the whole level takes. */
  into: number;
  needed: number;
}

/** The character level for an amount of XP. Each level costs a little more than the one before. */
export function levelFor(data: GameData, xp: number): Level {
  const { levelBase, levelGrowth } = data.rules.xp;
  let level = 1;
  let into = xp;
  let needed = levelBase;
  while (into >= needed) {
    into -= needed;
    level += 1;
    needed += levelGrowth;
  }
  return { level, into, needed };
}

/** Puts rewards into the wallet. Weekly chests leave the count of commons in a row alone. */
export function receive(wallet: Wallet, rewards: readonly Reward[]): Wallet {
  return rewards.reduce((now, { reason, xp, embers, about, loot }) => {
    const isRoll = loot !== null && reason !== 'week';
    return {
      ...now,
      xp: now.xp + xp,
      embers: now.embers + embers + (loot?.embers ?? 0),
      items: loot?.itemId ? [...now.items, loot.itemId] : now.items,
      titles: reason === 'streak' && about ? [...now.titles, about] : now.titles,
      commonsInRow: !isRoll ? now.commonsInRow : loot.rarity === 'common' ? now.commonsInRow + 1 : 0,
    };
  }, wallet);
}

/** The XP and Embers in a list of rewards, including Embers from finished loot tiers. */
export function totalOf(rewards: readonly Reward[]): { xp: number; embers: number } {
  return rewards.reduce(
    (sum, { xp, embers, loot }) => ({ xp: sum.xp + xp, embers: sum.embers + embers + (loot?.embers ?? 0) }),
    { xp: 0, embers: 0 },
  );
}

/** True when a session earns its reward: one training session or short quest a day, and recovery only on other days. */
function isPaid(earlier: readonly SessionEvent[], event: SessionEvent): boolean {
  const sameDay = earlier.filter((entry) => entry.day === event.day);
  return event.kind === 'recovery' ? sameDay.length === 0 : sameDay.every((entry) => entry.kind === 'recovery');
}

/** The most the player has done in one set of an exercise, or undefined before the first time. */
function previousBest(events: readonly SessionEvent[], exerciseId: string): number | undefined {
  const sets = events.flatMap((event) => event.steps).filter((step) => step.exerciseId === exerciseId);
  const results = sets.flatMap((step) => step.results);
  return results.length ? Math.max(...results) : undefined;
}

/**
 * Exercises where one set beat every earlier one. A first attempt is not a best.
 * Sore areas and recovery walks are left out, so a reward never pushes a player
 * who should go gently. Pain reported afterward costs nothing, so reporting it
 * is always free.
 */
function personalBests(data: GameData, earlier: readonly SessionEvent[], event: SessionEvent): SessionStep[] {
  return event.steps.filter((step) => {
    const entry = lookUpExercise(data, step.exerciseId);
    if (!entry || !step.results.length || stressesAny(entry.exercise, event.sore)) return false;
    if (event.kind === 'recovery' && entry.branch.kind !== 'mobility') return false;
    const best = previousBest(earlier, step.exerciseId);
    return best !== undefined && Math.max(...step.results) > best;
  });
}

/**
 * Everything a finished session earns. An extra session on the same day earns
 * only newly mastered skills, because a skill is mastered just once.
 */
export function sessionRewards(
  data: GameData,
  wallet: Wallet,
  earlier: readonly SessionEvent[],
  event: SessionEvent,
  mastered: readonly string[],
  rng: Rng,
): Reward[] {
  const { xp, embers } = data.rules;
  const rewards: Reward[] = [];
  if (isPaid(earlier, event)) {
    const amounts = {
      training: { xp: xp.trainingSession, embers: embers.trainingSession },
      short: { xp: xp.shortQuest, embers: embers.shortQuest },
      recovery: { xp: xp.recoveryQuest, embers: embers.recoveryQuest },
    }[event.kind];
    const loot = event.kind === 'training' ? rollLoot(data, wallet, rng, false) : null;
    rewards.push({ reason: event.kind, ...amounts, about: null, loot });

    const bestsToday = earlier
      .filter((entry) => entry.day === event.day)
      .flatMap((entry) => entry.rewards)
      .filter((reward) => reward.reason === 'best').length;
    const bests = personalBests(data, earlier, event).slice(0, Math.max(0, xp.personalBestMaxPerDay - bestsToday));
    rewards.push(
      ...bests.map(({ exerciseId }) => ({ reason: 'best' as const, xp: xp.personalBest, embers: 0, about: exerciseId, loot: null })),
    );
  }
  return [
    ...rewards,
    ...mastered.map((about) => ({ reason: 'mastery' as const, xp: xp.nodeMastered, embers: embers.nodeMastered, about, loot: null })),
  ];
}
