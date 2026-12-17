/**
 * Where each star sits. The six branches spread out from the campfire like spokes,
 * with level 1 nearest the fire and the two paths splitting at the outer edge.
 * Positions come from the game data, so later expansions appear on their own.
 */
import type { GameData, Skill } from '../../data/gameDataSchema.ts';
import { branchSkills } from '../../engine/skills.ts';

export const MAP_WIDTH = 390;
export const MAP_HEIGHT = 600;

export interface Point {
  x: number;
  y: number;
}

export interface BranchLayout {
  id: string;
  name: string;
  label: Point;
  stars: { skill: Skill; at: Point }[];
}

export const FIRE: Point = { x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2 };

const REACH: Point = { x: 164, y: 325 };
/** Distance of level 1 from the fire, as a share of a branch's length. */
const INNER = 0.3;

/**
 * Branches pointing straight up or down are shortened to fit the screen, and
 * their paths fork wider. These values keep every star at least 44 points from
 * the next, even on a small iPhone; a screen test checks it.
 */
const UPRIGHT = { length: 0.8, fork: 16 };
const SIDEWAYS = { length: 1, fork: 12 };
/** Space between a branch's furthest star and its name. */
const LABEL_GAP = 28;

/** A point at an angle and distance from the fire. The map is taller than it is wide, to suit a phone. */
function place(degrees: number, share: number): Point {
  const angle = (degrees * Math.PI) / 180;
  return { x: FIRE.x + Math.cos(angle) * REACH.x * share, y: FIRE.y + Math.sin(angle) * REACH.y * share };
}

/** Lays out every branch, starting at the top and going clockwise. */
export function layoutStars(data: GameData): BranchLayout[] {
  return data.branches.map((branch, index) => {
    const direction = -90 + (index * 360) / data.branches.length;
    const shape = direction % 180 === -90 || direction % 180 === 90 ? UPRIGHT : SIDEWAYS;
    const skills = branchSkills(data, branch.id);
    const topLevel = Math.max(...skills.map((skill) => skill.level));
    const stars = skills.map((skill) => {
      const paths = skills.filter((other) => other.level === skill.level);
      const spread = (paths.indexOf(skill) - (paths.length - 1) / 2) * 2 * shape.fork;
      const share = topLevel > 1 ? INNER + ((1 - INNER) * (skill.level - 1)) / (topLevel - 1) : INNER;
      return { skill, at: place(direction + spread, share * shape.length) };
    });
    // The name goes above the highest star in the upper half, or below the lowest in the lower half.
    const side = Math.sign(Math.sin((direction * Math.PI) / 180));
    const furthest = stars.reduce((far, star) => (star.at.y * side > far.at.y * side ? star : far));
    const label = { x: shape === UPRIGHT ? FIRE.x : furthest.at.x, y: furthest.at.y + side * LABEL_GAP };
    return { id: branch.id, name: branch.name, stars, label };
  });
}
