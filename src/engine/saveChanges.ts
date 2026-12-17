/** Changes that touch the whole save: creating it, starting a new day, editing the profile and logging a session. */
import type { GameData } from '../data/gameDataSchema.ts';
import { SAVE_VERSION, type Profile, type SaveData } from '../data/saveSchema.ts';
import { daysBetween, type Day } from './days.ts';
import { applySession, NO_PROGRESS, progressToday, restartArea, type StepChange } from './progression.ts';
import { adaptSession, isWorthLogging, toEvent } from './session.ts';
import type { Trainee } from './skills.ts';
import { ensureWeek } from './week.ts';

const DAYS_IN_WEEK = 7;

/** A new player's save, with this week's goal already set. */
export function createSave(profile: Profile, today: Day): SaveData {
  return {
    saveVersion: SAVE_VERSION,
    createdDay: today,
    lastBackupDay: null,
    profile,
    progress: NO_PROGRESS,
    weeks: ensureWeek([], today, profile.days),
    checkIn: null,
    session: null,
    events: [],
  };
}

/**
 * Brings the save up to date on a new day. It sets the goal for a new week, and
 * closes a session left open on an earlier day, keeping whatever was done. It
 * returns the same save when there is nothing to do.
 */
export function startDay(data: GameData, save: SaveData, today: Day, now: number): SaveData {
  const closed = save.session && save.session.day !== today ? closeSession(data, save, now).save : save;
  const weeks = ensureWeek(closed.weeks, today, closed.profile.days);
  return weeks.length === closed.weeks.length ? closed : { ...closed, weeks };
}

/** The player as they stand on a day: their switches, and progress eased for any long break. */
export function traineeOn(data: GameData, save: SaveData, day: Day): Trainee {
  return { data, profile: save.profile, progress: progressToday(data, save.progress, save.events, day) };
}

/**
 * Ends the open session and moves targets. It is logged if anything was done,
 * and quietly dropped if not. `holdAll` keeps every target where it is, for pain
 * that fits no body area.
 */
export function closeSession(
  data: GameData,
  save: SaveData,
  now: number,
  holdAll = false,
): { save: SaveData; changes: StepChange[] } {
  const { session } = save;
  if (!session || !isWorthLogging(session)) return { save: { ...save, session: null }, changes: [] };
  const event = toEvent(session, now);
  // Easing first means the return after a break starts from the targets the player actually saw.
  const { progress } = traineeOn(data, save, session.day);
  const result = applySession(data, progress, save.profile, event, holdAll);
  return {
    save: { ...save, progress: result.progress, events: [...save.events, event], session: null },
    changes: result.changes,
  };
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
