/** The questions about the player. First launch and Settings share them, so they always match. */
import { useState } from 'react';
import { Choices, Stepper, Switch } from '../../components/controls.tsx';
import { SWITCHES_ARE_CAUTIOUS } from '../../components/SafetyText.tsx';
import { gameData } from '../../data/gameData.ts';
import { NAME_MAX_LENGTH, type Profile } from '../../data/saveSchema.ts';
import { strengthTimesPerWeek } from '../../engine/planner.ts';

const MINUTES_STEP = 5;

export interface FieldProps {
  profile: Profile;
  onChange: (changes: Partial<Profile>) => void;
}

/** The player's name, and an optional gender that only affects how they are addressed. */
export function AboutFields({ profile, onChange }: FieldProps) {
  const listed = ['woman', 'man', 'nonbinary'];
  const [choice, setChoice] = useState(
    profile.gender === null ? 'skip' : listed.includes(profile.gender) ? profile.gender : 'custom',
  );
  return (
    <>
      <label className="text-field">
        Name
        <input
          type="text"
          value={profile.name}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="off"
          onChange={(event) => onChange({ name: event.target.value })}
        />
      </label>
      <Choices
        legend="Gender (optional)"
        layout="stack"
        choices={[
          { value: 'skip', label: 'Skip this' },
          { value: 'woman', label: 'Woman' },
          { value: 'man', label: 'Man' },
          { value: 'nonbinary', label: 'Nonbinary' },
          { value: 'custom', label: 'In my own words' },
        ]}
        value={choice}
        onChange={(value) => {
          setChoice(value);
          onChange({ gender: value === 'skip' ? null : value === 'custom' ? '' : value });
        }}
      />
      {choice === 'custom' && (
        <label className="text-field">
          Your own words
          <input
            type="text"
            value={profile.gender ?? ''}
            maxLength={NAME_MAX_LENGTH}
            autoComplete="off"
            onChange={(event) => onChange({ gender: event.target.value })}
          />
        </label>
      )}
      <p className="hint">This only affects how your character is addressed. It never changes your exercises.</p>
    </>
  );
}

/** Switches for one list in the profile, such as injuries or gear. */
function SwitchList(props: FieldProps & { field: 'injuries' | 'limits' | 'gear' }) {
  const chosen = props.profile[props.field];
  return gameData[props.field].map((entry) => (
    <Switch
      key={entry.id}
      label={entry.label}
      checked={chosen.includes(entry.id)}
      onChange={(on) =>
        props.onChange({ [props.field]: on ? [...chosen, entry.id] : chosen.filter((id) => id !== entry.id) })
      }
    />
  ));
}

/** Injury and limit switches. Turning one on hides matching exercises everywhere at once. */
export function SafetyFields(props: FieldProps) {
  return (
    <>
      <p className="hint">Turn on any area that is injured or painful. Exercises that work it are left out. {SWITCHES_ARE_CAUTIOUS}</p>
      <SwitchList {...props} field="injuries" />
      <h3>Limits</h3>
      <SwitchList {...props} field="limits" />
    </>
  );
}

/** Equipment switches, with the honest limit of training without any. */
export function GearFields(props: FieldProps) {
  return (
    <>
      <p className="hint">
        You need no equipment to play. Without any, the Pull branch stops at level 3 of 4, because pulling muscles are hard
        to train with body weight alone. Anything below opens more of it later, except the bike, which adds to Endurance.
      </p>
      <SwitchList {...props} field="gear" />
    </>
  );
}

/** Training days and minutes, with a note when muscle groups get less than the recommended frequency. */
export function ScheduleFields({ profile, onChange }: FieldProps) {
  const { schedule } = gameData.rules;
  const timesPerWeek = strengthTimesPerWeek(gameData, profile.days, profile.minutes);
  return (
    <>
      <h3>Training days a week</h3>
      <Stepper
        label="training days"
        text={profile.days === 1 ? '1 day' : `${profile.days} days`}
        value={profile.days}
        min={schedule.minDays}
        max={schedule.maxDays}
        onChange={(days) => onChange({ days })}
      />
      <h3>Minutes a session</h3>
      <Stepper
        label="minutes a session"
        text={`${profile.minutes} min`}
        value={profile.minutes}
        min={schedule.minMinutes}
        max={schedule.maxMinutes}
        step={MINUTES_STEP}
        onChange={(minutes) => onChange({ minutes })}
      />
      <p className="hint" role="status">
        {timesPerWeek < schedule.strengthTimesPerWeekAim
          ? 'With this plan, each muscle group is trained less than twice a week. That still helps. More days or longer sessions build strength faster.'
          : 'With this plan, each muscle group is trained at least twice a week.'}
      </p>
    </>
  );
}
