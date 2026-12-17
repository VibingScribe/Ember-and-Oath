/**
 * Moves a session forward: warm-up, exercises, cooldown, then a last question
 * about pain. Every function takes the session and returns a new one, so the
 * saved copy and the screen always agree.
 */
import type { Exercise, GameData } from '../data/gameDataSchema.ts';
import type { Effort, Profile, Session, SessionEvent, SessionStep } from '../data/saveSchema.ts';
import { findBlockers, isAvailable, pickExercise } from './availability.ts';
import type { Day } from './days.ts';
import { branchesOfKind, getExercise, lookUpMove } from './library.ts';
import { noSwapMessage, restingMessage } from './messages.ts';
import type { Plan } from './planner.ts';
import { pickMoves } from './routine.ts';
import { branchOptions, type Trainee } from './skills.ts';
import { makeStep } from './steps.ts';
import { startTimer } from './timer.ts';

/** Starts a planned session. The plan is copied, so later changes to the plan cannot touch it. */
export function startSession(plan: Plan, day: Day, sore: readonly string[], now: number): Session {
  return settle({
    day,
    startedAt: now,
    kind: plan.kind,
    type: plan.type,
    sore: [...sore],
    stage: 'warmup',
    warmup: plan.warmup,
    cooldown: plan.cooldown,
    moveIndex: 0,
    steps: plan.steps,
    timer: null,
    notice: null,
    painReported: false,
  });
}

/** The exercise the player is on, or undefined outside the exercise stage. */
export function currentStep(session: Session): SessionStep | undefined {
  return session.stage === 'exercises' ? session.steps.find((step) => step.status === 'todo') : undefined;
}

/** The warm-up or cooldown moves for the current stage. */
export function stageMoves(session: Session): string[] {
  if (session.stage === 'warmup') return session.warmup;
  return session.stage === 'cooldown' ? session.cooldown : [];
}

/** The ID of whatever is on screen: a move, an exercise, or nothing at the final question. */
function currentItem(session: Session): string | undefined {
  return currentStep(session)?.exerciseId ?? stageMoves(session)[session.moveIndex];
}

/** Moves on to the next stage when the current one has nothing left in it. */
function settle(session: Session): Session {
  let { stage, moveIndex } = session;
  if (stage === 'warmup' && moveIndex >= session.warmup.length) [stage, moveIndex] = ['exercises', 0];
  if (stage === 'exercises' && !session.steps.some((step) => step.status === 'todo')) [stage, moveIndex] = ['cooldown', 0];
  if (stage === 'cooldown' && moveIndex >= session.cooldown.length) [stage, moveIndex] = ['checkout', 0];
  return { ...session, stage, moveIndex };
}

/** Changes the current exercise step and clears the timer and any old message. */
function updateStep(session: Session, change: (step: SessionStep) => SessionStep): Session {
  const current = currentStep(session);
  const steps = session.steps.map((step) => (step === current ? change(step) : step));
  return settle({ ...session, steps, timer: null, notice: null });
}

/** Goes to the next warm-up or cooldown move. A running timer carries on with the next move. */
export function nextMove(data: GameData, session: Session, now: number): Session {
  const next = settle({ ...session, moveIndex: session.moveIndex + 1, timer: null, notice: null });
  const move = lookUpMove(data, stageMoves(next)[next.moveIndex] ?? '');
  const keepsRunning = session.timer?.endsAt != null && next.stage === session.stage;
  return keepsRunning && move ? { ...next, timer: startTimer('move', move.seconds, now) } : next;
}

/** Leaves out the rest of the warm-up or cooldown. */
export function skipMoves(session: Session): Session {
  return settle({ ...session, moveIndex: stageMoves(session).length, timer: null, notice: null });
}

/** Ends the session where it is and goes to the last question. Sets already logged are kept. */
export function finishEarly(session: Session): Session {
  return { ...session, stage: 'checkout', moveIndex: 0, timer: null, notice: null };
}

/** Records one set. A rest timer starts unless that was the last set. */
export function logSet(data: GameData, session: Session, amount: number, now: number): Session {
  const logged = updateStep(session, (step) => ({ ...step, results: [...step.results, amount] }));
  const step = currentStep(logged);
  if (!step || step.results.length >= step.sets) return logged;
  return { ...logged, timer: startTimer('rest', data.rules.schedule.restSecondsBetweenSets, now) };
}

/** Saves how the exercise felt, and the answer about form when it was asked, then finishes it. */
export function answerEffort(session: Session, effort: Effort, goodForm: boolean | null = null): Session {
  return updateStep(session, (step) => ({ ...step, effort, goodForm, status: 'done' }));
}

/** Leaves the rest of this exercise out. Sets already logged are kept. */
export function skipStep(session: Session): Session {
  return updateStep(session, (step) => ({ ...step, status: 'skipped' }));
}

/** Longest a timed exercise may be in this session. */
function maxMinutes(data: GameData, session: Session, profile: Profile): number {
  return session.kind === 'short' ? data.rules.schedule.shortQuestMinutes : profile.minutes;
}

/** Other exercises for the same skill, or a message saying why there are none. */
export function swapChoices(
  data: GameData,
  session: Session,
  profile: Profile,
): { choices: Exercise[]; message: string | null } {
  const step = currentStep(session);
  if (!step) return { choices: [], message: null };
  const used = session.steps.map((entry) => entry.exerciseId);
  const others = getExercise(data, step.exerciseId).skill.options.filter((option) => option.id !== step.exerciseId);
  const choices = others.filter((option) => isAvailable(option, profile) && !used.includes(option.id));
  return { choices, message: choices.length ? null : noSwapMessage(data, findBlockers(others, profile)) };
}

/** Replaces the current exercise with another one for the same skill, at its own target. */
export function swapStep({ data, profile, progress }: Trainee, session: Session, exerciseId: string): Session {
  const { exercise } = getExercise(data, exerciseId);
  return updateStep(session, () => makeStep(data, progress, exercise, maxMinutes(data, session, profile)));
}

/** Turns the current exercise into a Trial of its goal. See trial.ts for when this is offered. */
export function startTrial(data: GameData, session: Session): Session {
  return updateStep(session, (step) => ({
    ...step,
    amount: getExercise(data, step.exerciseId).exercise.clear,
    trial: true,
  }));
}

/** Adds items to a list, leaving out any already there. */
function addAll(list: readonly string[], items: readonly string[]): string[] {
  return [...new Set([...list, ...items])];
}

/**
 * "This hurts": stops the current exercise or move, switches it off until the
 * player turns it back on, and rests any body areas they name. It is recorded as
 * pain, never as a miss, and the rest of the session is rebuilt around it.
 */
export function reportPain(
  trainee: Trainee,
  session: Session,
  areas: readonly string[],
): { profile: Profile; session: Session } {
  const { profile } = trainee;
  const item = currentItem(session);
  const safer: Profile = {
    ...profile,
    injuries: addAll(profile.injuries, areas),
    switchedOff: item ? addAll(profile.switchedOff, [item]) : profile.switchedOff,
  };
  const stopped = currentStep(session)
    ? updateStep(session, (step) => ({ ...step, status: 'hurt' }))
    : settle({ ...session, moveIndex: session.moveIndex + 1, timer: null, notice: null });
  return { profile: safer, session: adaptSession({ ...trainee, profile: safer }, { ...stopped, painReported: true }) };
}

/**
 * Makes an unfinished session safe after a switch changes. Exercises still to
 * come are replaced by a safe one for the same skill, or else from an easier
 * skill in that branch. If there is none, that muscle group rests and its turn
 * goes to Mobility.
 */
export function adaptSession(trainee: Trainee, session: Session): Session {
  const { data, profile, progress } = trainee;
  const used = session.steps.map((step) => step.exerciseId);
  const resting: string[] = [];
  const steps: SessionStep[] = [];
  for (const step of session.steps) {
    const { exercise, skill, branch } = getExercise(data, step.exerciseId);
    if (step.status !== 'todo' || isAvailable(exercise, profile)) {
      steps.push(step);
    } else if (step.results.length) {
      steps.push({ ...step, status: 'skipped' });
    } else {
      const replacement =
        pickExercise(skill.options, profile, session.sore, used) ??
        pickExercise(branchOptions(trainee, branch.id), profile, session.sore, used);
      if (replacement) {
        steps.push(makeStep(data, progress, replacement, maxMinutes(data, session, profile)));
        used.push(replacement.id);
      } else {
        resting.push(branch.id);
      }
    }
  }
  steps.push(...mobilityInstead(trainee, session, used, resting.length));

  const adapted = settle({
    ...session,
    steps,
    warmup: refillMoves(data, session, profile, 'warmup'),
    cooldown: refillMoves(data, session, profile, 'cooldown'),
  });
  const notice = resting.length ? restingNotice(trainee, resting) : session.notice;
  const sameItem = currentItem(adapted) === currentItem(session) && adapted.stage === session.stage;
  return { ...adapted, notice, timer: sameItem ? session.timer : null };
}

/** Mobility exercises to fill turns left empty by resting muscle groups. */
function mobilityInstead(
  trainee: Trainee,
  session: Session,
  used: readonly string[],
  turns: number,
): SessionStep[] {
  const { data, profile, progress } = trainee;
  return branchesOfKind(data, 'mobility')
    .flatMap((branch) => branchOptions(trainee, branch.id))
    .filter((option) => isAvailable(option, profile) && !used.includes(option.id))
    .slice(0, turns)
    .map((option) => makeStep(data, progress, option, maxMinutes(data, session, profile)));
}

/** The message for branches that had to be dropped. */
function restingNotice(trainee: Trainee, branchIds: readonly string[]): string {
  const { data, profile } = trainee;
  const branches = data.branches.filter((branch) => branchIds.includes(branch.id));
  const options = branches.flatMap((branch) => branchOptions(trainee, branch.id));
  return restingMessage(data, branches.map((branch) => branch.name), findBlockers(options, profile));
}

/** Replaces warm-up or cooldown moves still to come if any of them is no longer suitable. */
function refillMoves(data: GameData, session: Session, profile: Profile, stage: 'warmup' | 'cooldown'): string[] {
  const moves = session[stage];
  const doneCount = session.stage === stage ? session.moveIndex : 0;
  const done = moves.slice(0, doneCount);
  const ahead = moves.slice(doneCount).map((id) => lookUpMove(data, id)!);
  if (ahead.every((move) => isAvailable(move, profile))) return moves;
  const secondsLeft = ahead.reduce((total, move) => total + move.seconds, 0);
  return [...done, ...pickMoves(data.routines[stage], secondsLeft, profile, done)];
}

/** True when the session has something to log: a set, or a pain report. Stopping for pain always counts. */
export function isWorthLogging(session: Session): boolean {
  return session.painReported || session.steps.some((step) => step.results.length > 0);
}

/** Turns a finished session into its log entry, before rewards. Exercises never reached are marked as skipped. */
export function toEvent(session: Session, now: number): SessionEvent {
  return {
    id: session.startedAt,
    day: session.day,
    endedAt: now,
    kind: session.kind,
    type: session.type,
    sore: session.sore,
    painReported: session.painReported,
    steps: session.steps.map((step) => (step.status === 'todo' ? { ...step, status: 'skipped' } : step)),
    rewards: [],
  };
}
