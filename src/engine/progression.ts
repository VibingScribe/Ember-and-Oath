/**
 * Moves targets after training, records mastery, and eases targets back after a
 * long break or an injury. Every number comes from game-data.json.
 */
import type { Exercise, GameData, Skill } from '../data/gameDataSchema.ts';
import type { Effort, Profile, Progress, SessionEvent, SessionStep } from '../data/saveSchema.ts';
import { isAvailable, stressesAny } from './availability.ts';
import { daysBetween, type Day } from './days.ts';
import { getExercise, lookUpExercise } from './library.ts';
import { isUnlocked } from './skills.ts';

export type ExerciseProgress = Progress['exercises'][string];

/** A new player's progress. */
export const NO_PROGRESS: Progress = { exercises: {}, mastered: {}, picked: {} };

/** What one exercise in a session led to. The results screen turns this into words. */
export interface StepChange {
  exerciseId: string;
  from: number;
  to: number;
  /** Why the target was left alone on purpose, if it was. */
  held: 'sore' | 'pain' | null;
  trial: 'passed' | 'missed' | null;
  /** Goal days so far, when this session added one. */
  goalDays: number | null;
  /** The skill mastered by this, and any skills that opened. */
  mastered: string | null;
  opened: string[];
}

/** Keeps a target between the exercise's start and goal. */
function withinRange(exercise: Exercise, target: number): number {
  return Math.min(exercise.clear, Math.max(exercise.start, target));
}

/** Where the player is with an exercise. One never trained is at its start. */
export function exerciseProgress(progress: Progress, exercise: Exercise): ExerciseProgress {
  const saved = progress.exercises[exercise.id];
  if (!saved) return { target: exercise.start, misses: 0, goalDays: [] };
  return { ...saved, target: withinRange(exercise, saved.target) };
}

/** Replaces the saved progress of one exercise. */
function setExercise(progress: Progress, exercise: Exercise, next: ExerciseProgress): Progress {
  return { ...progress, exercises: { ...progress.exercises, [exercise.id]: next } };
}

/** Steps to go up after meeting a target. Without an answer about effort, the target stays. */
function stepsUp(data: GameData, effort: Effort | null): number {
  const { stepsWhenEasy, stepsWhenRight, stepsWhenHard } = data.rules.progression;
  if (effort === 'easy') return stepsWhenEasy;
  return effort === 'right' ? stepsWhenRight : stepsWhenHard;
}

/** True when every planned set was done and each reached this amount. */
function reached(step: SessionStep, amount: number): boolean {
  return step.results.length >= step.sets && step.results.every((result) => result >= amount);
}

/** True when the goal was met in every set, so the player should be asked about form. */
export function reachedGoal(data: GameData, step: SessionStep): boolean {
  return reached(step, getExercise(data, step.exerciseId).exercise.clear);
}

/** The target and misses in a row after an ordinary, pain-free set of results. */
function nextTarget(data: GameData, exercise: Exercise, now: ExerciseProgress, step: SessionStep): ExerciseProgress {
  if (reached(step, now.target)) {
    const target = withinRange(exercise, now.target + stepsUp(data, step.effort) * exercise.step);
    return { ...now, target, misses: 0 };
  }
  // A version shortened to fit the day, or sets left out, says nothing about ability.
  const asked = Math.min(step.amount, now.target);
  const fellShort = step.results.some((result) => result < asked);
  if (!fellShort) return now;
  const misses = now.misses + 1;
  if (misses < data.rules.progression.missesBeforeStepDown) return { ...now, misses };
  return { ...now, target: withinRange(exercise, now.target - exercise.step), misses: 0 };
}

/**
 * A Trial asks for the goal straight away. Passing moves the target to the goal,
 * unless it felt very hard. Missing it changes nothing at all.
 */
function afterTrial(exercise: Exercise, now: ExerciseProgress, step: SessionStep, passed: boolean): ExerciseProgress {
  return passed && step.effort !== 'hard' && step.effort !== null ? { ...now, target: exercise.clear, misses: 0 } : now;
}

/** Facts about the session an exercise was part of. */
interface Occasion {
  event: Pick<SessionEvent, 'day' | 'kind' | 'sore'>;
  /** The player's switches after the session, including any pain they reported. */
  profile: Profile;
  /** True when something hurt that fits no body area, so nothing should move. */
  holdAll: boolean;
}

/** Applies one exercise's results. Returns no change when there is nothing to say about it. */
function applyStep(
  data: GameData,
  progress: Progress,
  step: SessionStep,
  { event, profile, holdAll }: Occasion,
): { progress: Progress; change: StepChange | null } {
  const entry = lookUpExercise(data, step.exerciseId);
  if (!entry || (step.results.length === 0 && step.status !== 'hurt')) return { progress, change: null };
  const { exercise, skill, branch } = entry;
  // Recovery walks are rest, not training. Mobility done on a recovery day does count.
  if (event.kind === 'recovery' && branch.kind !== 'mobility') return { progress, change: null };

  const now = exerciseProgress(progress, exercise);
  const unchanged: StepChange = {
    exerciseId: exercise.id, from: now.target, to: now.target, held: null, trial: null, goalDays: null, mastered: null, opened: [],
  };
  if (holdAll || step.status === 'hurt' || !isAvailable(exercise, profile)) {
    return { progress, change: { ...unchanged, held: 'pain' } };
  }
  if (stressesAny(exercise, event.sore)) return { progress, change: { ...unchanged, held: 'sore' } };

  const goalMet = reachedGoal(data, step) && step.goodForm === true;
  const moved = step.trial ? afterTrial(exercise, now, step, goalMet) : nextTarget(data, exercise, now, step);
  const isNewGoalDay = goalMet && progress.mastered[skill.id] === undefined && !now.goalDays.includes(event.day);
  const goalDays = isNewGoalDay ? [...now.goalDays, event.day] : now.goalDays;
  let next = setExercise(progress, exercise, { ...moved, goalDays });
  const change: StepChange = {
    ...unchanged,
    to: moved.target,
    trial: step.trial ? (goalMet ? 'passed' : 'missed') : null,
    goalDays: isNewGoalDay ? goalDays.length : null,
  };
  if (isNewGoalDay && goalDays.length >= data.rules.progression.clearsToMaster) {
    next = { ...next, mastered: { ...next.mastered, [skill.id]: event.day } };
    change.mastered = skill.id;
    change.opened = openedBy(data, next, skill).map((opened) => opened.id);
  }
  return { progress: next, change };
}

/** Skills that became unlocked because this one was mastered. */
function openedBy(data: GameData, progress: Progress, skill: Skill): Skill[] {
  return data.nodes.filter((entry) => entry.requires.includes(skill.id) && isUnlocked(progress, entry));
}

/** Applies a whole finished session, in order. */
export function applySession(
  data: GameData,
  progress: Progress,
  profile: Profile,
  event: SessionEvent,
  holdAll = false,
): { progress: Progress; changes: StepChange[] } {
  const changes: StepChange[] = [];
  let next = progress;
  for (const step of event.steps) {
    const result = applyStep(data, next, step, { event, profile, holdAll });
    next = result.progress;
    if (result.change) changes.push(result.change);
  }
  return { progress: next, changes };
}

/** The most recent day with any logged activity, recovery included. */
export function lastActiveDay(events: readonly SessionEvent[]): Day | undefined {
  return events.map((event) => event.day).sort().at(-1);
}

/** How many different days the player has logged something, recovery included. This count never goes down. */
export function daysOnTheRoad(events: readonly SessionEvent[]): number {
  return new Set(events.map((event) => event.day)).size;
}

/** True after several quiet days, when Camp should greet the player with something easy. */
export function isReturning(data: GameData, events: readonly SessionEvent[], today: Day): boolean {
  const last = lastActiveDay(events);
  return last !== undefined && daysBetween(last, today) >= data.rules.reminders.quietDaysBeforeGreeting;
}

/** True when the player has been away long enough for targets to start lower. */
export function isBackAfterBreak(data: GameData, events: readonly SessionEvent[], today: Day): boolean {
  const last = lastActiveDay(events);
  return last !== undefined && data.rules.progression.easeBack.some((rule) => daysBetween(last, today) >= rule.afterDaysAway);
}

/**
 * Progress as it stands today. After a long break, targets come down so the
 * return is gentle. Mastered skills and goal days are never touched. It is worked
 * out fresh each time, so one absence can never lower a target twice.
 */
export function progressToday(
  data: GameData,
  progress: Progress,
  events: readonly SessionEvent[],
  today: Day,
): Progress {
  const last = lastActiveDay(events);
  const away = last === undefined ? 0 : daysBetween(last, today);
  const rule = data.rules.progression.easeBack
    .filter((entry) => away >= entry.afterDaysAway)
    .sort((a, b) => a.afterDaysAway - b.afterDaysAway)
    .at(-1);
  if (!rule) return progress;
  return Object.keys(progress.exercises).reduce((eased, id) => {
    const exercise = lookUpExercise(data, id)?.exercise;
    if (!exercise) return eased;
    const now = exerciseProgress(progress, exercise);
    const target = rule.stepsDown === null ? exercise.start : now.target - rule.stepsDown * exercise.step;
    return setExercise(eased, exercise, { ...now, target: withinRange(exercise, target), misses: 0 });
  }, progress);
}

/** Sends every exercise that works this area back to its start, for a careful return after an injury. */
export function restartArea(data: GameData, progress: Progress, area: string): Progress {
  return data.nodes
    .flatMap((skill) => skill.options)
    .filter((exercise) => exercise.stresses.includes(area) && progress.exercises[exercise.id])
    .reduce(
      (next, exercise) =>
        setExercise(next, exercise, { ...exerciseProgress(next, exercise), target: exercise.start, misses: 0 }),
      progress,
    );
}
