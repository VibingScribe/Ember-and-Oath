/** Skills: the star map, and the exercise the player is working on in each branch. */
import { useState } from 'react';
import { ScreenTitle } from '../../components/controls.tsx';
import { gameData } from '../../data/gameData.ts';
import type { Skill } from '../../data/gameDataSchema.ts';
import type { SaveData } from '../../data/saveSchema.ts';
import { pickExercise } from '../../engine/availability.ts';
import type { Day } from '../../engine/days.ts';
import { traineeOn } from '../../engine/saveChanges.ts';
import { activeSkill, type Trainee } from '../../engine/skills.ts';
import { GoalProgress, SkillSheet } from './SkillSheet.tsx';
import { StarLegend, StarMap } from './StarMap.tsx';
import './skills.css';

export function SkillsScreen({ save, today }: { save: SaveData; today: Day }) {
  const [opened, setOpened] = useState<Skill | null>(null);
  const trainee = traineeOn(gameData, save, today);
  const masteredCount = Object.keys(save.progress.mastered).length;
  return (
    <main className="page skills">
      <ScreenTitle>Star map</ScreenTitle>
      <p className="hint">
        {masteredCount} of {gameData.nodes.length} skills mastered. Tap a star to see its exercises and what opens it.
      </p>
      <StarMap trainee={trainee} onOpen={setOpened} />
      <StarLegend />
      <h2>Training now</h2>
      <ul className="training-now">
        {gameData.branches.map((branch) => (
          <BranchLine key={branch.id} branchId={branch.id} name={branch.name} trainee={trainee} onOpen={setOpened} />
        ))}
      </ul>
      {opened && <SkillSheet skill={opened} trainee={trainee} onClose={() => setOpened(null)} />}
    </main>
  );
}

/** The exercise that comes up next in one branch, with its progress. */
function BranchLine(props: { branchId: string; name: string; trainee: Trainee; onOpen: (skill: Skill) => void }) {
  const { trainee, name } = props;
  const skill = activeSkill(trainee, props.branchId);
  const exercise = skill && pickExercise(skill.options, trainee.profile, []);
  if (!skill || !exercise) {
    return (
      <li>
        <strong>{name}</strong>
        <small>Resting now. Tap its stars to see why.</small>
      </li>
    );
  }
  return (
    <li>
      <button type="button" onClick={() => props.onOpen(skill)}>
        <strong>{exercise.name}</strong>
        <small>
          {name} · {skill.title}
          {trainee.progress.mastered[skill.id] !== undefined && ' · ★ Mastered, keeping it strong'}
        </small>
        <GoalProgress exercise={exercise} trainee={trainee} />
      </button>
    </li>
  );
}
