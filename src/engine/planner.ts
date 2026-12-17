/**
 * Plans today's quest. Every choice passes through the safety filter in
 * availability.ts, so a switch in Settings changes the plan at once.
 */
import type { Exercise, GameData } from '../data/gameDataSchema.ts';
import type { SessionEvent, SessionKind, SessionStep } from '../data/saveSchema.ts';
import { findBlockers, isAvailable, pickExercise, stressesAny } from './availability.ts';
import type { Day } from './days.ts';
import { branchesOfKind, getExercise, lookUpExercise, type Branch, type TrainingType } from './library.ts';
import { noTrainingMessage, restingMessage } from './messages.ts';
import { pickMoves } from './routine.ts';
import { branchOptions, type Trainee } from './skills.ts';
import { makeStep, stepMinutes } from './steps.ts';
import { strengthIsTooSoon, weekProgress, type WeekGoal } from './week.ts';

/** Everything the planner needs to know. Progress must already be eased for any long break. */
export interface PlanContext extends Trainee {
  weeks: readonly WeekGoal[];
  events: readonly SessionEvent[];
  sore: readonly string[];
  today: Day;
}

/** One session the player can start. */
export interface Plan {
  kind: SessionKind;
  type: TrainingType;
  steps: SessionStep[];
  warmup: string[];
  cooldown: string[];
}

/** Today's training, or no plan when nothing is safe. The messages explain anything unusual. */
export interface TrainingPlan {
  plan: Plan | null;
  /** The full-length version, when the plan had to be shortened to fit the player's minutes. */
  expedition: Plan | null;
  messages: string[];
}

/** The exercise to offer in a branch, or undefined when the whole branch is sealed. */
function pickFromBranch(ctx: PlanContext, branch: Branch, exclude: string[] = []): Exercise | undefined {
  return pickExercise(branchOptions(ctx, branch.id), ctx.profile, ctx.sore, exclude);
}

/** The last day a branch had at least one set logged, or an empty text if never, which sorts first. */
function lastTrained(ctx: PlanContext, branch: Branch): Day {
  const days = ctx.events
    .filter((event) =>
      event.steps.some(
        (step) => step.results.length > 0 && lookUpExercise(ctx.data, step.exerciseId)?.branch.id === branch.id,
      ),
    )
    .map((event) => event.day);
  return days.sort().at(-1) ?? '';
}

/** Strength branches with something safe to offer, least recently trained first. Ties keep their listed order. */
function strengthQueue(ctx: PlanContext): Branch[] {
  return branchesOfKind(ctx.data, 'strength')
    .filter((branch) => pickFromBranch(ctx, branch))
    .map((branch) => ({ branch, last: lastTrained(ctx, branch) }))
    .sort((a, b) => a.last.localeCompare(b.last))
    .map(({ branch }) => branch);
}

/** Number of strength exercises that fit, after the warm-up and cooldown. */
function strengthSlots(data: GameData, minutes: number): number {
  const { warmupMinutes, cooldownMinutes, minutesPerStrengthExercise, maxStrengthExercises } = data.rules.schedule;
  const fits = Math.floor((minutes - warmupMinutes - cooldownMinutes) / minutesPerStrengthExercise);
  return Math.min(maxStrengthExercises, Math.max(1, fits));
}

/** How many times a week each muscle group is trained, on average, with this schedule. */
export function strengthTimesPerWeek(data: GameData, days: number, minutes: number): number {
  const strengthDays = (data.rules.schedule.pattern[days] ?? []).filter((type) => type === 'S').length;
  return (strengthDays * strengthSlots(data, minutes)) / branchesOfKind(data, 'strength').length;
}

/** Up to `count` different Mobility exercises as steps. Ones that avoid sore areas come first. */
function mobilitySteps(ctx: PlanContext, count: number, maxMinutes: number): SessionStep[] {
  return branchesOfKind(ctx.data, 'mobility')
    .flatMap((branch) => branchOptions(ctx, branch.id))
    .filter((exercise) => isAvailable(exercise, ctx.profile))
    .sort((a, b) => Number(stressesAny(a, ctx.sore)) - Number(stressesAny(b, ctx.sore)))
    .slice(0, count)
    .map((exercise) => makeStep(ctx.data, ctx.progress, exercise, maxMinutes));
}

/** The Endurance step, or undefined when every Endurance exercise is ruled out. */
function enduranceStep(ctx: PlanContext, maxMinutes: number): SessionStep | undefined {
  const exercise = branchesOfKind(ctx.data, 'endurance')
    .map((branch) => pickFromBranch(ctx, branch))
    .find(Boolean);
  return exercise && makeStep(ctx.data, ctx.progress, exercise, maxMinutes);
}

/**
 * A strength day: warm-up, one exercise from each branch that fits, cooldown.
 * Slots that sealed branches leave empty go to Mobility. Spare time goes to
 * Endurance when its full target fits, then to Mobility.
 */
function planStrength(ctx: PlanContext): Plan {
  const { data, profile } = ctx;
  const { schedule } = data.rules;
  const slots = strengthSlots(data, profile.minutes);
  const chosen = strengthQueue(ctx).slice(0, slots);
  const steps = chosen.map((branch) => makeStep(data, ctx.progress, pickFromBranch(ctx, branch)!, profile.minutes));

  let spare =
    profile.minutes - schedule.warmupMinutes - schedule.cooldownMinutes - slots * schedule.minutesPerStrengthExercise;
  const endurance = enduranceStep(ctx, profile.minutes);
  if (endurance && spare >= schedule.spareMinutesForEndurance && stepMinutes(data, endurance) <= spare) {
    steps.push(endurance);
    spare -= stepMinutes(data, endurance);
  }
  const mobilityCount = slots - chosen.length + (spare >= schedule.spareMinutesForMobility ? 1 : 0);
  steps.push(...mobilitySteps(ctx, mobilityCount, schedule.minutesPerStrengthExercise));

  return {
    kind: 'training',
    type: 'strength',
    steps,
    warmup: pickMoves(data.routines.warmup, schedule.warmupMinutes * 60, profile),
    cooldown: pickMoves(data.routines.cooldown, schedule.cooldownMinutes * 60, profile),
  };
}

/** An endurance day: the current Endurance exercise, then Mobility if enough minutes are left. */
function planEndurance(ctx: PlanContext, main: SessionStep): Plan {
  const { data, profile } = ctx;
  const left = profile.minutes - stepMinutes(data, main);
  const extra = left >= data.rules.schedule.spareMinutesForMobility ? mobilitySteps(ctx, 1, left) : [];
  return { kind: 'training', type: 'endurance', steps: [main, ...extra], warmup: [], cooldown: [] };
}

/** Explains, in one message, any branches of these kinds that have nothing safe to offer. */
function sealedMessages(ctx: PlanContext, kinds: TrainingType[]): string[] {
  const sealed = ctx.data.branches.filter((branch) => kinds.includes(branch.kind) && !pickFromBranch(ctx, branch));
  if (!sealed.length) return [];
  const blockers = findBlockers(sealed.flatMap((branch) => branchOptions(ctx, branch.id)), ctx.profile);
  return [restingMessage(ctx.data, sealed.map((branch) => branch.name), blockers)];
}

/**
 * The training session due today: the next type left in the week's list, unless
 * strength is too soon or that type has nothing safe, in which case the other
 * type takes its place. Once the list is used up, strength comes first again.
 */
export function planTraining(ctx: PlanContext): TrainingPlan {
  const wanted = weekProgress(ctx.data, ctx.weeks, ctx.events, ctx.today).left[0] ?? 'S';
  const tooSoon = strengthIsTooSoon(ctx.events, ctx.today);
  const canDoStrength = !tooSoon && strengthQueue(ctx).length > 0;
  const endurance = enduranceStep(ctx, ctx.profile.minutes);

  if (canDoStrength && (wanted === 'S' || !endurance)) {
    const messages = sealedMessages(ctx, wanted === 'S' ? ['strength'] : ['strength', 'endurance']);
    return { plan: planStrength(ctx), expedition: null, messages };
  }
  if (endurance) {
    const recovering = 'Your muscles are still recovering from strength training, so today is endurance.';
    const unusual = wanted === 'E' ? [] : tooSoon ? [recovering] : sealedMessages(ctx, ['strength']);
    const full = makeStep(ctx.data, ctx.progress, getExercise(ctx.data, endurance.exerciseId).exercise);
    const expedition = full.amount > endurance.amount ? singleStepPlan(ctx.data, 'training', full) : null;
    return { plan: planEndurance(ctx, endurance), expedition, messages: unusual };
  }
  // Nothing is possible. When strength is only too soon, its own blockers are not the reason.
  const kinds: TrainingType[] = tooSoon ? ['endurance'] : ['strength', 'endurance'];
  const blocked = kinds.flatMap((kind) => branchesOfKind(ctx.data, kind)).flatMap((branch) => branchOptions(ctx, branch.id));
  return { plan: null, expedition: null, messages: [noTrainingMessage(ctx.data, findBlockers(blocked, ctx.profile))] };
}

/** Wraps one step as a session with no warm-up or cooldown. */
function singleStepPlan(data: GameData, kind: SessionKind, step: SessionStep): Plan {
  const type = getExercise(data, step.exerciseId).branch.kind;
  return { kind, type, steps: [step], warmup: [], cooldown: [] };
}

/**
 * Short quests to choose from: one exercise of about five minutes from each kind
 * of training, with the kind due today first. Strength is left out when it was
 * trained yesterday or today.
 */
export function planShortQuests(ctx: PlanContext): Plan[] {
  const { data } = ctx;
  const minutes = data.rules.schedule.shortQuestMinutes;
  const branch = strengthIsTooSoon(ctx.events, ctx.today) ? undefined : strengthQueue(ctx)[0];
  const strength = branch && makeStep(data, ctx.progress, pickFromBranch(ctx, branch)!, minutes);
  const endurance = enduranceStep(ctx, minutes);
  const enduranceIsDue = weekProgress(data, ctx.weeks, ctx.events, ctx.today).left[0] === 'E';
  const ordered = enduranceIsDue ? [endurance, strength] : [strength, endurance];
  return [...ordered, ...mobilitySteps(ctx, 1, minutes)]
    .filter((step) => step !== undefined)
    .map((step) => singleStepPlan(data, 'short', step));
}

/** Recovery choices: the current Mobility exercise, an easy walk or slow breathing, without repeats. */
export function planRecovery(ctx: PlanContext): Plan[] {
  const { data, profile } = ctx;
  const listed = data.rules.schedule.recoveryExercises
    .map((id) => getExercise(data, id).exercise)
    .filter((exercise) => isAvailable(exercise, profile))
    .map((exercise) => makeStep(data, ctx.progress, exercise, profile.minutes));
  return [...mobilitySteps(ctx, 1, profile.minutes), ...listed]
    .filter((step, index, all) => all.findIndex((other) => other.exerciseId === step.exerciseId) === index)
    .map((step) => singleStepPlan(data, 'recovery', step));
}

/** About how long a plan takes, in minutes, including its warm-up and cooldown. */
export function planMinutes(data: GameData, plan: Plan): number {
  const { warmupMinutes, cooldownMinutes } = data.rules.schedule;
  const around = (plan.warmup.length ? warmupMinutes : 0) + (plan.cooldown.length ? cooldownMinutes : 0);
  return plan.steps.reduce((total, step) => total + stepMinutes(data, step), around);
}
