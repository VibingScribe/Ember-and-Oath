/** Details of one skill: what it needs, its exercises with the distance to each goal, and what opens it. */
import { Sheet } from '../../components/controls.tsx';
import { describeAmount } from '../../components/format.ts';
import { gameData } from '../../data/gameData.ts';
import type { Exercise, Skill } from '../../data/gameDataSchema.ts';
import { changeSave } from '../../data/store.ts';
import { findBlockers, isAvailable } from '../../engine/availability.ts';
import { areaNames, limitNames } from '../../engine/messages.ts';
import { exerciseProgress } from '../../engine/progression.ts';
import { pickSkill } from '../../engine/saveChanges.ts';
import type { Trainee } from '../../engine/skills.ts';
import { LOOK_NAMES, lookOf, type StarLook } from './StarMap.tsx';

const { clearsToMaster } = gameData.rules.progression;

/** The goal of an exercise in words, such as "2 sets of 14 reps". */
function goalText(exercise: Exercise): string {
  const goal = describeAmount(exercise, exercise.clear);
  return exercise.sets > 1 ? `${exercise.sets} sets of ${goal}` : goal;
}

/** Says what the state means for the player, and what to do about it. */
function StateText({ skill, look, trainee }: { skill: Skill; look: StarLook; trainee: Trainee }) {
  const blockers = findBlockers(skill.options, trainee.profile);
  if (look === 'locked') {
    const needed = gameData.nodes.filter((entry) => skill.requires.includes(entry.id));
    return needed.map((entry) => (
      <div key={entry.id} className="note">
        <p>
          <strong>Opens when you master {entry.title}.</strong>
        </p>
        <p>
          To master it, reach the goal of one of these with good form on {clearsToMaster} different days:{' '}
          {entry.options.map((option) => `${option.name} (${goalText(option)})`).join(', or ')}.
        </p>
      </div>
    ));
  }
  if (look === 'sealed') {
    const reason = blockers.injuries.length
      ? `your ${areaNames(gameData, blockers.injuries)} ${blockers.injuries.length > 1 ? 'are' : 'is'} resting`
      : blockers.limits.length
        ? `${limitNames(gameData, blockers.limits)} is on`
        : 'its exercises are switched off';
    return <p className="note">Sealed for now because {reason}. It opens again when you change that in Settings. Nothing is lost.</p>;
  }
  if (look === 'needs_gear') {
    const names = gameData.gear.filter((entry) => blockers.gear.includes(entry.id)).map((entry) => entry.label.toLowerCase());
    return <p className="note">Needs gear: {names.join(', or ')}. If you have it, turn it on under Gear in Settings.</p>;
  }
  if (look === 'mastered') return <p className="note">★ Mastered on {trainee.progress.mastered[skill.id]}. It is yours for good.</p>;
  return (
    <p>
      Reach the goal of any one exercise with good form on {clearsToMaster} different days to master this skill.
    </p>
  );
}

/** One exercise with its target now, its goal, and the days the goal was reached. */
export function GoalProgress({ exercise, trainee }: { exercise: Exercise; trainee: Trainee }) {
  const { target, goalDays } = exerciseProgress(trainee.progress, exercise);
  const steps = (exercise.clear - exercise.start) / exercise.step;
  const taken = (target - exercise.start) / exercise.step;
  return (
    <>
      <span className="goal-bar" aria-hidden="true">
        {Array.from({ length: steps }, (_, index) => (
          <i key={index} className={index < taken ? 'lit' : undefined} />
        ))}
      </span>
      <small>
        Target {describeAmount(exercise, target)}, goal {describeAmount(exercise, exercise.clear)}
        {goalDays.length > 0 && `. Goal reached on ${Math.min(goalDays.length, clearsToMaster)} of ${clearsToMaster} days`}
      </small>
    </>
  );
}

export function SkillSheet({ skill, trainee, onClose }: { skill: Skill; trainee: Trainee; onClose: () => void }) {
  const look = lookOf(trainee, skill);
  const branch = gameData.branches.find((entry) => entry.id === skill.branch)!;
  return (
    <Sheet title={skill.title} onClose={onClose}>
      <p className="hint">
        {branch.name} · {branch.title} · Level {skill.level}
        {skill.path && ` · ${skill.path} path`} · {LOOK_NAMES[look]}
      </p>
      <StateText skill={skill} look={look} trainee={trainee} />
      <ul className="skill-exercises">
        {skill.options.map((exercise) => (
          <li key={exercise.id}>
            <strong>{exercise.name}</strong>
            {look === 'locked' ? (
              <small>Goal: {goalText(exercise)}</small>
            ) : (
              <GoalProgress exercise={exercise} trainee={trainee} />
            )}
            {look !== 'locked' && look !== 'sealed' && !isAvailable(exercise, trainee.profile) && (
              <small>{findBlockers([exercise], trainee.profile).gear.length ? 'Needs gear' : 'Resting now'}</small>
            )}
          </li>
        ))}
      </ul>
      <div className="button-stack">
        {look === 'open' && (
          <button
            type="button"
            className="primary"
            onClick={() => {
              changeSave((save) => pickSkill(save, skill.branch, skill.id));
              onClose();
            }}
          >
            Train this next
          </button>
        )}
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </Sheet>
  );
}
