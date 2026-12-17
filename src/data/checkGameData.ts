/**
 * Finds mistakes in game-data.json that the shape check alone cannot see, such
 * as a skill that requires one that does not exist. The build stops if this
 * returns any problem, so broken data can never reach the phone.
 */
import { isAvailable } from '../engine/availability.ts';
import { gameDataSchema, type GameData } from './gameDataSchema.ts';

/** Returns a plain-English list of problems. An empty list means the data is good. */
export function checkGameData(raw: unknown): string[] {
  const parsed = gameDataSchema.safeParse(raw);
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  }
  const data = parsed.data;
  return [
    ...findRepeatedIds(data),
    ...checkSkills(data),
    ...checkExercises(data),
    ...checkRoutines(data),
    ...checkSafeFallback(data),
    ...checkRules(data),
  ];
}

/** Every ID must be unique across the whole file, so saved progress is never ambiguous. */
function findRepeatedIds(data: GameData): string[] {
  const lists = [
    data.branches, data.injuries, data.limits, data.gear, data.nodes, data.camp, data.loot,
    data.routines.warmup, data.routines.cooldown,
  ];
  const ids = [...lists.flat(), ...data.nodes.flatMap((skill) => skill.options)].map((entry) => entry.id);
  const repeated = new Set(ids.filter((id, index) => ids.indexOf(id) !== index));
  return [...repeated].map((id) => `ID "${id}" is used more than once`);
}

/** Skills must sit in a real branch and follow the skill one level below. */
function checkSkills(data: GameData): string[] {
  const problems: string[] = [];
  for (const skill of data.nodes) {
    if (!data.branches.some((branch) => branch.id === skill.branch)) {
      problems.push(`${skill.id}: unknown branch "${skill.branch}"`);
    }
    if ((skill.level === 1) !== (skill.requires.length === 0)) {
      problems.push(`${skill.id}: only level 1 skills may have no required skill`);
    }
    for (const requiredId of skill.requires) {
      const required = data.nodes.find((candidate) => candidate.id === requiredId);
      if (!required) problems.push(`${skill.id}: requires missing skill "${requiredId}"`);
      else if (required.branch !== skill.branch || required.level !== skill.level - 1) {
        problems.push(`${skill.id}: "${requiredId}" must be one level lower in the same branch`);
      }
    }
  }
  return problems;
}

/** Targets must reach the goal in whole steps, and tags must be in the master lists. */
function checkExercises(data: GameData): string[] {
  const injuries = data.injuries.map((entry) => entry.id);
  const gear = data.gear.map((entry) => entry.id);
  const problems: string[] = [];
  for (const exercise of data.nodes.flatMap((skill) => skill.options)) {
    const distance = exercise.clear - exercise.start;
    if (distance <= 0 || distance % exercise.step !== 0) {
      problems.push(`${exercise.id}: steps of ${exercise.step} do not go from ${exercise.start} to ${exercise.clear}`);
    }
    for (const tag of exercise.stresses) {
      if (!injuries.includes(tag)) problems.push(`${exercise.id}: unknown injury tag "${tag}"`);
    }
    for (const tag of exercise.gear) {
      if (!gear.includes(tag)) problems.push(`${exercise.id}: unknown gear tag "${tag}"`);
    }
  }
  return problems;
}

/** Warm-up and cooldown moves must use real tags, fill their minutes, and never run out completely. */
function checkRoutines(data: GameData): string[] {
  const injuries = data.injuries.map((entry) => entry.id);
  const everything = { injuries, limits: data.limits.map((entry) => entry.id), gear: [], switchedOff: [] };
  const { warmupMinutes, cooldownMinutes } = data.rules.schedule;
  const routines = [
    { name: 'Warm-up', moves: data.routines.warmup, minutes: warmupMinutes },
    { name: 'Cooldown', moves: data.routines.cooldown, minutes: cooldownMinutes },
  ];
  return routines.flatMap(({ name, moves, minutes }) => {
    const problems: string[] = [];
    for (const move of moves) {
      for (const tag of move.stresses) {
        if (!injuries.includes(tag)) problems.push(`${move.id}: unknown injury tag "${tag}"`);
      }
    }
    if (moves.reduce((total, move) => total + move.seconds, 0) < minutes * 60) {
      problems.push(`${name} moves do not fill ${minutes} minutes`);
    }
    if (!moves.some((move) => isAvailable(move, everything))) {
      problems.push(`${name} has no move left when every injury and limit is switched on`);
    }
    return problems;
  });
}

/** Whatever is switched on, the player must always have one level 1 Mobility exercise. */
function checkSafeFallback(data: GameData): string[] {
  const injuries = data.injuries.map((entry) => entry.id);
  const fallback = data.nodes
    .filter((skill) => skill.branch === 'mobility' && skill.level === 1)
    .flatMap((skill) => skill.options);
  // With every switch on and no gear, anything still available is available in all lighter cases too.
  const everything = { injuries, limits: data.limits.map((entry) => entry.id), gear: [], switchedOff: [] };
  return fallback.some((exercise) => isAvailable(exercise, everything))
    ? []
    : ['No level 1 Mobility exercise is available when every injury and limit is switched on'];
}

/** Schedules must match their day count, every face of the loot die needs one result, and streak titles must differ. */
function checkRules(data: GameData): string[] {
  const { schedule, chapter, loot, streak } = data.rules;
  const problems: string[] = [];
  for (let days = schedule.minDays; days <= schedule.maxDays; days += 1) {
    if (schedule.pattern[days]?.length !== days) problems.push(`The ${days}-day schedule must list ${days} day types`);
  }
  if (schedule.defaultDays < schedule.minDays || schedule.defaultDays > schedule.maxDays) {
    problems.push('The default number of days is outside the allowed range');
  }
  if (schedule.defaultMinutes < schedule.minMinutes || schedule.defaultMinutes > schedule.maxMinutes) {
    problems.push('The default number of minutes is outside the allowed range');
  }
  const exerciseIds = data.nodes.flatMap((skill) => skill.options.map((exercise) => exercise.id));
  for (const id of schedule.recoveryExercises) {
    if (!exerciseIds.includes(id)) problems.push(`The recovery list has an unknown exercise "${id}"`);
  }
  if (chapter.successfulWeeksNeeded > chapter.weeks) problems.push('A chapter needs more weeks than it has');
  // A title marks its milestone as paid, so two milestones can never share one.
  const titles = streak.milestones.map((milestone) => milestone.title);
  if (new Set(titles).size < titles.length) problems.push('Two streak milestones have the same title');
  for (let face = 1; face <= loot.die; face += 1) {
    const matches = loot.bands.filter((band) => face >= band.min && face <= band.max).length;
    if (matches !== 1) problems.push(`A loot roll of ${face} has ${matches} results instead of 1`);
  }
  return problems;
}
