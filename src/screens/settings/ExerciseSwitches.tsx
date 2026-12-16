/** An on and off switch for every exercise, warm-up move and cooldown move, grouped so the list stays short. */
import { Switch } from '../../components/controls.tsx';
import { gameData } from '../../data/gameData.ts';
import { areaNames } from '../../engine/messages.ts';
import { findBlockers, type Demands } from '../../engine/availability.ts';
import type { FieldProps } from './profileFields.tsx';

type Item = Demands & { name: string };

const GROUPS: { name: string; items: Item[] }[] = [
  ...gameData.branches.map((branch) => ({
    name: branch.name,
    items: gameData.nodes.filter((skill) => skill.branch === branch.id).flatMap((skill) => skill.options),
  })),
  { name: 'Warm-up', items: gameData.routines.warmup },
  { name: 'Cooldown', items: gameData.routines.cooldown },
];

/** Says why an exercise stays hidden even when its own switch is on. */
function hiddenNote(item: Item, profile: FieldProps['profile']): string | undefined {
  const { injuries, limits, gear } = findBlockers([item], profile);
  if (injuries.length) return `Resting for your ${areaNames(gameData, injuries)}`;
  if (limits.length) return 'Hidden by your limits';
  if (gear.length) return 'Needs gear';
  return undefined;
}

/** The grouped list. Each group shows how many of its exercises are switched off. */
export function ExerciseSwitches({ profile, onChange }: FieldProps) {
  const off = profile.switchedOff;
  return GROUPS.map((group) => {
    const count = group.items.filter((item) => off.includes(item.id)).length;
    return (
      <details key={group.name}>
        <summary>
          {group.name}
          {count > 0 && <small>{count} switched off</small>}
        </summary>
        {group.items.map((item) => (
          <Switch
            key={item.id}
            label={item.name}
            note={hiddenNote(item, profile)}
            checked={!off.includes(item.id)}
            onChange={(on) => onChange({ switchedOff: on ? off.filter((id) => id !== item.id) : [...off, item.id] })}
          />
        ))}
      </details>
    );
  });
}
