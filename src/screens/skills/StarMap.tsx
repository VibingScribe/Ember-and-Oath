/**
 * The star map: every skill in the game, always visible. Each state has its own
 * shape as well as its own brightness, so nothing depends on color alone.
 */
import { gameData } from '../../data/gameData.ts';
import type { Skill } from '../../data/gameDataSchema.ts';
import { activeSkill, skillState, type SkillState, type Trainee } from '../../engine/skills.ts';
import { FIRE, layoutStars, MAP_HEIGHT, MAP_WIDTH } from './starLayout.ts';

/** How a star looks. "current" is an open or mastered skill the player is training now. */
export type StarLook = SkillState | 'current';

export const LOOK_NAMES: Record<StarLook, string> = {
  mastered: 'Mastered',
  current: 'Training now',
  open: 'Open',
  needs_gear: 'Needs gear',
  sealed: 'Sealed',
  locked: 'Locked',
};

/** The look of one skill for this player. A mastered skill keeps its full star even while it is repeated. */
export function lookOf(trainee: Trainee, skill: Skill): StarLook {
  const state = skillState(trainee, skill);
  return state === 'open' && activeSkill(trainee, skill.branch)?.id === skill.id ? 'current' : state;
}

const LAYOUT = layoutStars(gameData);
/** Faint background stars. They are only scenery, and far smaller than a skill. */
const DISTANT_STARS = [
  [24, 60, 1], [118, 96, 0.8], [262, 70, 1.1], [366, 44, 0.8], [140, 170, 0.8], [246, 196, 0.9], [20, 262, 1.1],
  [352, 292, 1], [66, 330, 0.8], [318, 358, 0.8], [132, 432, 1], [258, 448, 0.8], [30, 508, 0.8], [364, 540, 1.1],
  [112, 566, 0.9], [284, 572, 0.8],
] as const;
const FOUR_POINTS = 'M0-13Q1.8-1.8 13 0Q1.8 1.8 0 13Q-1.8 1.8-13 0Q-1.8-1.8 0-13Z';

/** The shape for one look, drawn around 0,0. */
export function StarShape({ look }: { look: StarLook }) {
  return (
    <g className={`star star-${look}`}>
      {look === 'mastered' && <path className="star-fill" d={FOUR_POINTS} transform="scale(1.15)" />}
      {look === 'current' && (
        <>
          <circle className="star-ring" r="15" />
          <path className="star-fill" d={FOUR_POINTS} transform="scale(0.75)" />
        </>
      )}
      {look === 'open' && <path className="star-line" d={FOUR_POINTS} />}
      {look === 'needs_gear' && (
        <>
          <circle className="star-line" r="10" />
          <path className="star-line" d="M-4.5 0h9M0-4.5v9" />
        </>
      )}
      {look === 'sealed' && (
        <>
          <circle className="star-line" r="10" />
          <path className="star-line" d="M-3-4v8M3-4v8" />
        </>
      )}
      {look === 'locked' && <circle className="star-dot" r="5" />}
    </g>
  );
}

/** The whole map. Each star is a button that opens its details. */
export function StarMap({ trainee, onOpen }: { trainee: Trainee; onOpen: (skill: Skill) => void }) {
  const isMastered = (skill: Skill) => trainee.progress.mastered[skill.id] !== undefined;
  return (
    <div className="star-map">
      <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} aria-hidden="true">
        <defs>
          <radialGradient id="map-fire">
            <stop offset="0" stopColor="#ff9a52" stopOpacity="0.5" />
            <stop offset="1" stopColor="#ff9a52" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={FIRE.x} cy={FIRE.y} r="90" fill="url(#map-fire)" />
        {DISTANT_STARS.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} className="distant-star" cx={x} cy={y} r={r} />
        ))}
        {LAYOUT.flatMap(({ stars }) =>
          stars.map(({ skill, at }) => {
            const before = skill.requires.map((id) => stars.find((star) => star.skill.id === id)!);
            const sources = before.length ? before.map((star) => star.at) : [FIRE];
            const lit = before.every((star) => isMastered(star.skill));
            return sources.map((from) => (
              <line
                key={`${skill.id}-${from.x}`}
                className={lit ? 'map-path lit' : 'map-path'}
                x1={from.x} y1={from.y} x2={at.x} y2={at.y}
              />
            ));
          }),
        )}
        <path
          className="map-flame"
          transform={`translate(${FIRE.x} ${FIRE.y})`}
          d="M0-17C8-8 11-2 10 5A10 10 0 0 1-10 5C-10-1-5-3-4-9C-1-7 1-5 1-2C3-6 2-12 0-17Z"
        />
        {LAYOUT.map(({ id, name, label }) => (
          <text key={id} x={label.x} y={label.y}>
            {name}
          </text>
        ))}
      </svg>
      {LAYOUT.map(({ id, name, stars }) => (
        <div key={id} role="group" aria-label={name}>
          {stars.map(({ skill, at }) => {
            const look = lookOf(trainee, skill);
            return (
              <button
                key={skill.id}
                type="button"
                aria-label={`${name} level ${skill.level}: ${skill.title}. ${LOOK_NAMES[look]}`}
                style={{ left: `${(at.x / MAP_WIDTH) * 100}%`, top: `${(at.y / MAP_HEIGHT) * 100}%` }}
                onClick={() => onOpen(skill)}
              >
                <svg viewBox="-20 -20 40 40" aria-hidden="true">
                  <StarShape look={look} />
                </svg>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Explains every shape on the map. */
export function StarLegend() {
  return (
    <ul className="star-legend">
      {(Object.keys(LOOK_NAMES) as StarLook[]).map((look) => (
        <li key={look}>
          <svg viewBox="-20 -20 40 40" aria-hidden="true">
            <StarShape look={look} />
          </svg>
          {LOOK_NAMES[look]}
        </li>
      ))}
    </ul>
  );
}
