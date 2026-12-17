/**
 * The words shown when training changes because of an injury, soreness, a limit
 * or missing gear. Kept together so the tone stays calm and the true reason is
 * always given. Injury comes first when several reasons apply.
 */
import type { GameData } from '../data/gameDataSchema.ts';
import type { Blockers } from './availability.ts';

/** Joins words as "a", "a and b" or "a, b and c". */
export function listWords(words: readonly string[]): string {
  if (words.length < 2) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

/** Body area names for use inside a sentence, such as "shoulder and lower back". */
export function areaNames(data: GameData, areas: readonly string[]): string {
  return listWords(data.injuries.filter((entry) => areas.includes(entry.id)).map((entry) => entry.label.toLowerCase()));
}

/** Names limits in quotes, exactly as they appear in Settings. */
export function limitNames(data: GameData, limits: readonly string[]): string {
  return listWords(data.limits.filter((entry) => limits.includes(entry.id)).map((entry) => `“${entry.label}”`));
}

/** Explains why some kinds of training are resting while the session goes ahead. */
export function restingMessage(data: GameData, groups: readonly string[], blockers: Blockers): string {
  const names = listWords(groups);
  if (blockers.injuries.length) {
    const recover = blockers.injuries.length > 1 ? 'Let them recover.' : 'Let it recover.';
    return `Today is a day of rest for your ${areaNames(data, blockers.injuries)}. ${recover} ${names} will rest too.`;
  }
  if (blockers.limits.length) {
    return `${names} will rest today, because of ${limitNames(data, blockers.limits)} in Settings.`;
  }
  return `${names} will rest today, because those exercises are switched off in Settings.`;
}

/** Explains a day when no training is possible. */
export function noTrainingMessage(data: GameData, blockers: Blockers): string {
  if (blockers.injuries.length) {
    const recover = blockers.injuries.length > 1 ? 'recover' : 'recovers';
    return `Today is a day of rest while your ${areaNames(data, blockers.injuries)} ${recover}.`;
  }
  if (blockers.limits.length) {
    return `Today is a day of rest, because of ${limitNames(data, blockers.limits)} in Settings.`;
  }
  return 'Today is a day of rest, because the training exercises are switched off in Settings.';
}

/** Explains why there is nothing to swap to. The current exercise always stays available. */
export function noSwapMessage(data: GameData, blockers: Blockers): string {
  const choice = 'Keep this one, or skip it and let this muscle group rest today.';
  if (blockers.injuries.length) {
    return `The other choices work your ${areaNames(data, blockers.injuries)}, so they are resting. ${choice}`;
  }
  if (blockers.limits.length) {
    return `The other choices are hidden by ${limitNames(data, blockers.limits)}. ${choice}`;
  }
  if (blockers.switchedOff) return `The other choices are switched off in Settings. ${choice}`;
  if (blockers.gear.length) return 'No other exercise fits the gear you have.';
  return 'The other choices are already in this quest.';
}

/** The caution for an exercise that works a sore area. */
export function soreMessage(data: GameData, areas: readonly string[]): string {
  const verb = areas.length > 1 ? 'are' : 'is';
  return `Your ${areaNames(data, areas)} ${verb} sore. Go gently, and stop if it turns into pain.`;
}
