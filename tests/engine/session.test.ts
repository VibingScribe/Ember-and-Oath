/** A session from start to log entry, including This hurts (handoff test B5), swaps and timers. */
import { describe, expect, test } from 'vitest';
import { gameData } from '../../src/data/gameData.ts';
import type { Profile, Session } from '../../src/data/saveSchema.ts';
import { isAvailable } from '../../src/engine/availability.ts';
import { getExercise, lookUpMove } from '../../src/engine/library.ts';
import { planShortQuests, planTraining } from '../../src/engine/planner.ts';
import { NO_PROGRESS } from '../../src/engine/progression.ts';
import { changeProfile, closeSession, createSave, soreToday, startDay } from '../../src/engine/saveChanges.ts';
import {
  adaptSession, answerEffort, currentStep, isWorthLogging, logSet, nextMove, reportPain, skipMoves, skipStep,
  stageMoves, startSession, swapChoices, swapStep, toEvent,
} from '../../src/engine/session.ts';
import { pauseTimer, remainingMs, resumeTimer, startTimer } from '../../src/engine/timer.ts';
import { context, player, rollOf, MONDAY, TUESDAY, WEDNESDAY } from './helpers.ts';

const NOW = Date.parse('2026-12-14T18:00:00Z');

/** A new player, with any switches changed. */
const trainee = (profile = player()) => ({ data: gameData, profile, progress: NO_PROGRESS });

/** Monday's strength session. */
function start(profile: Profile = player()): Session {
  return startSession(planTraining(context({ profile })).plan!, MONDAY, [], NOW);
}

/** Logs every set of the current exercise at its target. */
function finishStep(session: Session): Session {
  const id = currentStep(session)!.exerciseId;
  let next = session;
  for (let set = 0; set < getExercise(gameData, id).exercise.sets; set += 1) {
    next = logSet(gameData, next, currentStep(next)!.amount, NOW);
  }
  return answerEffort(next, 'right');
}

const stepStatus = (session: Session, id: string) => session.steps.find((step) => step.exerciseId === id)?.status;

describe('A normal session', () => {
  test('goes through the warm-up, four exercises, the cooldown and the last question', () => {
    let session = start();
    expect(session.stage).toBe('warmup');
    expect(session.warmup).toHaveLength(6);
    expect(session.cooldown).toHaveLength(4);
    for (let move = 0; move < 6; move += 1) session = nextMove(gameData, session, NOW);
    expect(session.stage).toBe('exercises');
    expect(currentStep(session)).toMatchObject({ exerciseId: 'wall-pushup', sets: 2, amount: 8 });
    for (let step = 0; step < 4; step += 1) session = finishStep(session);
    expect(session.stage).toBe('cooldown');
    expect(skipMoves(session).stage).toBe('checkout');
    const event = toEvent(session, NOW + 1);
    expect(event).toMatchObject({ day: MONDAY, kind: 'training', type: 'strength', painReported: false });
    expect(event.steps.every((step) => step.status === 'done' && step.effort === 'right')).toBe(true);
  });

  test('rests between sets but not after the last one', () => {
    let session = logSet(gameData, skipMoves(start()), 8, NOW);
    expect(session.timer).toMatchObject({ purpose: 'rest', endsAt: NOW + 60_000 });
    session = logSet(gameData, session, 6, NOW);
    expect(session.timer).toBeNull();
    expect(currentStep(session)?.results).toEqual([8, 6]);
  });

  test('a running warm-up timer carries on with the next move', () => {
    const running = { ...start(), timer: startTimer('move', 30, NOW) };
    expect(nextMove(gameData, running, NOW + 30_000).timer?.endsAt).toBe(NOW + 60_000);
    expect(nextMove(gameData, start(), NOW).timer).toBeNull();
  });

  test('a skipped exercise keeps the sets already done', () => {
    const session = skipStep(logSet(gameData, skipMoves(start()), 8, NOW));
    expect(session.steps[0]).toMatchObject({ status: 'skipped', results: [8], effort: null });
    expect(currentStep(session)?.exerciseId).toBe('seated-squeeze');
  });
});

describe('Swap', () => {
  test('offers the other safe exercise for the same skill', () => {
    const session = skipMoves(start());
    const { choices, message } = swapChoices(gameData, session, player());
    expect(choices.map((choice) => choice.id)).toEqual(['wall-pushup-narrow']);
    expect(message).toBeNull();
    expect(currentStep(swapStep(trainee(), session, 'wall-pushup-narrow'))).toMatchObject({ amount: 6 });
  });

  test('explains a missing swap with the true reason', () => {
    const reason = (changes: Partial<Profile>) => {
      const profile = player(changes);
      let session = skipMoves(start(profile));
      while (currentStep(session)?.exerciseId !== 'glute-bridge') session = skipStep(session);
      return swapChoices(gameData, session, profile).message;
    };
    expect(reason({ injuries: ['knee'] })).toContain('work your knee, so they are resting');
    expect(reason({ switchedOff: ['sit-to-stand'] })).toContain('switched off in Settings');
  });

  test('blames gear only when gear is the reason', () => {
    const hang = gameData.nodes.find((skill) => skill.id === 'pull-4b')!.options;
    const step = { exerciseId: hang[0]!.id, sets: 3, amount: 10, results: [], effort: null, goodForm: null, trial: false, status: 'todo' as const };
    const session = { ...skipMoves(start()), steps: [step] };
    expect(swapChoices(gameData, session, player()).message).toBe('No other exercise fits the gear you have.');
  });
});

describe('This hurts', () => {
  test('B5: records no miss and switches the exercise off until the player turns it back on', () => {
    const begun = logSet(gameData, skipMoves(start()), 8, NOW);
    const { profile, session } = reportPain(trainee(), begun, []);
    expect(session.steps[0]).toMatchObject({ exerciseId: 'wall-pushup', status: 'hurt', effort: null });
    expect(session.painReported).toBe(true);
    expect(profile.switchedOff).toEqual(['wall-pushup']);

    const later = (saved: Profile) =>
      planTraining(context({ profile: saved, today: WEDNESDAY })).plan!.steps.map((step) => step.exerciseId);
    expect(later(profile)).not.toContain('wall-pushup');
    expect(later(profile)).toContain('wall-pushup-narrow');
    expect(later({ ...profile, switchedOff: [] })).toContain('wall-pushup');
  });

  test('naming an area rests it, rebuilds the session, and says why', () => {
    const { profile, session } = reportPain(trainee(), skipMoves(start()), ['shoulder']);
    expect(profile.injuries).toEqual(['shoulder']);
    expect(session.steps.map((step) => step.exerciseId)).toEqual([
      'wall-pushup', 'sit-to-stand', 'heel-tap', 'breathing-rest',
    ]);
    expect(session.notice).toBe('Today is a day of rest for your shoulder. Let it recover. Pull will rest too.');
    expect(session.cooldown).not.toContain('cool-chest-opener');
  });

  test('works on a warm-up move: it stops, is replaced, and the warm-up keeps its length', () => {
    const session = nextMove(gameData, start(), NOW);
    expect(session.warmup[1]).toBe('warm-arm-circles');
    const after = reportPain(trainee(), session, ['shoulder']);
    expect(after.profile.switchedOff).toEqual(['warm-arm-circles']);
    expect(after.session.moveIndex).toBe(2);
    expect(after.session.warmup).toHaveLength(6);
    for (const id of after.session.warmup.slice(2)) {
      expect(isAvailable(lookUpMove(gameData, id)!, after.profile), id).toBe(true);
    }
  });

  test('a session that stops for pain before any set still counts', () => {
    const quest = planShortQuests(context())[0]!;
    const { session } = reportPain(trainee(), startSession(quest, MONDAY, [], NOW), []);
    expect(session.stage).toBe('checkout');
    expect(isWorthLogging(session)).toBe(true);
  });
});

describe('Switches changed during a session', () => {
  test('a paused exercise that is no longer safe is replaced, and finished ones stay', () => {
    let session = finishStep(skipMoves(start()));
    session = skipStep(session);
    const after = adaptSession(trainee(player({ injuries: ['knee', 'shoulder'] })), session);
    expect(after.steps[0]).toMatchObject({ exerciseId: 'wall-pushup', status: 'done' });
    expect(currentStep(after)?.exerciseId).toBe('glute-bridge');
  });

  test('a safe session is left exactly as it was', () => {
    const session = { ...start(), timer: startTimer('move', 30, NOW) };
    expect(adaptSession(trainee(player({ gear: ['band'] })), session)).toEqual(session);
  });

  test('every move and exercise still to come is safe after any single injury', () => {
    for (const { id } of gameData.injuries) {
      const profile = player({ injuries: [id] });
      let session = adaptSession(trainee(profile), start());
      while (session.stage !== 'checkout') {
        const step = currentStep(session);
        const item = step ? getExercise(gameData, step.exerciseId).exercise : lookUpMove(gameData, stageMoves(session)[session.moveIndex]!)!;
        expect(isAvailable(item, profile), `${id}: ${item.id}`).toBe(true);
        session = step ? skipStep(session) : nextMove(gameData, session, NOW);
      }
    }
  });
});

describe('The save around a session', () => {
  const withSession = () => ({ ...createSave(gameData, player(), MONDAY), session: skipMoves(start()) });

  test('a session left open on an earlier day is closed, keeping what was done', () => {
    const save = withSession();
    const trained = { ...save, session: logSet(gameData, save.session, 8, NOW) };
    const next = startDay(gameData, trained, TUESDAY, NOW, rollOf(1));
    expect(next.session).toBeNull();
    expect(next.events[0]).toMatchObject({ day: MONDAY, steps: [{ results: [8], status: 'skipped' }, {}, {}, {}] });
    expect(startDay(gameData, trained, MONDAY, NOW, rollOf(1)).session).not.toBeNull();
  });

  test('a session with nothing done is not logged', () => {
    expect(closeSession(gameData, withSession(), NOW, rollOf(1)).save.events).toEqual([]);
  });

  test('changing a switch updates the open session at once', () => {
    const changed = changeProfile(gameData, withSession(), { injuries: ['knee'] });
    expect(stepStatus(changed.session!, 'sit-to-stand')).toBeUndefined();
    expect(stepStatus(changed.session!, 'glute-bridge')).toBe('todo');
  });

  test('soreness lasts for that day only', () => {
    const save = { ...withSession(), checkIn: { day: MONDAY, sore: ['knee'] } };
    expect(soreToday(save, MONDAY)).toEqual(['knee']);
    expect(soreToday(save, TUESDAY)).toEqual([]);
  });
});

test('timers follow the clock, so a pause by iOS loses nothing', () => {
  const timer = startTimer('set', 600, NOW);
  expect(remainingMs(timer, NOW + 590_000)).toBe(10_000);
  expect(remainingMs(timer, NOW + 900_000)).toBe(0);
  const paused = pauseTimer(timer, NOW + 100_000);
  expect(remainingMs(paused, NOW + 900_000)).toBe(500_000);
  expect(remainingMs(resumeTimer(paused, NOW + 900_000), NOW + 1_000_000)).toBe(400_000);
});
