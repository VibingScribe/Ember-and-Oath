/** Handoff section 10, part C (progression), and the rules around it: mastery, Trials, forks, breaks and injuries. */
import { describe, expect, test } from 'vitest';
import { gameData } from '../../src/data/gameData.ts';
import type { Effort, Profile, Progress, SaveData, SessionEvent, SessionStep } from '../../src/data/saveSchema.ts';
import { addDays } from '../../src/engine/days.ts';
import { getExercise } from '../../src/engine/library.ts';
import { planRecovery, planShortQuests, planTraining } from '../../src/engine/planner.ts';
import {
  applySession, exerciseProgress, isBackAfterBreak, NO_PROGRESS, progressToday, type StepChange,
} from '../../src/engine/progression.ts';
import { closeSession, createSave, endInjury, pickSkill, traineeOn } from '../../src/engine/saveChanges.ts';
import { answerEffort, currentStep, logSet, skipMoves, startSession, startTrial } from '../../src/engine/session.ts';
import { activeSkill, skillState, type Trainee } from '../../src/engine/skills.ts';
import { canTryGoal } from '../../src/engine/trial.ts';
import { context, everyCombination, exerciseIds, injuryIds, logged, MONDAY, player, rollOf, TUESDAY, WEDNESDAY } from './helpers.ts';

const exercise = (id: string) => getExercise(gameData, id).exercise;
const target = (progress: Progress, id: string) => exerciseProgress(progress, exercise(id)).target;
const trainee = (progress: Progress = NO_PROGRESS, profile: Profile = player()): Trainee => ({ data: gameData, profile, progress });
const skill = (id: string) => gameData.nodes.find((entry) => entry.id === id)!;

/** Progress where one exercise is at a given target. */
const at = (id: string, amount: number, extra: Partial<Progress> = {}): Progress => ({
  ...NO_PROGRESS, ...extra, exercises: { [id]: { target: amount, misses: 0, goalDays: [] } },
});

/** Progress with these skills mastered. */
const mastered = (...ids: string[]): Progress => ({
  ...NO_PROGRESS, mastered: Object.fromEntries(ids.map((id) => [id, MONDAY])),
});

/** Trains one exercise once. By default every set meets the target, with good form. */
function train(
  progress: Progress,
  id: string,
  effort: Effort,
  options: { day?: string; results?: number[]; step?: Partial<SessionStep>; event?: Partial<SessionEvent>; profile?: Profile } = {},
): { progress: Progress; change: StepChange } {
  const { sets } = exercise(id);
  const amount = options.step?.amount ?? target(progress, id);
  const results = options.results ?? Array<number>(sets).fill(amount);
  const step = { ...logged(MONDAY, 'strength', [id]).steps[0]!, sets, amount, results, effort, goodForm: true, ...options.step };
  const event = { ...logged(options.day ?? MONDAY, 'strength'), ...options.event, steps: [step] };
  const result = applySession(gameData, progress, options.profile ?? player(), event);
  return { progress: result.progress, change: result.changes[0]! };
}

describe('Part C: progression', () => {
  test('C1: Wall push-up starts at 8. About right gives 10, too easy 12, very hard 8', () => {
    expect(target(NO_PROGRESS, 'wall-pushup')).toBe(8);
    expect(target(train(NO_PROGRESS, 'wall-pushup', 'right').progress, 'wall-pushup')).toBe(10);
    expect(target(train(NO_PROGRESS, 'wall-pushup', 'easy').progress, 'wall-pushup')).toBe(12);
    expect(target(train(NO_PROGRESS, 'wall-pushup', 'hard').progress, 'wall-pushup')).toBe(8);
  });

  test('C2: always about right goes 8, 10, 12, 14, 14, and masters the skill on the fifth session', () => {
    let progress = NO_PROGRESS;
    const asked: number[] = [];
    for (let session = 0; session < 5; session += 1) {
      expect(progress.mastered).toEqual({});
      asked.push(target(progress, 'wall-pushup'));
      progress = train(progress, 'wall-pushup', 'right', { day: addDays(MONDAY, session * 2) }).progress;
    }
    expect(asked).toEqual([8, 10, 12, 14, 14]);
    expect(progress.mastered).toEqual({ 'push-1': '2026-12-22' });
  });

  test('C3: two goal results on the same day count once', () => {
    const first = train(at('wall-pushup', 14), 'wall-pushup', 'right');
    const second = train(first.progress, 'wall-pushup', 'right');
    expect(first.change.goalDays).toBe(1);
    expect(second.change.goalDays).toBeNull();
    expect(second.progress.mastered).toEqual({});
    expect(train(second.progress, 'wall-pushup', 'right', { day: TUESDAY }).change.mastered).toBe('push-1');
  });

  test('C4: target 12 and two misses in a row gives 10, and a success in between resets the count', () => {
    const miss = (progress: Progress) => train(progress, 'wall-pushup', 'hard', { results: [12, 9] }).progress;
    const once = miss(at('wall-pushup', 12));
    expect(target(once, 'wall-pushup')).toBe(12);
    expect(target(miss(once), 'wall-pushup')).toBe(10);
    const recovered = train(once, 'wall-pushup', 'hard').progress;
    expect(target(miss(recovered), 'wall-pushup')).toBe(12);
  });

  test('C5: 14 days away takes 12 to 8, and 28 days away takes any target to its start', () => {
    const events = [logged(MONDAY, 'strength')];
    const after = (id: string, amount: number, days: number) =>
      target(progressToday(gameData, at(id, amount), events, addDays(MONDAY, days)), id);
    expect(after('wall-pushup', 12, 13)).toBe(12);
    expect(after('wall-pushup', 12, 14)).toBe(8);
    expect(after('counter-pushup', 12, 27)).toBe(10);
    expect(after('counter-pushup', 12, 28)).toBe(6);
  });

  test('C6: a sealed level 2 keeps level 3 locked', () => {
    const elbow = trainee(mastered('push-1'), player({ injuries: ['elbow'] }));
    expect(skillState(elbow, skill('push-2'))).toBe('sealed');
    expect(skillState(elbow, skill('push-3'))).toBe('locked');
    expect(skillState(trainee(mastered('push-1')), skill('push-2'))).toBe('open');
  });
});

describe('Targets', () => {
  test('stay between the start and the goal', () => {
    expect(target(train(at('wall-pushup', 14), 'wall-pushup', 'easy').progress, 'wall-pushup')).toBe(14);
    let progress = NO_PROGRESS;
    for (let miss = 0; miss < 4; miss += 1) progress = train(progress, 'wall-pushup', 'hard', { results: [1, 1] }).progress;
    expect(target(progress, 'wall-pushup')).toBe(8);
  });

  test('a version shortened to fit the day leaves the target alone and is not a miss', () => {
    const before = at('brisk-walk', 20, mastered('end-1'));
    const { progress, change } = train(before, 'brisk-walk', 'easy', { step: { amount: 10 } });
    expect(progress.exercises['brisk-walk']).toEqual({ target: 20, misses: 0, goalDays: [] });
    expect(change).toMatchObject({ from: 20, to: 20, held: null });
  });

  test('leaving sets out is not a miss when the sets done were on target', () => {
    const { progress } = train(at('wall-pushup', 12), 'wall-pushup', 'right', { results: [12] });
    expect(progress.exercises['wall-pushup']).toEqual({ target: 12, misses: 0, goalDays: [] });
  });

  test('soreness in the area holds the target for the day', () => {
    const { progress, change } = train(at('wall-pushup', 14), 'wall-pushup', 'easy', { event: { sore: ['elbow'] } });
    expect(change).toMatchObject({ held: 'sore', to: 14, goalDays: null });
    expect(progress).toEqual(at('wall-pushup', 14));
    expect(train(NO_PROGRESS, 'wall-pushup', 'right', { event: { sore: ['knee'] } }).change.to).toBe(10);
  });

  test('pain never counts as a miss or toward mastery', () => {
    const before = at('wall-pushup', 14);
    const hurt = train(before, 'wall-pushup', 'right', { results: [3], step: { status: 'hurt', effort: null } });
    expect(hurt.progress).toEqual(before);
    const reportedAfter = train(before, 'wall-pushup', 'right', { profile: player({ injuries: ['shoulder'] }) });
    expect(reportedAfter.progress).toEqual(before);
    expect(reportedAfter.change.held).toBe('pain');
  });

  test('a recovery walk is rest, but Mobility on a recovery day counts', () => {
    const event = { kind: 'recovery' as const };
    expect(train(NO_PROGRESS, 'easy-walk', 'easy', { event }).progress).toEqual(NO_PROGRESS);
    expect(target(train(NO_PROGRESS, 'breathing-rest', 'right', { event }).progress, 'breathing-rest')).toBe(4);
  });
});

describe('Mastery and forks', () => {
  test('needs good form', () => {
    const goal = at('wall-pushup', 14);
    expect(train(goal, 'wall-pushup', 'right', { step: { goodForm: false } }).change.goalDays).toBeNull();
    expect(train(goal, 'wall-pushup', 'right', { step: { goodForm: null } }).change.goalDays).toBeNull();
  });

  test('one exercise masters the skill and opens what comes next', () => {
    const day1 = train(at('knee-pushup', 12, mastered('push-1', 'push-2')), 'knee-pushup', 'hard');
    const day2 = train(day1.progress, 'knee-pushup', 'hard', { day: WEDNESDAY });
    expect(day2.change).toMatchObject({ mastered: 'push-3', opened: ['push-4a', 'push-4b'] });
  });

  test('the lowest open skill comes first, and the player can pick the other path', () => {
    expect(activeSkill(trainee(), 'push')?.id).toBe('push-1');
    const fork = mastered('push-1', 'push-2', 'push-3');
    expect(activeSkill(trainee(fork), 'push')?.id).toBe('push-4a');
    const save: SaveData = { ...createSave(gameData, player(), MONDAY), progress: fork };
    const picked = pickSkill(save, 'push', 'push-4b');
    expect(activeSkill(trainee(picked.progress), 'push')?.id).toBe('push-4b');
    const done = { ...picked.progress, mastered: { ...picked.progress.mastered, 'push-4b': MONDAY } };
    expect(activeSkill(trainee(done), 'push')?.id, 'a mastered pick gives way').toBe('push-4a');
  });

  test('with nothing left to master, the highest safe skill is repeated', () => {
    const legs = mastered('legs-1', 'legs-2', 'legs-3', 'legs-4a', 'legs-4b');
    expect(activeSkill(trainee(legs), 'legs')?.id).toBe('legs-4b');
    const ankle = activeSkill(trainee(legs, player({ injuries: ['ankle'] })), 'legs')!;
    expect(ankle.level).toBe(4);
    const pull = mastered('pull-1', 'pull-2', 'pull-3');
    expect(activeSkill(trainee(pull), 'pull')?.id, 'no gear').toBe('pull-3');
  });

  test('missing gear is told apart from an injury', () => {
    const pull = mastered('pull-1', 'pull-2', 'pull-3');
    expect(skillState(trainee(pull), skill('pull-4a'))).toBe('needs_gear');
    expect(skillState(trainee(pull, player({ gear: ['band'] })), skill('pull-4a'))).toBe('open');
    expect(skillState(trainee(pull, player({ injuries: ['shoulder'] })), skill('pull-4a'))).toBe('sealed');
  });

  test('a mastered skill stays mastered whatever is switched on', () => {
    const shoulder = trainee(mastered('push-1'), player({ injuries: ['shoulder'] }));
    expect(skillState(shoulder, skill('push-1'))).toBe('mastered');
  });
});

describe('Trial', () => {
  /** A strength session with its warm-up skipped, so Wall push-up is on screen. */
  const session = (sore: string[] = []) => skipMoves(startSession(planTraining(context({ sore })).plan!, MONDAY, sore, 1));

  /** Does a Trial of Wall push-up with these results, then ends the session. */
  function tryGoal(results: number[], effort: Effort) {
    let trial = startTrial(gameData, session());
    expect(currentStep(trial)).toMatchObject({ amount: 14, trial: true });
    for (const result of results) trial = logSet(gameData, trial, result, 1);
    const save = { ...createSave(gameData, player(), MONDAY), session: answerEffort(trial, effort, true) };
    return closeSession(gameData, save, 2, rollOf(1));
  }

  test('passing counts as one goal day and moves the target to the goal', () => {
    const { save, changes } = tryGoal([14, 14], 'right');
    expect(changes[0]).toMatchObject({ trial: 'passed', from: 8, to: 14, goalDays: 1, mastered: null });
    expect(target(save.progress, 'wall-pushup')).toBe(14);
  });

  test('passing with a lot of effort counts, and the target stays comfortable', () => {
    expect(tryGoal([14, 14], 'hard').changes[0]).toMatchObject({ trial: 'passed', to: 8, goalDays: 1 });
  });

  test('missing it changes nothing', () => {
    const { save, changes } = tryGoal([14, 11], 'hard');
    expect(changes[0]).toMatchObject({ trial: 'missed', from: 8, to: 8, goalDays: null });
    expect(save.progress.exercises['wall-pushup']).toEqual({ target: 8, misses: 0, goalDays: [] });
  });

  test('is offered once a day in each branch', () => {
    const now = session();
    const step = currentStep(now)!;
    expect(canTryGoal(trainee(), now, step, [])).toBe(true);
    const { events } = tryGoal([14, 11], 'hard').save;
    expect(canTryGoal(trainee(), now, step, events)).toBe(false);
    expect(canTryGoal(trainee(), { ...now, day: TUESDAY }, step, events)).toBe(true);
    const pull = { ...step, exerciseId: 'seated-squeeze' };
    expect(canTryGoal(trainee(), now, pull, events), 'another branch').toBe(true);
  });

  test('is not offered for a sore area, at the goal, or once mastered', () => {
    const now = session();
    const step = currentStep(now)!;
    expect(canTryGoal(trainee(), session(['shoulder']), step, [])).toBe(false);
    expect(canTryGoal(trainee(at('wall-pushup', 14)), now, step, [])).toBe(false);
    expect(canTryGoal(trainee(mastered('push-1')), now, step, [])).toBe(false);
  });
});

describe('After a break or an injury', () => {
  const back = addDays(MONDAY, 14);
  const events = [logged(MONDAY, 'strength')];

  test('one absence lowers targets once, even when the app is opened several times', () => {
    const save = { ...createSave(gameData, player(), MONDAY), events, progress: at('wall-pushup', 14) };
    const seen = traineeOn(gameData, save, back);
    expect(target(seen.progress, 'wall-pushup')).toBe(10);
    const plan = planTraining({ ...context(), ...seen, events, today: back }).plan!;
    let session = skipMoves(startSession(plan, back, [], 1));
    session = logSet(gameData, logSet(gameData, session, 10, 1), 10, 1);
    const after = closeSession(gameData, { ...save, session: answerEffort(session, 'right') }, 2, rollOf(1)).save;
    expect(target(after.progress, 'wall-pushup')).toBe(12);
    expect(target(traineeOn(gameData, after, addDays(back, 1)).progress, 'wall-pushup')).toBe(12);
  });

  test('mastered skills and goal days survive any absence', () => {
    const before: Progress = { ...mastered('push-1'), exercises: { 'wall-pushup': { target: 14, misses: 1, goalDays: [MONDAY] } } };
    const after = progressToday(gameData, before, events, addDays(MONDAY, 400));
    expect(after.mastered).toEqual(before.mastered);
    expect(after.exercises['wall-pushup']).toEqual({ target: 8, misses: 0, goalDays: [MONDAY] });
  });

  test('a new player is never treated as returning', () => {
    expect(isBackAfterBreak(gameData, [], back)).toBe(false);
    expect(isBackAfterBreak(gameData, events, addDays(MONDAY, 13))).toBe(false);
    expect(isBackAfterBreak(gameData, events, back)).toBe(true);
  });

  test('ending an injury restarts only the exercises for that area', () => {
    const progress: Progress = {
      ...mastered('legs-1'),
      exercises: {
        'sit-to-stand': { target: 14, misses: 1, goalDays: [MONDAY] },
        'wall-pushup': { target: 12, misses: 0, goalDays: [] },
      },
    };
    const save = { ...createSave(gameData, player({ injuries: ['knee', 'neck'] }), MONDAY), progress };
    const after = endInjury(gameData, save, 'knee');
    expect(after.profile.injuries).toEqual(['neck']);
    expect(target(after.progress, 'sit-to-stand')).toBe(8);
    expect(target(after.progress, 'wall-pushup')).toBe(12);
    expect(after.progress.mastered).toEqual(progress.mastered);
  });
});

describe('Planning with progress', () => {
  test('quests use the current skill and target in each branch', () => {
    const progress = at('counter-pushup', 9, mastered('push-1'));
    expect(planTraining(context({ progress })).plan!.steps[0]).toMatchObject({ exerciseId: 'counter-pushup', sets: 3, amount: 9 });
  });

  test('a walk too long for the day is shortened, with the full one offered as an Expedition', () => {
    const progress = at('brisk-walk', 25, mastered('end-1'));
    const ctx = context({ progress, profile: player({ minutes: 20 }), events: [logged(MONDAY, 'strength')], today: TUESDAY });
    const { plan, expedition } = planTraining(ctx);
    expect(plan!.steps[0]).toMatchObject({ exerciseId: 'brisk-walk', amount: 20 });
    expect(expedition!.steps).toMatchObject([{ exerciseId: 'brisk-walk', amount: 25 }]);
    expect(planTraining({ ...ctx, profile: player({ minutes: 25 }) }).expedition).toBeNull();
  });

  test('every quest is safe at every stage of the tree, for every set of injuries', () => {
    const stages = [1, 2, 3, 4].map((level) =>
      mastered(...gameData.nodes.filter((entry) => entry.level <= level).map((entry) => entry.id)),
    );
    for (const progress of stages) {
      for (const injuries of everyCombination(injuryIds)) {
        const ctx = context({ progress, profile: player({ injuries, minutes: 60 }) });
        const plans = [planTraining(ctx).plan, ...planShortQuests(ctx), ...planRecovery(ctx)].filter((plan) => plan !== null);
        expect(plans.length).toBeGreaterThan(0);
        for (const id of plans.flatMap(exerciseIds)) {
          expect(exercise(id).stresses.some((area) => injuries.includes(area)), id).toBe(false);
          expect(exercise(id).gear, id).toEqual([]);
        }
      }
    }
  });
});
