/** Settings: everything from first launch can be changed here, plus exercise switches, backups and safety notes. */
import { useState, type ReactNode } from 'react';
import { ScreenTitle, Sheet, Switch } from '../../components/controls.tsx';
import { HealthAdvice, NOT_MEDICAL_ADVICE, StopWarning } from '../../components/SafetyText.tsx';
import { gameData } from '../../data/gameData.ts';
import { isOnHomeScreen, useOfflineReady } from '../../data/installState.ts';
import type { Profile, SaveData } from '../../data/saveSchema.ts';
import { changeSave } from '../../data/store.ts';
import type { Day } from '../../engine/days.ts';
import { areaNames } from '../../engine/messages.ts';
import { changeProfile, endInjury, setAway } from '../../engine/saveChanges.ts';
import { weekProgress } from '../../engine/week.ts';
import { RestoreBackupButton, SaveBackupButton } from './BackupPanel.tsx';
import { ExerciseSwitches } from './ExerciseSwitches.tsx';
import { AboutFields, GearFields, SafetyFields, ScheduleFields } from './profileFields.tsx';
import './settings.css';

/** Saves a change to the profile. An unfinished session is made to match at once. */
function onChange(changes: Partial<Profile>): void {
  changeSave((save) => changeProfile(gameData, save, changes));
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function SettingsScreen({ save, today }: { save: SaveData; today: Day }) {
  const { profile } = save;
  const offlineReady = useOfflineReady();
  const { goal } = weekProgress(gameData, save.weeks, save.events, today);
  // An area turned on during this visit can be turned straight off again, as a mistaken tap.
  const [restingBefore] = useState(profile.injuries);
  const [ending, setEnding] = useState<string | null>(null);

  /** Asks before ending an injury, because its exercises then start again from their first targets. */
  const onSafetyChange = (changes: Partial<Profile>) => {
    const ended = profile.injuries.find((area) => changes.injuries && !changes.injuries.includes(area));
    if (ended && restingBefore.includes(ended)) setEnding(ended);
    else onChange(changes);
  };
  return (
    <main className="page">
      <ScreenTitle>Settings</ScreenTitle>
      <Section title="Injuries and limits">
        <SafetyFields profile={profile} onChange={onSafetyChange} />
        {ending && (
          <Sheet title={`Is your ${areaNames(gameData, [ending])} ready?`} onClose={() => setEnding(null)}>
            <p>
              Its exercises come back at their starting targets, so you can build up with care. Skills you mastered stay
              mastered.
            </p>
            <div className="button-stack">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  changeSave((current) => endInjury(gameData, current, ending));
                  setEnding(null);
                }}
              >
                Yes, it is ready
              </button>
              <button type="button" onClick={() => setEnding(null)}>
                Keep resting it
              </button>
            </div>
          </Sheet>
        )}
      </Section>
      <Section title="Exercises">
        <p className="hint">Switch off anything you would rather not do. “This hurts” switches an exercise off for you.</p>
        <ExerciseSwitches profile={profile} onChange={onChange} />
      </Section>
      <Section title="Schedule">
        <ScheduleFields profile={profile} onChange={onChange} />
        <p className="hint">
          {goal === profile.days ? '' : `This week’s goal stays at ${goal}. `}A new number of days starts next Monday.
          The app cannot send reminders, so a repeating reminder in the iPhone’s Reminders app works well.
        </p>
      </Section>
      <Section title="Away mode">
        <Switch
          label="I am traveling or unwell"
          note="Pauses your weeks, so your streak and rest tokens wait for you. You can still do quests and earn their rewards."
          checked={save.away}
          onChange={(away) => changeSave((current) => setAway(current, away, today))}
        />
      </Section>
      <Section title="Gear">
        <GearFields profile={profile} onChange={onChange} />
      </Section>
      <Section title="Backup">
        <p className="hint">
          Your progress is stored only on this phone, and the phone can still clear it. Save a backup every few weeks. The
          file includes your name and injury settings, so keep it somewhere private.
        </p>
        <p>{save.lastBackupDay ? `Last backup: ${save.lastBackupDay}` : 'No backup yet'}</p>
        <div className="button-stack">
          <SaveBackupButton save={save} />
          <RestoreBackupButton replacesExisting />
        </div>
      </Section>
      <Section title="About you">
        <AboutFields profile={profile} onChange={onChange} />
      </Section>
      <Section title="Safety">
        <StopWarning />
        <p>{NOT_MEDICAL_ADVICE}</p>
        <p>
          If you have a heart condition, chest pain, dizziness or fainting, a recent surgery or injury, are pregnant, or have
          been told to limit exercise:
        </p>
        <HealthAdvice />
      </Section>
      <Section title="Your phone">
        <p>{isOnHomeScreen() ? '✓ Opened from your Home Screen' : '○ Open in a browser, not from your Home Screen'}</p>
        <p>{offlineReady ? '✓ Ready to open offline' : '○ Saving for offline use…'}</p>
      </Section>
    </main>
  );
}
