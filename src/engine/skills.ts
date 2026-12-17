/**
 * The skill tree: which skills are open, and which one the player is working on
 * in each branch. Only mastery opens a skill. XP and Embers never do.
 */
import type { Exercise, GameData, Skill } from '../data/gameDataSchema.ts';
import type { Profile, Progress } from '../data/saveSchema.ts';
import { findBlockers, isAvailable, type PlayerSituation } from './availability.ts';

/** What every training decision depends on: the content, the player's switches, and what they have achieved. */
export interface Trainee {
  data: GameData;
  profile: Profile;
  progress: Progress;
}

/**
 * - mastered: done for good, even if its exercises are resting now
 * - open: can be trained
 * - sealed: would be open, but injuries, limits or switches leave nothing to do
 * - needs_gear: would be open with equipment the player does not have
 * - locked: a skill before it is not mastered yet
 */
export type SkillState = 'mastered' | 'open' | 'sealed' | 'needs_gear' | 'locked';

/** True when every skill before this one is mastered. */
export function isUnlocked(progress: Progress, skill: Skill): boolean {
  return skill.requires.every((id) => progress.mastered[id] !== undefined);
}

/** True when at least one exercise in the skill is safe and possible now. */
export function hasAvailable(skill: Skill, player: PlayerSituation): boolean {
  return skill.options.some((option) => isAvailable(option, player));
}

/** Works out how a skill should appear on the star map. */
export function skillState({ profile, progress }: Trainee, skill: Skill): SkillState {
  if (progress.mastered[skill.id] !== undefined) return 'mastered';
  if (!isUnlocked(progress, skill)) return 'locked';
  if (hasAvailable(skill, profile)) return 'open';
  // With every piece of gear in hand, anything still unavailable is resting for another reason.
  const equipped = { ...profile, gear: findBlockers(skill.options, { ...profile, gear: [] }).gear };
  return hasAvailable(skill, equipped) ? 'needs_gear' : 'sealed';
}

/** A branch's skills from level 1 up. Two paths at the same level keep their listed order. */
export function branchSkills(data: GameData, branchId: string): Skill[] {
  return data.nodes.filter((skill) => skill.branch === branchId).sort((a, b) => a.level - b.level);
}

/**
 * The skill the player trains next in a branch: their own pick, or else the
 * lowest open one. When nothing is left to master, the highest mastered skill
 * with something safe keeps the muscles working. Undefined when all is resting.
 */
export function activeSkill(trainee: Trainee, branchId: string): Skill | undefined {
  const skills = branchSkills(trainee.data, branchId);
  const open = skills.filter((skill) => skillState(trainee, skill) === 'open');
  const picked = open.find((skill) => skill.id === trainee.progress.picked[branchId]);
  const maintenance = skills.filter(
    (skill) => trainee.progress.mastered[skill.id] !== undefined && hasAvailable(skill, trainee.profile),
  );
  return picked ?? open[0] ?? maintenance.at(-1);
}

/**
 * The exercises on offer in a branch. When the whole branch is resting, this is
 * everything unlocked, so a message can explain what is in the way.
 */
export function branchOptions(trainee: Trainee, branchId: string): Exercise[] {
  const active = activeSkill(trainee, branchId);
  if (active) return active.options;
  return branchSkills(trainee.data, branchId)
    .filter((skill) => isUnlocked(trainee.progress, skill))
    .flatMap((skill) => skill.options);
}
