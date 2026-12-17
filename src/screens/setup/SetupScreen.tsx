/**
 * First launch: Home Screen advice, safety note, then a few quick questions.
 * Nothing is saved until the last step, and the health answer is never saved.
 */
import { useState, type ReactNode } from 'react';
import { Choices, ScreenTitle } from '../../components/controls.tsx';
import { readToday } from '../../components/hooks.ts';
import { HealthAdvice, NOT_MEDICAL_ADVICE } from '../../components/SafetyText.tsx';
import { askToKeepData } from '../../data/database.ts';
import { gameData } from '../../data/gameData.ts';
import { isOnHomeScreen, useOfflineReady } from '../../data/installState.ts';
import type { Profile } from '../../data/saveSchema.ts';
import { replaceSave } from '../../data/store.ts';
import { createSave } from '../../engine/saveChanges.ts';
import { RestoreBackupButton } from '../settings/BackupPanel.tsx';
import { AboutFields, GearFields, SafetyFields, ScheduleFields } from '../settings/profileFields.tsx';
import '../settings/settings.css';
import './setup.css';

const { defaultDays, defaultMinutes } = gameData.rules.schedule;

const NEW_PROFILE: Profile = {
  name: '', gender: null, injuries: [], limits: [], gear: [], switchedOff: [], days: defaultDays, minutes: defaultMinutes,
};

/** Explains why the Home Screen comes first. Skipped when the app was opened from there. */
function InstallStep() {
  const offlineReady = useOfflineReady();
  return (
    <>
      <p>Your progress is kept on this phone. Safari and the Home Screen app can each keep their own copy, so start from the Home Screen.</p>
      <ol className="plain-steps">
        <li>Tap Share in Safari.</li>
        <li>Tap Add to Home Screen, then Add.</li>
        <li>Open Ember &amp; Oath from its new icon.</li>
      </ol>
      <p role="status">{offlineReady ? '✓ Ready to open offline' : '○ Saving for offline use…'}</p>
    </>
  );
}

/** The safety note and one health question. The answer changes what is shown here and goes nowhere else. */
function SafetyStep({ answer, onAnswer }: { answer: 'yes' | 'no' | null; onAnswer: (answer: 'yes' | 'no') => void }) {
  return (
    <>
      <p>{NOT_MEDICAL_ADVICE}</p>
      <p>Do any of these apply to you?</p>
      <ul className="plain-steps">
        <li>A heart condition, or chest pain</li>
        <li>Dizziness or fainting</li>
        <li>A recent surgery or injury</li>
        <li>Pregnancy</li>
        <li>Being told to limit exercise</li>
      </ul>
      <Choices
        legend="Your answer is not saved."
        layout="row"
        choices={[
          { value: 'no', label: 'No' },
          { value: 'yes', label: 'Yes' },
        ]}
        value={answer}
        onChange={onAnswer}
      />
      {answer === 'yes' && <HealthAdvice />}
    </>
  );
}

/** Walks through the questions one screen at a time, then creates the save. */
export function SetupScreen() {
  const [step, setStep] = useState(0);
  const [health, setHealth] = useState<'yes' | 'no' | null>(null);
  const [profile, setProfile] = useState(NEW_PROFILE);
  const [problem, setProblem] = useState('');
  const fields = { profile, onChange: (changes: Partial<Profile>) => setProfile({ ...profile, ...changes }) };

  const steps: { title: string; body: ReactNode; next?: string; blocked?: boolean }[] = [
    ...(isOnHomeScreen()
      ? []
      : [{ title: 'Put the camp on your Home Screen', body: <InstallStep />, next: 'Continue in this browser' }]),
    {
      title: 'Before you set out',
      body: <SafetyStep answer={health} onAnswer={setHealth} />,
      next: health === 'yes' ? 'I understand, continue' : undefined,
      blocked: health === null,
    },
    { title: 'Who is traveling?', body: <AboutFields {...fields} />, blocked: !profile.name.trim() },
    { title: 'Anything to protect?', body: <SafetyFields {...fields} /> },
    { title: 'What do you have?', body: <GearFields {...fields} /> },
    { title: 'How much time?', body: <ScheduleFields {...fields} />, next: 'Enter the camp' },
  ];
  const { title, body, next = 'Continue', blocked = false } = steps[step]!;

  /** Creates the save. The camp appears by itself once the phone has stored it. */
  const finish = async () => {
    const gender = profile.gender?.trim() || null;
    setProblem('');
    void askToKeepData();
    const stored = await replaceSave(createSave(gameData, { ...profile, name: profile.name.trim(), gender }, readToday()));
    if (!stored) setProblem('The phone could not store your camp. Leave private browsing or free some space, then try again.');
  };

  return (
    <main className="page setup">
      <p className="hint">
        Step {step + 1} of {steps.length}
      </p>
      <ScreenTitle key={title}>{title}</ScreenTitle>
      <div className="setup-body">{body}</div>
      <p role="alert">{problem}</p>
      <div className="button-stack">
        <button
          type="button"
          className="primary"
          disabled={blocked}
          onClick={() => (step === steps.length - 1 ? void finish() : setStep(step + 1))}
        >
          {next}
        </button>
        {step > 0 && (
          <button type="button" className="quiet" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
      </div>
      {step === 0 && (
        <div className="setup-restore">
          <p className="hint">Played before?</p>
          <RestoreBackupButton replacesExisting={false} />
        </div>
      )}
    </main>
  );
}
