/** Handoff section 10, part D (rewards), and the rules around it: levels, loot, weeks, streaks, chapters and Away mode. */
import { describe, expect, test } from 'vitest';
import { gameData } from '../../src/data/gameData.ts';
import type { SaveData, Session, SessionEvent, SessionStep, Wallet } from '../../src/data/saveSchema.ts';
import { addDays, type Day } from '../../src/engine/days.ts';
import { rollLoot } from '../../src/engine/loot.ts';
import { planRecovery, planShortQuests, planTraining, type Plan } from '../../src/engine/planner.ts';
import { daysOnTheRoad, isReturning } from '../../src/engine/progression.ts';
import { levelFor, newWallet, totalOf } from '../../src/engine/rewards.ts';
import { closeSession, createSave, setAway, startDay, traineeOn } from '../../src/engine/saveChanges.ts';
import { startSession } from '../../src/engine/session.ts';
import { fireSize } from '../../src/engine/streak.ts';
import { logged, MONDAY, player, rollOf, seededRng, TUESDAY, WEDNESDAY } from './helpers.ts';

const { xp, embers, streak: streakRules, loot: lootRules } = gameData.rules;
const week = (count: number): Day => addDays(MONDAY, 7 * count);
const ids = (rarity: string) => gameData.loot.filter((item) => item.rarity === rarity).map((item) => item.id);
const newPlayer = (changes: Partial<SaveData> = {}): SaveData => ({ ...createSave(gameData, player(), MONDAY), ...changes });
const walletWith = (changes: Partial<Wallet>): Wallet => ({ ...newWallet(gameData), ...changes });
const open = (save: SaveData, day: Day, rng = rollOf(1)) => startDay(gameData, save, day, 0, rng);

/** A session of this plan with every set done as asked. */
function doneSession(plan: Plan, day: Day, change: (step: SessionStep) => SessionStep = (step) => step): Session {
  const session = startSession(plan, day, [], Date.parse(`${day}T18:00:00Z`));
  const steps = plan.steps.map((step) =>
    change({ ...step, results: Array<number>(step.sets).fill(step.amount), effort: 'right', goodForm: true, status: 'done' }),
  );
  return { ...session, stage: 'checkout', steps };
}

/** Plans and finishes a session of one kind on a day, the way the app does. */
function play(
  save: SaveData,
  day: Day,
  kind: SessionEvent['kind'] = 'training',
  options: { rng?: () => number; later?: number; change?: (step: SessionStep) => SessionStep; session?: Partial<Session> } = {},
) {
  const rng = options.rng ?? rollOf(1);
  const ready = open(save, day, rng);
  const ctx = { ...traineeOn(gameData, ready, day), weeks: ready.weeks, events: ready.events, sore: [], today: day };
  const plan = kind === 'training' ? planTraining(ctx).plan! : kind === 'short' ? planShortQuests(ctx)[0]! : planRecovery(ctx)[0]!;
  const session = { ...doneSession(plan, day, options.change), ...options.session };
  session.startedAt += options.later ?? 0;
  return closeSession(gameData, { ...ready, session }, session.startedAt + 1, rng);
}

/** A save whose week has this many finished sessions, without going through the planner. */
function withSessions(save: SaveData, start: Day, count: number): SaveData {
  const events = Array.from({ length: count }, (_, index) => logged(addDays(start, index), 'endurance'));
  return { ...save, events: [...save.events, ...events] };
}

describe('Part D: rewards', () => {
  test('D1: the first full session gives 120 XP, which is level 2 with 20 XP', () => {
    const { save, rewards } = play(newPlayer(), MONDAY);
    expect(save.wallet.xp).toBe(120);
    expect(save.wallet.embers).toBe(10);
    expect(rewards).toHaveLength(1);
    expect(save.events[0]!.rewards).toEqual(rewards);
    expect(levelFor(gameData, 120)).toEqual({ level: 2, into: 20, needed: 125 });
  });

  test('D2: level 10 takes 1,800 XP', () => {
    expect(levelFor(gameData, 0)).toEqual({ level: 1, into: 0, needed: 100 });
    expect(levelFor(gameData, 1799).level).toBe(9);
    expect(levelFor(gameData, 1800)).toMatchObject({ level: 10, into: 0 });
  });

  test('D3: goal 3, done 2, 2 tokens gives a successful week and leaves 1 token', () => {
    const save = open(withSessions(newPlayer(), MONDAY, 2), week(1));
    expect(save.weeks[0]).toMatchObject({ result: 'success', tokensUsed: 1 });
    expect(save.wallet.tokens).toBe(1);
    expect(save.streak.current).toBe(1);
    expect(save.news.map((reward) => reward.reason)).toEqual(['week']);
  });

  test('D4: goal 3, done 0, 2 tokens is missed and keeps both tokens', () => {
    const save = open(newPlayer(), week(1));
    expect(save.weeks[0]).toMatchObject({ result: 'missed', tokensUsed: 0, rewards: [] });
    expect(save.wallet).toEqual(newWallet(gameData));
    expect(save.news).toEqual([]);
  });

  test('D5: streak 10 stays 10 after one miss, is 5 after two or three, and the next success makes 6', () => {
    const start = newPlayer();
    const before = { ...start, streak: { ...start.streak, current: 10, best: 10 } };
    const after = [1, 2, 3].map((misses) => open(before, week(misses)));
    expect(after.map((save) => save.streak.current)).toEqual([10, 5, 5]);
    const back = open(withSessions(after[2]!, week(3), 3), addDays(week(3), 3));
    expect(back.streak).toMatchObject({ current: 6, best: 10, missedInRow: 0 });
    // Opening the app once after the whole absence gives the same answer as opening it every week.
    const everyWeek = [1, 2, 3].reduce((save, count) => open(save, week(count)), before as SaveData);
    expect(everyWeek).toEqual(after[2]);
  });

  test('D6: after 4 commons in a row, the next roll is uncommon or better', () => {
    expect(rollLoot(gameData, walletWith({ commonsInRow: 3 }), rollOf(5), false)).toMatchObject({ roll: 5, rarity: 'common' });
    expect(rollLoot(gameData, walletWith({ commonsInRow: 4 }), rollOf(5), false)).toMatchObject({ roll: 5, rarity: 'uncommon' });
    expect(rollLoot(gameData, walletWith({ commonsInRow: 4 }), rollOf(20), false).rarity).toBe('legendary');
  });

  test('D7: an Away week changes neither streak nor tokens', () => {
    const before = { ...newPlayer(), streak: { ...newPlayer().streak, current: 4, best: 4, chapterWeeks: 2 } };
    for (const sessions of [0, 2, 3]) {
      const save = open(withSessions(setAway(before, true, WEDNESDAY), MONDAY, sessions), week(3));
      expect(save.weeks.slice(0, 3).map((entry) => entry.result)).toEqual(['away', 'away', 'away']);
      expect(save.streak).toEqual(before.streak);
      expect(save.wallet.tokens).toBe(2);
    }
  });

  test('D8: two sessions on one day pay once', () => {
    const first = play(newPlayer(), MONDAY).save;
    const second = play(first, MONDAY, 'training', { later: 60_000 });
    expect(second.save.events).toHaveLength(2);
    expect(second.rewards).toEqual([]);
    expect(second.save.wallet).toEqual(first.wallet);
  });

  test('D9: a session where This hurts was used still pays in full', () => {
    const hurt = (step: SessionStep): SessionStep => ({ ...step, results: [], effort: null, goodForm: null, status: 'hurt' });
    const { save } = play(newPlayer(), MONDAY, 'training', { change: hurt, session: { painReported: true } });
    expect(save.wallet.xp).toBe(120);
    expect(save.wallet.items).toHaveLength(1);
  });
});

describe('What a session pays', () => {
  test('a short quest pays less and has no roll', () => {
    const { rewards } = play(newPlayer(), MONDAY, 'short');
    expect(rewards).toEqual([{ reason: 'short', xp: xp.shortQuest, embers: embers.shortQuest, about: null, loot: null }]);
  });

  test('recovery pays once a day, and not after training that day', () => {
    const rested = play(newPlayer(), MONDAY, 'recovery');
    expect(totalOf(rested.rewards)).toEqual({ xp: xp.recoveryQuest, embers: embers.recoveryQuest });
    expect(play(rested.save, MONDAY, 'recovery', { later: 1000 }).rewards).toEqual([]);
    expect(play(play(newPlayer(), MONDAY).save, MONDAY, 'recovery', { later: 1000 }).rewards).toEqual([]);
    // Training after a gentle start to the day is still paid in full.
    expect(play(rested.save, MONDAY, 'training', { later: 1000 }).rewards[0]).toMatchObject({ reason: 'training', xp: 120 });
  });

  test('a first attempt is not a best, and at most two bests a day pay', () => {
    const first = play(newPlayer(), MONDAY);
    expect(first.rewards.some((reward) => reward.reason === 'best')).toBe(false);
    // Wednesday is endurance. By Thursday's strength day all four targets have risen, so all four bests are beaten.
    const second = play(first.save, WEDNESDAY);
    const bests = play(second.save, addDays(WEDNESDAY, 1)).rewards.filter((reward) => reward.reason === 'best');
    expect(bests).toHaveLength(xp.personalBestMaxPerDay);
    expect(bests[0]).toMatchObject({ xp: xp.personalBest, embers: 0, loot: null });
  });

  test('a sore area earns no best, and pain reported at the end costs nothing', () => {
    const before = { ...newPlayer(), events: [logged(MONDAY, 'strength', ['wall-pushup'])] };
    const sore = play(before, WEDNESDAY, 'training', { session: { type: 'strength', sore: ['shoulder'], steps: doneSteps() } });
    const hurt = play(before, WEDNESDAY, 'training', { session: { type: 'strength', painReported: true, steps: doneSteps() } });
    expect(sore.rewards.map((reward) => reward.reason)).toEqual(['training']);
    expect(hurt.rewards.map((reward) => reward.reason)).toEqual(['training', 'best']);
  });

  test('mastering a skill pays once, even in an extra session', () => {
    const exercises = { 'wall-pushup': { target: 14, misses: 0, goalDays: ['2026-12-12'] } };
    const before = newPlayer({ progress: { exercises, mastered: {}, picked: {} }, events: [logged(MONDAY, 'endurance')] });
    const result = play(before, MONDAY, 'training', { later: 1e8, session: { steps: doneSteps(14) } });
    expect(result.rewards).toEqual([
      { reason: 'mastery', xp: xp.nodeMastered, embers: embers.nodeMastered, about: 'push-1', loot: null },
    ]);
  });

  /** One finished Wall push-up step. */
  function doneSteps(amount = 10): SessionStep[] {
    const [step] = logged(MONDAY, 'strength', ['wall-pushup']).steps;
    return [{ ...step!, sets: 2, amount, results: [amount, amount], goodForm: true }];
  }
});

describe('Loot', () => {
  test('every face gives the tier in the plan', () => {
    const tiers = Array.from({ length: lootRules.die }, (_, index) => rollLoot(gameData, newWallet(gameData), rollOf(index + 1), false).rarity);
    const count = (rarity: string) => tiers.filter((tier) => tier === rarity).length;
    expect(['common', 'uncommon', 'rare', 'legendary'].map(count)).toEqual([12, 5, 2, 1]);
  });

  test('a weekly chest is never common', () => {
    expect(rollLoot(gameData, newWallet(gameData), rollOf(1), true).rarity).toBe('uncommon');
    expect(rollLoot(gameData, newWallet(gameData), rollOf(18), true).rarity).toBe('rare');
  });

  test('gives every item in a tier before paying Embers instead', () => {
    const rng = seededRng(7);
    let wallet = newWallet(gameData);
    for (const _item of ids('rare')) {
      const { itemId } = rollLoot(gameData, wallet, rollOf(18, rng()), false);
      expect(wallet.items).not.toContain(itemId);
      wallet = { ...wallet, items: [...wallet.items, itemId!] };
    }
    expect(rollLoot(gameData, wallet, rollOf(18), false)).toEqual({ roll: 18, rarity: 'rare', itemId: null, embers: 12 });
  });

  test('commons in a row are counted across sessions, and a chest does not break the run', () => {
    let save = newPlayer();
    const rarities: string[] = [];
    for (let day = 0; day < 9; day += 2) {
      const result = play(save, addDays(MONDAY, day), 'training', { rng: rollOf(1) });
      save = result.save;
      rarities.push(result.rewards[0]!.loot!.rarity);
    }
    expect(save.weeks[0]!.result).toBe('success');
    expect(rarities).toEqual(['common', 'common', 'common', 'common', 'uncommon']);
    expect(save.wallet.commonsInRow).toBe(0);
  });
});

describe('Weeks, streaks and chapters', () => {
  test('meeting the goal pays the week at once, with a chest, and only one time', () => {
    const before = withSessions(newPlayer(), MONDAY, 2);
    const { save, rewards } = play(before, WEDNESDAY);
    expect(rewards.map((reward) => reward.reason)).toEqual(['training', 'week']);
    expect(rewards[1]).toMatchObject({ xp: xp.weeklyGoal, embers: embers.weeklyGoal, loot: { rarity: 'uncommon' } });
    expect(save.streak.current).toBe(1);
    const extra = play(save, addDays(WEDNESDAY, 2));
    expect(extra.rewards.some((reward) => reward.reason === 'week')).toBe(false);
    expect(open(extra.save, week(1)).streak.current).toBe(1);
  });

  test('two successful weeks earn a token, but never more than two are held', () => {
    let save = { ...newPlayer(), wallet: walletWith({ tokens: 0 }) };
    const tokens: number[] = [];
    for (let count = 0; count < 6; count += 1) {
      save = open(withSessions(save, week(count), 3), week(count + 1));
      tokens.push(save.wallet.tokens);
    }
    expect(tokens).toEqual([0, 1, 1, 2, 2, 2]);
  });

  test('tokens are spent before one is earned, and never when they cannot complete the goal', () => {
    const two = open(withSessions(newPlayer(), MONDAY, 1), week(1));
    expect(two.wallet.tokens).toBe(0);
    const second = open(withSessions(two, week(1), 3), week(2));
    expect(second.wallet.tokens).toBe(1);
    const short = open(withSessions({ ...newPlayer(), wallet: walletWith({ tokens: 1 }) }, MONDAY, 1), week(1));
    expect(short.weeks[0]).toMatchObject({ result: 'missed', tokensUsed: 0 });
    expect(short.wallet.tokens).toBe(1);
  });

  test('each streak title pays once, even when the streak is climbed again', () => {
    const start = newPlayer();
    const again = { ...start, streak: { ...start.streak, current: 1, best: 2 }, wallet: walletWith({ titles: ['Kindled'] }) };
    const repeated = open(withSessions(again, MONDAY, 3), week(1));
    expect(repeated.streak.current).toBe(2);
    expect(repeated.news.map((reward) => reward.reason)).toEqual(['week']);
    const first = open(withSessions({ ...again, wallet: newWallet(gameData) }, MONDAY, 3), week(1));
    expect(first.news[1]).toMatchObject({ reason: 'streak', about: 'Kindled', embers: 20 });
    expect(first.wallet.titles).toEqual(['Kindled']);
  });

  test('a chapter needs 3 good weeks out of 4, and the next one starts fresh', () => {
    const chaptersAfter = (sessions: number[]) =>
      sessions.reduce((save, count, index) => open(withSessions(save, week(index), count), week(index + 1)), newPlayer());
    const good = chaptersAfter([3, 0, 3, 3]);
    expect(good.streak).toMatchObject({ chapters: 1, chapterWeeks: 0, chapterSuccesses: 0 });
    expect(good.news.at(-1)).toMatchObject({ reason: 'chapter', xp: xp.chapter, embers: embers.chapter });
    expect(chaptersAfter([3, 0, 0, 3]).streak).toMatchObject({ chapters: 0, chapterWeeks: 0, chapterSuccesses: 0 });
  });

  test('back from Away in the middle of a week: meeting the goal counts, and falling short is not a miss', () => {
    const home = setAway(setAway(newPlayer(), true, MONDAY), false, TUESDAY);
    expect(open(withSessions(home, MONDAY, 3), addDays(MONDAY, 4)).weeks[0]!.result).toBe('success');
    const quiet = open(withSessions(home, MONDAY, 1), week(1));
    expect(quiet.weeks[0]!.result).toBe('away');
    expect(quiet.wallet.tokens).toBe(2);
    expect(quiet.weeks[1]).toMatchObject({ away: false, result: null });
  });

  test('the fire grows at each streak milestone and is a single ember at zero', () => {
    const fire = (current: number) => fireSize(gameData, { ...newPlayer().streak, current });
    expect([0, 1, 2, 4, 8, 16, 26, 52].map(fire)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});

describe('Opening the app', () => {
  test('changes nothing when there is nothing to do', () => {
    const save = newPlayer();
    expect(open(save, TUESDAY)).toBe(save);
    const nextWeek = open(save, week(2));
    expect(open(nextWeek, week(2))).toBe(nextWeek);
  });

  test('a quest left open on Sunday is paid, and counts for its own week', () => {
    const sunday = addDays(MONDAY, 6);
    const before = withSessions(newPlayer(), MONDAY, 2);
    const ctx = { ...traineeOn(gameData, before, sunday), weeks: before.weeks, events: before.events, sore: [], today: sunday };
    const save = open({ ...before, session: doneSession(planTraining(ctx).plan!, sunday) }, week(1));
    expect(save.weeks[0]).toMatchObject({ result: 'success', tokensUsed: 0 });
    expect(save.news.map((reward) => reward.reason)).toEqual(['training', 'week']);
  });

  test('a greeting follows 7 quiet days, and days on the road count each day once', () => {
    const events = [logged(MONDAY, 'strength'), { ...logged(MONDAY, 'mobility', [], 'recovery'), id: 1 }, logged(TUESDAY, 'endurance')];
    expect(daysOnTheRoad(events)).toBe(2);
    expect(isReturning(gameData, events, addDays(TUESDAY, 6))).toBe(false);
    expect(isReturning(gameData, events, addDays(TUESDAY, 7))).toBe(true);
    expect(isReturning(gameData, [], addDays(TUESDAY, 7))).toBe(false);
  });
});

/** Plays a year through the same functions as the app. The player attends this share of their quests. */
function playYear(attendance: number, seed: number): SaveData[] {
  const rng = seededRng(seed);
  const weekly: SaveData[] = [];
  let save = newPlayer();
  for (let day = 0; day < 52 * 7; day += 1) {
    if ([0, 2, 4].includes(day % 7) && rng() < attendance) {
      const before = save;
      save = play(save, addDays(MONDAY, day), 'training', { rng }).save;
      expect(save.wallet.xp).toBeGreaterThan(before.wallet.xp);
      expect(save.wallet.embers).toBeGreaterThanOrEqual(before.wallet.embers);
      expect(save.wallet.items).toEqual(expect.arrayContaining(before.wallet.items));
    }
    if (day % 7 === 6) weekly.push(save);
  }
  return [...weekly, open(save, week(52), rng)];
}

describe('A whole year', () => {
  test.each([[1], [0.75], [0.5]])('attending %d of quests: the wallet always matches the rewards in the log', (attendance) => {
    const years = playYear(attendance, 11);
    const save = years.at(-1)!;
    const earned = [...save.events, ...save.weeks].flatMap((entry) => entry.rewards);
    expect(totalOf(earned)).toEqual({ xp: save.wallet.xp, embers: save.wallet.embers });
    expect(new Set(save.wallet.items).size).toBe(save.wallet.items.length);
    expect(new Set(save.wallet.titles).size).toBe(save.wallet.titles.length);
    expect(save.wallet.tokens).toBeLessThanOrEqual(streakRules.maxTokens);
    expect(save.weeks.slice(0, 52).every((entry) => entry.result !== null)).toBe(true);
  });

  test('a player who never misses has a 52-week streak, every title and 13 chapters', () => {
    const { streak, wallet } = playYear(1, 3).at(-1)!;
    expect(streak).toMatchObject({ current: 52, best: 52, chapters: 13 });
    expect(wallet.titles).toEqual(streakRules.milestones.map((milestone) => milestone.title));
  });
});
