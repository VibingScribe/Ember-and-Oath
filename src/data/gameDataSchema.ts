/**
 * The expected shape of content/game-data.json.
 * Used by the build and the tests to reject mistakes, and to give the rest of
 * the code accurate types. Objects are strict, so a misspelled field is an error.
 */
import { z } from 'zod';

const id = z.string().regex(/^[a-z0-9]+([-_][a-z0-9]+)*$/, 'IDs use lowercase letters, numbers, - and _');
const text = z.string().trim().min(1);
const positive = z.number().int().positive();
const amount = z.number().int().nonnegative();
const rarity = z.enum(['common', 'uncommon', 'rare', 'legendary']);
const label = z.strictObject({ id, label: text });

const exercise = z.strictObject({
  id,
  name: text,
  metric: z.enum(['reps', 'seconds', 'minutes', 'rounds']),
  sets: positive,
  start: positive,
  clear: positive,
  step: positive,
  perSide: z.boolean(),
  stresses: z.array(id),
  gear: z.array(id),
  floor: z.boolean(),
  impact: z.boolean(),
  how: text,
});

const skill = z.strictObject({
  id,
  branch: id,
  level: positive,
  title: text,
  path: text.nullable(),
  requires: z.array(id),
  motions: z.array(text).min(1),
  muscles: z.array(text).min(1),
  options: z.array(exercise).min(2, 'every skill needs at least two exercises'),
});

/** A short warm-up or cooldown move. It carries the same safety tags as an exercise. */
const move = z.strictObject({
  id,
  name: text,
  seconds: positive,
  stresses: z.array(id),
  gear: z.array(id),
  floor: z.boolean(),
  impact: z.boolean(),
  how: text,
});

const rules = z.strictObject({
  schedule: z.strictObject({
    defaultDays: positive,
    minDays: positive,
    maxDays: positive,
    defaultMinutes: positive,
    minMinutes: positive,
    maxMinutes: positive,
    weekStartsOn: z.literal('monday'),
    dayStartsAtHour: z.number().int().min(0).max(23),
    pattern: z.record(z.string(), z.array(z.enum(['S', 'E']))),
    warmupMinutes: positive,
    cooldownMinutes: positive,
    minutesPerStrengthExercise: positive,
    restSecondsBetweenSets: positive,
    maxStrengthExercises: positive,
    strengthTimesPerWeekAim: positive,
    spareMinutesForMobility: positive,
    spareMinutesForEndurance: positive,
    shortQuestMinutes: positive,
    minutesPerRound: positive,
    fastMinutesPerRound: positive,
    recoveryExercises: z.array(id).min(1),
  }),
  progression: z.strictObject({
    stepsWhenEasy: amount,
    stepsWhenRight: amount,
    stepsWhenHard: amount,
    missesBeforeStepDown: positive,
    clearsToMaster: positive,
    easeBack: z.array(
      /** Null sends targets all the way back to the start. */
      z.strictObject({ afterDaysAway: positive, stepsDown: positive.nullable() }),
    ),
    trialsPerBranchPerDay: positive,
  }),
  xp: z.strictObject({
    trainingSession: amount,
    shortQuest: amount,
    recoveryQuest: amount,
    personalBest: amount,
    personalBestMaxPerDay: amount,
    nodeMastered: amount,
    weeklyGoal: amount,
    chapter: amount,
    levelBase: positive,
    levelGrowth: amount,
    levelsPerPerk: positive,
  }),
  embers: z.strictObject({
    trainingSession: amount,
    shortQuest: amount,
    recoveryQuest: amount,
    nodeMastered: amount,
    weeklyGoal: amount,
    chapter: amount,
  }),
  streak: z.strictObject({
    startTokens: amount,
    maxTokens: amount,
    successfulWeeksPerToken: positive,
    minSessionsToUseToken: amount,
    missedWeeksBeforeHalving: positive,
    halveOncePerAbsence: z.boolean(),
    milestones: z.array(z.strictObject({ weeks: positive, embers: amount, title: text })),
  }),
  chapter: z.strictObject({ weeks: positive, successfulWeeksNeeded: positive }),
  loot: z.strictObject({
    die: positive,
    bands: z.array(z.strictObject({ min: positive, max: positive, rarity })),
    pityAfterCommons: positive,
    duplicateEmbers: z.record(rarity, amount),
  }),
  reminders: z.strictObject({ quietDaysBeforeGreeting: positive, backupEveryWeeks: positive }),
  weeklyActiveMinutesGuideline: positive,
});

export const gameDataSchema = z.strictObject({
  version: positive,
  branches: z.array(
    z.strictObject({ id, name: text, title: text, kind: z.enum(['strength', 'endurance', 'mobility']) }),
  ),
  injuries: z.array(label),
  limits: z.array(label),
  gear: z.array(label),
  nodes: z.array(skill),
  routines: z.strictObject({ warmup: z.array(move).min(1), cooldown: z.array(move).min(1) }),
  rules,
  camp: z.array(z.strictObject({ id, name: text, cost: positive, effect: text })),
  loot: z.array(z.strictObject({ id, name: text, rarity })),
});

export type GameData = z.infer<typeof gameDataSchema>;
export type Skill = GameData['nodes'][number];
export type Exercise = Skill['options'][number];
export type Move = GameData['routines']['warmup'][number];
