/** Looks things up in the game data by ID, and finds the current skill in each branch. */
import type { Exercise, GameData, Move, Skill } from '../data/gameDataSchema.ts';

export type Branch = GameData['branches'][number];
export type TrainingType = Branch['kind'];

/** An exercise together with the skill and branch it belongs to. */
export interface ExerciseEntry {
  exercise: Exercise;
  skill: Skill;
  branch: Branch;
}

/** Finds an exercise, or returns undefined when the ID is not in the game data. */
export function lookUpExercise(data: GameData, id: string): ExerciseEntry | undefined {
  for (const skill of data.nodes) {
    const exercise = skill.options.find((option) => option.id === id);
    const branch = data.branches.find((entry) => entry.id === skill.branch);
    if (exercise && branch) return { exercise, skill, branch };
  }
  return undefined;
}

/** Finds an exercise that must exist. Saved sessions are checked on loading, so a miss is a bug. */
export function getExercise(data: GameData, id: string): ExerciseEntry {
  const entry = lookUpExercise(data, id);
  if (!entry) throw new Error(`Unknown exercise "${id}"`);
  return entry;
}

/** Finds a warm-up or cooldown move, or returns undefined. */
export function lookUpMove(data: GameData, id: string): Move | undefined {
  return [...data.routines.warmup, ...data.routines.cooldown].find((move) => move.id === id);
}

/** Every branch of one kind, in the order the game data lists them. */
export function branchesOfKind(data: GameData, kind: TrainingType): Branch[] {
  return data.branches.filter((branch) => branch.kind === kind);
}

/**
 * The skill the player is working on in a branch. Until Milestone 2 adds mastery
 * and forks, that is always the first one.
 */
export function currentSkill(data: GameData, branchId: string): Skill {
  const skill = data.nodes.find((entry) => entry.branch === branchId && entry.requires.length === 0);
  if (!skill) throw new Error(`Branch "${branchId}" has no first skill`);
  return skill;
}
