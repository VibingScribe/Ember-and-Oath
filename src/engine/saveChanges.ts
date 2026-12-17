/** Changes that touch the whole save: creating it, starting a new day, editing the profile, Away mode and logging a session. */
import type { GameData } from '../data/gameDataSchema.ts';
import { SAVE_VERSION, type Profile, type Reward, type SaveData } from '../data/saveSchema.ts';
import { daysBetween, weekStart, type Day } from './days.ts';
import type { Rng } from './loot.ts';
import { applySession, NO_PROGRESS, progressToday, restartArea, type StepChange } from './progression.ts';
import { newWallet, receive, sessionRewards } from './rewards.ts';
import { adaptSession, isWorthLogging, toEvent } from './session.ts';
import type { Trainee } from './skills.ts';
import { NEW_STREAK, settleWeek } from './streak.ts';
import { fillWeeks } from './week.ts';

const DAYS_IN_WEEK = 7;

/** A new player's save, with this week's goal already set. */
export function createSave(data: GameData, profile: Profile, today: Day): SaveData {
  return {
    saveVersion: SAVE_VERSION,
    createdDay: today,
    lastBackupDay: null,
    profile,
    progress: NO_PROGRESS,
    wallet: newWallet(data),
    streak: NEW_STREAK,
    weeks: fillWeeks([], today, profile.days),
    away: false,
    news: [],
    checkIn: null,
    session: null,
    events: [],
  };
}

/**
 * Brings the save up to date on a new day. It closes a session left open on an
 * earlier day, keeping whatever was done, sets the goal for each new week, and
 * closes weeks that are over. Anything earned waits in the news for Camp to show.
 * It returns the same save when there is nothing to do.
 */
export function startDay(data: GameData, save: SaveData, today: Day, now: number, rng: Rng): SaveData {
  let next = save;
  const earned: Reward[] = [];
  if (save.session && save.session.day !== today) {
    const closed = closeSession(data, save, now, rng);
    next = closed.save;
    earned.push(...closed.rewards);
  }
  const weeks = fillWeeks(next.weeks, today, next.profile.days, next.away);
  if (weeks !== next.weeks) next = { ...next, weeks };
  for (const week of weeks) {
    const settled = settleWeek(data, next, week.start, week.start < weekStart(today), rng);
    next = settled.save;
    earned.push(...settled.rewards);
  }
  return earned.length ? { ...next, news: [...next.news, ...earned] } : next;
}

/**
 * Turns Away mode on or off, for travel or illness. A week it touches can never
 * count as missed. After coming back, the player can still meet that week's goal.
 */
export function setAway(save: SaveData, away: boolean, today: Day): SaveData {
  const start = weekStart(today);
  const weeks = save.weeks.map((week) => (away && week.start === start ? { ...week, away } : week));
  return { ...save, away, weeks };
}

/** The player as they stand on a day: their switches, and progress eased for any long break. */
export function traineeOn(data: GameData, save: SaveData, day: Day): Trainee {
  return { data, profile: save.profile, progress: progressToday(data, save.progress, save.events, day) };
}

/**
 * Ends the open session, moves targets and pays its rewards. If it completes the
 * weekly goal, the week's rewards are paid at once too. It is logged if anything
 * was done, and quietly dropped if not. `holdAll` keeps every target where it is,
 * for pain that fits no body area.
 */
export function closeSession(
  data: GameData,
  save: SaveData,
  now: number,
  rng: Rng,
  holdAll = false,
): { save: SaveData; changes: StepChange[]; rewards: Reward[] } {
  const { session } = save;
  if (!session || !isWorthLogging(session)) return { save: { ...save, session: null }, changes: [], rewards: [] };
  const event = toEvent(session, now);
  // Easing first means the return after a break starts from the targets the player actually saw.
  const { progress } = traineeOn(data, save, session.day);
  const result = applySession(data, progress, save.profile, event, holdAll);
  const mastered = result.changes.flatMap((change) => change.mastered ?? []);
  const rewards = sessionRewards(data, save.wallet, save.events, event, mastered, rng);
  const logged: SaveData = {
    ...save,
    progress: result.progress,
    wallet: receive(save.wallet, rewards),
    events: [...save.events, { ...event, rewards }],
    session: null,
  };
  const settled = settleWeek(data, logged, weekStart(event.day), false, rng);
  return { save: settled.save, changes: result.changes, rewards: [...rewards, ...settled.rewards] };
}

/** Changes the profile, and makes an open session match the new switches straight away. */
export function changeProfile(data: GameData, save: SaveData, changes: Partial<Profile>): SaveData {
  const next = { ...save, profile: { ...save.profile, ...changes } };
  if (!save.session) return next;
  return { ...next, session: adaptSession(traineeOn(data, next, save.session.day), save.session) };
}

/** Ends the rest for an injured area. Its exercises go back to their starting targets. */
export function endInjury(data: GameData, save: SaveData, area: string): SaveData {
  const injuries = save.profile.injuries.filter((id) => id !== area);
  return changeProfile(data, { ...save, progress: restartArea(data, save.progress, area) }, { injuries });
}

/** Chooses which open skill to train next in a branch, such as one side of a fork. */
export function pickSkill(save: SaveData, branchId: string, skillId: string): SaveData {
  return { ...save, progress: { ...save.progress, picked: { ...save.progress.picked, [branchId]: skillId } } };
}

/** Areas the player called sore today. Yesterday's answer no longer counts. */
export function soreToday(save: SaveData, today: Day): string[] {
  return save.checkIn?.day === today ? save.checkIn.sore : [];
}

/** True when there is something to lose and the last backup is several weeks old. */
export function backupIsDue(data: GameData, save: SaveData, today: Day): boolean {
  const daysSince = daysBetween(save.lastBackupDay ?? save.createdDay, today);
  return save.events.length > 0 && daysSince >= data.rules.reminders.backupEveryWeeks * DAYS_IN_WEEK;
}
