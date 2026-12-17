/** Chooses which screen to show: first launch, a tab, or a quest from start to finish. */
import { useEffect, useState } from 'react';
import { useToday } from './components/hooks.ts';
import { ScreenTitle } from './components/controls.tsx';
import { gameData } from './data/gameData.ts';
import type { Reward, SaveData, Session, SessionKind } from './data/saveSchema.ts';
import { changeSave, useStore } from './data/store.ts';
import type { Day } from './engine/days.ts';
import type { StepChange } from './engine/progression.ts';
import { startDay } from './engine/saveChanges.ts';
import { CampScreen } from './screens/camp/CampScreen.tsx';
import { ReadyScreen } from './screens/ready/ReadyScreen.tsx';
import { DoneScreen } from './screens/session/DoneScreen.tsx';
import { SessionScreen } from './screens/session/SessionScreen.tsx';
import { RestoreBackupButton } from './screens/settings/BackupPanel.tsx';
import { SettingsScreen } from './screens/settings/SettingsScreen.tsx';
import { SetupScreen } from './screens/setup/SetupScreen.tsx';
import { SkillsScreen } from './screens/skills/SkillsScreen.tsx';

const TABS = { camp: 'Camp', skills: 'Skills', settings: 'Settings' } as const;
type Tab = keyof typeof TABS;

type View =
  | { name: Tab | 'session' }
  | { name: 'ready'; kind: SessionKind }
  | { name: 'done'; eventId: number; changes: StepChange[]; rewards: Reward[] };

/** Handles opening the save, then hands over to the game. */
export function App() {
  const { status, save, saved, saveFailed, problem } = useStore();
  const today = useToday();

  if (status === 'loading') return <main className="page" aria-busy="true" />;
  if (status === 'broken') return <BrokenSave problem={problem} />;
  return (
    <>
      {saveFailed && (
        <p className="save-failed" role="alert">
          The last change is not saved yet. Keep the app open; it will try again. If this stays, free some space on your phone.
        </p>
      )}
      {save ? <Game save={save} today={today} saved={saved} /> : <SetupScreen />}
    </>
  );
}

/** Shown when the save cannot be used. The stored copy is left alone, so nothing is lost by looking. */
function BrokenSave({ problem }: { problem: string | null }) {
  return (
    <main className="page setup-restore">
      <ScreenTitle>Your save could not be opened</ScreenTitle>
      <p>{problem}</p>
      <p>Nothing has been deleted. If you have a backup file, you can restore it here.</p>
      <RestoreBackupButton replacesExisting />
    </main>
  );
}

/** True while a session is open, so the screens that need one can rely on it. */
function hasSession(save: SaveData): save is SaveData & { session: Session } {
  return save.session !== null;
}

/** The game itself, once there is a player. */
function Game({ save, today, saved }: { save: SaveData; today: Day; saved: boolean }) {
  // Reopening the app during a quest goes straight back to it, for example after a walk.
  const [view, setView] = useState<View>({ name: save.session?.day === today ? 'session' : 'camp' });
  const inSession = view.name === 'session';

  // A quest that runs past 4 a.m. is left alone until the player is done with it.
  useEffect(() => {
    if (!inSession) changeSave((current) => startDay(gameData, current, today, Date.now(), Math.random));
  }, [today, inSession, save]);

  const camp = () => setView({ name: 'camp' });

  if (inSession && hasSession(save)) {
    return (
      <SessionScreen
        save={save}
        onLeave={camp}
        onFinished={(eventId, changes, rewards) =>
          setView(eventId === null ? { name: 'camp' } : { name: 'done', eventId, changes, rewards })
        }
      />
    );
  }
  if (view.name === 'ready') {
    return (
      <ReadyScreen save={save} today={today} kind={view.kind} onBegin={() => setView({ name: 'session' })} onBack={camp} />
    );
  }
  if (view.name === 'done') {
    const event = save.events.find((entry) => entry.id === view.eventId);
    if (event) {
      const { changes, rewards } = view;
      return <DoneScreen {...{ save, event, changes, rewards, today, saved }} onClose={camp} />;
    }
  }
  const tab: Tab = view.name === 'skills' || view.name === 'settings' ? view.name : 'camp';

  return (
    <>
      {tab === 'settings' && <SettingsScreen save={save} today={today} />}
      {tab === 'skills' && <SkillsScreen save={save} today={today} />}
      {tab === 'camp' && (
        <CampScreen
          save={save}
          today={today}
          onPrepare={(kind) => setView({ name: 'ready', kind })}
          onResume={() => setView({ name: 'session' })}
          onOpenSettings={() => setView({ name: 'settings' })}
        />
      )}
      <nav className="tabs" aria-label="Main">
        {(Object.keys(TABS) as Tab[]).map((name) => (
          <button key={name} type="button" aria-current={name === tab ? 'page' : undefined} onClick={() => setView({ name })}>
            {TABS[name]}
          </button>
        ))}
      </nav>
    </>
  );
}
