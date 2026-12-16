/** Lets the player mark body areas as fine, sore or in pain, or simply pick the ones that hurt. */
import { gameData } from '../data/gameData.ts';
import { areaNames } from '../engine/messages.ts';
import { Choices, Switch } from './controls.tsx';

export type AreaState = 'fine' | 'sore' | 'pain';

/** Areas in a given state, as IDs. */
export function areasThatAre(answers: Record<string, AreaState>, state: AreaState): string[] {
  return Object.keys(answers).filter((area) => answers[area] === state);
}

/** Asks about every area that is not already resting. Used before a session. */
export function AreaCheck(props: {
  resting: readonly string[];
  answers: Record<string, AreaState>;
  onChange: (answers: Record<string, AreaState>) => void;
}) {
  const areas = gameData.injuries.filter((area) => !props.resting.includes(area.id));
  return (
    <div className="area-check">
      <p>
        <strong>Sore</strong> keeps exercises for that area, with a reminder to go gently. <strong>Pain</strong> rests the
        area until you change it in Settings. Not sure? Choose Pain.
      </p>
      {areas.map((area) => (
        <Choices<AreaState>
          key={area.id}
          legend={area.label}
          layout="row"
          choices={[
            { value: 'fine', label: 'Fine' },
            { value: 'sore', label: 'Sore' },
            { value: 'pain', label: 'Pain' },
          ]}
          value={props.answers[area.id] ?? 'fine'}
          onChange={(state) => props.onChange({ ...props.answers, [area.id]: state })}
        />
      ))}
      {props.resting.length > 0 && <p>Already resting: {areaNames(gameData, props.resting)}.</p>}
    </div>
  );
}

/** Picks areas to rest after pain. Areas the exercise works are listed first. */
export function AreaPicker(props: {
  resting: readonly string[];
  likely?: readonly string[];
  picked: string[];
  onChange: (picked: string[]) => void;
}) {
  const likely = props.likely ?? [];
  const areas = gameData.injuries
    .filter((area) => !props.resting.includes(area.id))
    .sort((a, b) => Number(likely.includes(b.id)) - Number(likely.includes(a.id)));
  return (
    <div>
      {areas.map((area) => (
        <Switch
          key={area.id}
          label={area.label}
          checked={props.picked.includes(area.id)}
          onChange={(on) => props.onChange(on ? [...props.picked, area.id] : props.picked.filter((id) => id !== area.id))}
        />
      ))}
    </div>
  );
}
