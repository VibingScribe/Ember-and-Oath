/** Changes that touch the whole save: creating it, starting a new day, editing the profile and logging a session. */
import type { GameData } from '../data/gameDataSchema.ts';
import { SAVE_VERSION, type Profile, type SaveData } from '../data/saveSchema.ts';
import { daysBetween, type Day } from './days.ts';
import { adaptSession, isWorthLogging, toEvent } from './session.ts';
import { ensureWeek } from './week.ts';

const DAYS_IN_WEEK = 7;

/** A new player's save, with this week's goal already set. */
export function createSave(profile: Profile, today: Day): SaveData {
  return {
    saveVersion: SAVE_VERSION,
    createdDay: today,
    lastBackupDay: null,
    profile,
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
export function startDay(save: SaveData, today: Day, now: number): SaveData {
  const closed = save.session && save.session.day !== today ? closeSession(save, now) : save;
  const weeks = ensureWeek(closed.weeks, today, closed.profile.days);
  return weeks.length === closed.weeks.length ? closed : { ...closed, weeks };
}

/** Ends the open session. It is logged if anything was done, and quietly dropped if not. */
export function closeSession(save: SaveData, now: number): SaveData {
  if (!save.session) return save;
  const events = isWorthLogging(save.session) ? [...save.events, toEvent(save.session, now)] : save.events;
  return { ...save, events, session: null };
}

/** Changes the profile, and makes an open session match the new switches straight away. */
export function changeProfile(data: GameData, save: SaveData, changes: Partial<Profile>): SaveData {
  const profile = { ...save.profile, ...changes };
  return { ...save, profile, session: save.session && adaptSession(data, save.session, profile) };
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
