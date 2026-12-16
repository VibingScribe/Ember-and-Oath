/** Handoff section 10, part B (planner), and the rules around it: safety, soreness, resting groups and short quests. */
import { describe, expect, test } from 'vitest';
import { gameData } from '../../src/data/gameData.ts';
import { isAvailable, stressesAny } from '../../src/engine/availability.ts';
import { getExercise, lookUpMove } from '../../src/engine/library.ts';
import {
  planMinutes, planRecovery, planShortQuests, planTraining, strengthTimesPerWeek,
} from '../../src/engine/planner.ts';
import {
  branchIds, context, everyCombination, exerciseIds, injuryIds, limitIds, logged, player, MONDAY, THURSDAY, TUESDAY,
  WEDNESDAY,
} from './helpers.ts';

/** The exercises in a training plan. */
const plan = (changes: Parameters<typeof context>[0] = {}) => planTraining(context(changes)).plan;

describe('Part B: planner', () => {
  test('B1: 25 minutes on a strength day gives Push, Pull, Legs and Core', () => {
    expect(branchIds(plan())).toEqual(['push', 'pull', 'legs', 'core']);
  });

  test('B2: 15 minutes gives 2 strength exercises, and the next strength day gives the other two', () => {
    const profile = player({ minutes: 15 });
    const first = plan({ profile });
    expect(branchIds(first)).toEqual(['push', 'pull']);
    const events = [logged(MONDAY, 'strength', exerciseIds(first)), logged(TUESDAY, 'endurance')];
    expect(branchIds(plan({ profile, events, today: WEDNESDAY }))).toEqual(['legs', 'core']);
  });

  test('B3: with Shoulder on, nothing that works the shoulder appears, and Push and Pull rest', () => {
    const profile = player({ injuries: ['shoulder'] });
    const { plan: strength, messages } = planTraining(context({ profile }));
    expect(branchIds(strength)).toEqual(['legs', 'core', 'mobility']);
    for (const id of exerciseIds(strength)) {
      expect(getExercise(gameData, id).exercise.stresses, id).not.toContain('shoulder');
    }
    expect(messages).toEqual(['Today is a day of rest for your shoulder. Let it recover. Push and Pull will rest too.']);
  });

  test('B4: strength yesterday and strength due today gives endurance', () => {
    const profile = player({ days: 2 }); // the two-day week is strength, strength
    const events = [logged(MONDAY, 'strength', ['wall-pushup'])];
    const today = planTraining(context({ profile, events, today: TUESDAY }));
    expect(today.plan?.type).toBe('endurance');
    expect(today.messages[0]).toContain('still recovering from strength');
    expect(plan({ profile, events, today: WEDNESDAY })?.type).toBe('strength');
  });
});

describe('Every quest is safe', () => {
  test('all 1,024 combinations of injuries and limits, with and without soreness', () => {
    for (const injuries of everyCombination(injuryIds)) {
      for (const limits of everyCombination(limitIds)) {
        for (const sore of [[], injuryIds]) {
          const profile = player({ injuries, limits, minutes: 60 });
          const ctx = context({ profile, sore });
          const recovery = planRecovery(ctx);
          const plans = [planTraining(ctx).plan, ...planShortQuests(ctx), ...recovery].filter((entry) => entry !== null);
          expect(recovery.length, 'there is always something to do').toBeGreaterThan(0);
          for (const entry of plans) {
            expect(entry.steps.length).toBeGreaterThan(0);
            expect(new Set(exerciseIds(entry)).size, 'no exercise twice').toBe(entry.steps.length);
            const items = [
              ...exerciseIds(entry).map((id) => getExercise(gameData, id).exercise),
              ...[...entry.warmup, ...entry.cooldown].map((id) => lookUpMove(gameData, id)!),
            ];
            for (const item of items) expect(isAvailable(item, profile), item.id).toBe(true);
          }
        }
      }
    }
  });

  test('everything switched off gives an explanation instead of an error', () => {
    const switchedOff = gameData.nodes.flatMap((skill) => skill.options.map((option) => option.id));
    const ctx = context({ profile: player({ switchedOff }) });
    expect(planTraining(ctx)).toMatchObject({ plan: null, messages: [expect.stringContaining('switched off')] });
    expect(planShortQuests(ctx)).toEqual([]);
    expect(planRecovery(ctx)).toEqual([]);
  });

  test('switching on Knee changes Sit-to-stand to Glute bridge', () => {
    expect(exerciseIds(plan())).toContain('sit-to-stand');
    const withKnee = exerciseIds(plan({ profile: player({ injuries: ['knee'] }) }));
    expect(withKnee).toContain('glute-bridge');
    expect(withKnee).not.toContain('sit-to-stand');
  });
});

describe('Soreness', () => {
  test('offers an exercise that avoids the sore area first', () => {
    expect(exerciseIds(plan({ sore: ['knee'] }))).toContain('glute-bridge');
    const recovery = planRecovery(context({ sore: ['ankle'] }));
    expect(stressesAny(getExercise(gameData, recovery[0]!.steps[0]!.exerciseId).exercise, ['ankle'])).toBe(false);
  });

  test('keeps the exercise when every choice works the sore area', () => {
    const sore = planTraining(context({ sore: ['shoulder'] }));
    expect(branchIds(sore.plan)).toEqual(['push', 'pull', 'legs', 'core']);
    expect(sore.messages).toEqual([]);
  });
});

describe('Time and the week', () => {
  test('spare time goes to Endurance when its target fits, then to Mobility', () => {
    expect(branchIds(plan({ profile: player({ minutes: 30 }) })).slice(4)).toEqual(['mobility']);
    expect(branchIds(plan({ profile: player({ minutes: 35 }) })).slice(4)).toEqual(['endurance']);
    expect(branchIds(plan({ profile: player({ minutes: 60 }) })).slice(4)).toEqual(['endurance', 'mobility']);
  });

  test('no plan is longer than the minutes the player chose', () => {
    for (let minutes = 10; minutes <= 60; minutes += 1) {
      const profile = player({ minutes });
      const strength = plan({ profile })!;
      const endurance = plan({ profile, events: [logged(MONDAY, 'strength')], today: TUESDAY })!;
      expect(endurance.type).toBe('endurance');
      expect(planMinutes(gameData, strength), `${minutes} strength`).toBeLessThanOrEqual(minutes);
      expect(planMinutes(gameData, endurance), `${minutes} endurance`).toBeLessThanOrEqual(minutes);
    }
  });

  test('a missed day is simply next in line', () => {
    const events = [logged(MONDAY, 'strength')];
    for (const today of [TUESDAY, WEDNESDAY, THURSDAY]) expect(plan({ events, today })?.type).toBe('endurance');
  });

  test('says when muscle groups get less than twice a week', () => {
    expect(strengthTimesPerWeek(gameData, 3, 25)).toBe(2);
    expect(strengthTimesPerWeek(gameData, 3, 15)).toBeLessThan(2);
    expect(strengthTimesPerWeek(gameData, 1, 60)).toBeLessThan(2);
  });
});

describe('When training is not possible', () => {
  test('when Endurance is due but sealed, strength takes its place and one message says why', () => {
    const profile = player({ injuries: ['wrist', 'hip'] });
    const events = [logged(MONDAY, 'strength')];
    const today = planTraining(context({ profile, events, today: WEDNESDAY }));
    expect(branchIds(today.plan)).toEqual(['pull', 'mobility']);
    expect(today.messages).toEqual([
      'Today is a day of rest for your wrist or hand and hip. Let them recover. Push, Legs, Core and Endurance will rest too.',
    ]);
  });

  test('when all strength is sealed, endurance takes its place', () => {
    const profile = player({ switchedOff: gameData.nodes.slice(0, 20).flatMap((s) => s.options.map((o) => o.id)) });
    const today = planTraining(context({ profile }));
    expect(today.plan?.type).toBe('endurance');
    expect(today.messages[0]).toContain('switched off in Settings');
  });

  test('no safe training gives a day of rest that names the injury', () => {
    const everything = planTraining(context({ profile: player({ injuries: ['hip', 'shoulder', 'lower_back'] }) }));
    expect(everything.plan).toBeNull();
    expect(everything.messages).toEqual(['Today is a day of rest while your shoulder, lower back and hip recover.']);
  });
});

describe('Short quests', () => {
  const firstBranch = (changes: Parameters<typeof context>[0]) => branchIds(planShortQuests(context(changes))[0])[0];

  test('offer one exercise of each kind, with the kind due today first', () => {
    const quests = planShortQuests(context());
    expect(quests.map((quest) => quest.type)).toEqual(['strength', 'endurance', 'mobility']);
    for (const quest of quests) expect(planMinutes(gameData, quest)).toBeLessThanOrEqual(5);
    expect(firstBranch({ events: [logged(MONDAY, 'strength')], today: WEDNESDAY })).toBe('endurance');
  });

  test('strength is left out the day after strength', () => {
    const quests = planShortQuests(context({ events: [logged(MONDAY, 'strength', [], 'short')], today: TUESDAY }));
    expect(quests.map((quest) => quest.type)).toEqual(['endurance', 'mobility']);
  });

  test('the least recently trained muscle group comes first', () => {
    const events = [logged(MONDAY, 'strength', ['wall-pushup'], 'short')];
    expect(branchIds(planShortQuests(context({ events, today: WEDNESDAY })).find((q) => q.type === 'strength'))).toEqual(['pull']);
  });
});
