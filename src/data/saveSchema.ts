/**
 * The shape of everything saved on the phone. Used to check the save when the
 * app opens and to check a backup file before it replaces anything.
 * Changing this shape needs a new save version, an upgrade step and a test.
 */
import * as z from 'zod/mini';
import { gameData } from './gameData.ts';

// The published page blocks code built from text, so Zod must not try to build any.
z.config({ jitless: true });

export const SAVE_VERSION = 3;
export const NAME_MAX_LENGTH = 30;

const { schedule } = gameData.rules;
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));
const ids = z.array(z.string());
const count = z.int().check(z.gte(0));
const daysPerWeek = z.int().check(z.gte(schedule.minDays), z.lte(schedule.maxDays));
const trainingType = z.enum(['strength', 'endurance', 'mobility']);
const sessionKind = z.enum(['training', 'short', 'recovery']);
const effort = z.enum(['easy', 'right', 'hard']);

/** What the player told us about themselves. Everything here can be changed in Settings. */
const profile = z.object({
  name: z.string().check(z.maxLength(NAME_MAX_LENGTH)),
  /** "woman", "man", "nonbinary", the player's own words, or null when skipped. Never affects targets. */
  gender: z.nullable(z.string().check(z.maxLength(NAME_MAX_LENGTH))),
  injuries: ids,
  limits: ids,
  gear: ids,
  /** Exercises, warm-up moves and cooldown moves the player has switched off. */
  switchedOff: ids,
  days: daysPerWeek,
  minutes: z.int().check(z.gte(schedule.minMinutes), z.lte(schedule.maxMinutes)),
});

/** One exercise in a session: what was asked, and what was done. */
const step = z.object({
  exerciseId: z.string(),
  sets: count,
  amount: count,
  results: z.array(count),
  effort: z.nullable(effort),
  /** The player's answer about form, asked only when the goal was met in every set. */
  goodForm: z.nullable(z.boolean()),
  /** True when the player chose to try the goal straight away. */
  trial: z.boolean(),
  status: z.enum(['todo', 'done', 'skipped', 'hurt']),
});

/** A countdown. A running one stores the clock time it ends, because iOS pauses apps in the background. */
const timer = z.object({
  purpose: z.enum(['move', 'set', 'rest']),
  totalMs: z.number(),
  /** Clock time it ends, or null while paused. */
  endsAt: z.nullable(z.number()),
  /** Time left when it was last started or paused. */
  leftMs: z.number(),
});

/** The session in progress. Saved after every tap, so closing the app loses nothing. */
const session = z.object({
  day,
  startedAt: z.number(),
  kind: sessionKind,
  type: trainingType,
  sore: ids,
  stage: z.enum(['warmup', 'exercises', 'cooldown', 'checkout']),
  warmup: ids,
  cooldown: ids,
  /** Which warm-up or cooldown move is showing. */
  moveIndex: count,
  steps: z.array(step),
  timer: z.nullable(timer),
  /** A message to show until the player moves on, such as why a muscle group is resting. */
  notice: z.nullable(z.string()),
  painReported: z.boolean(),
});

/** One loot roll: the face of the die, and what it gave. */
const loot = z.object({
  roll: z.int().check(z.gte(1)),
  /** The tier given. It can be better than the roll, after several commons in a row or in a weekly chest. */
  rarity: z.enum(['common', 'uncommon', 'rare', 'legendary']),
  /** Null when every item in the tier was already found, so Embers were given instead. */
  itemId: z.nullable(z.string()),
  embers: count,
});

/** Something earned, stored with its amounts so later balance changes never alter it. */
const reward = z.object({
  reason: z.enum(['training', 'short', 'recovery', 'best', 'mastery', 'week', 'streak', 'chapter']),
  xp: count,
  embers: count,
  /** What it was for: an exercise for "best", a skill for "mastery", the week's Monday, or a streak title. */
  about: z.nullable(z.string()),
  loot: z.nullable(loot),
});

/** A finished session. Events are only ever added, never changed. The ID is the start time. */
const sessionEvent = z.object({
  id: z.number(),
  day,
  endedAt: z.number(),
  kind: sessionKind,
  type: trainingType,
  sore: ids,
  painReported: z.boolean(),
  steps: z.array(step),
  rewards: z.array(reward),
});

/** What the player has achieved. Exercises never trained are left out, and count as being at their start. */
const progress = z.object({
  exercises: z.record(
    z.string(),
    z.object({
      target: count,
      /** Misses in a row. */
      misses: count,
      /** Days the goal was met in every set with good form. */
      goalDays: z.array(day),
    }),
  ),
  /** Mastered skills, each with the day it happened. Nothing is ever removed from here. */
  mastered: z.record(z.string(), day),
  /** The skill the player chose to train in a branch. */
  picked: z.record(z.string(), z.string()),
});

/** What the player owns. XP, items and titles only ever grow. */
const wallet = z.object({
  xp: count,
  embers: count,
  /** Rest tokens, which cover missed sessions by themselves. */
  tokens: count,
  items: ids,
  titles: z.array(z.string()),
  /** Common loot rolls in a row, which lead to a better one. */
  commonsInRow: count,
});

/** A week and how it went. The result is null until the week is decided. */
const week = z.object({
  start: day,
  goal: daysPerWeek,
  /** True if Away mode was on during the week, so it can never count as missed. */
  away: z.boolean(),
  result: z.nullable(z.enum(['success', 'missed', 'away'])),
  tokensUsed: count,
  rewards: z.array(reward),
});

/** Successful weeks, in a row and in total, and the four-week chapter in progress. */
const streak = z.object({
  current: count,
  best: count,
  missedInRow: count,
  successes: count,
  chapterWeeks: count,
  chapterSuccesses: count,
  /** Chapters completed. Each one holds a story page. */
  chapters: count,
});

export const saveSchema = z.object({
  saveVersion: z.literal(SAVE_VERSION),
  createdDay: day,
  lastBackupDay: z.nullable(day),
  profile,
  progress,
  wallet,
  streak,
  weeks: z.array(week),
  /** True while the player is traveling or unwell, which pauses their weeks. */
  away: z.boolean(),
  /** Rewards earned while the player was not looking, such as at the end of a week. Camp shows them once. */
  news: z.array(reward),
  /** The latest answer to "Anything sore or hurting today?". It counts only on its own day. */
  checkIn: z.nullable(z.object({ day, sore: ids })),
  session: z.nullable(session),
  events: z.array(sessionEvent),
});

export type SaveData = z.infer<typeof saveSchema>;
export type Profile = SaveData['profile'];
export type Progress = SaveData['progress'];
export type Wallet = SaveData['wallet'];
export type Streak = SaveData['streak'];
export type Reward = z.infer<typeof reward>;
export type Loot = z.infer<typeof loot>;
export type Week = SaveData['weeks'][number];
export type Session = z.infer<typeof session>;
export type SessionStep = z.infer<typeof step>;
export type SessionEvent = z.infer<typeof sessionEvent>;
export type SessionKind = SessionEvent['kind'];
export type Effort = z.infer<typeof effort>;
export type Timer = z.infer<typeof timer>;
