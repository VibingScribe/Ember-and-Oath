/** The end of a session: one last question about pain, then it is logged. */
import { useState } from 'react';
import { AreaPicker } from '../../components/BodyAreas.tsx';
import { Choices, ScreenTitle } from '../../components/controls.tsx';
import { gameData } from '../../data/gameData.ts';
import type { Reward, SaveData, Session } from '../../data/saveSchema.ts';
import { changeSave } from '../../data/store.ts';
import type { StepChange } from '../../engine/progression.ts';
import { changeProfile, closeSession } from '../../engine/saveChanges.ts';
import { isWorthLogging } from '../../engine/session.ts';

export function CheckoutScreen(props: {
  save: SaveData & { session: Session };
  onFinished: (eventId: number | null, changes: StepChange[], rewards: Reward[]) => void;
}) {
  const { session, profile } = props.save;
  const [hurt, setHurt] = useState<'no' | 'yes' | null>(null);
  const [areas, setAreas] = useState<string[]>([]);

  /** Rests any areas that hurt, logs the session and moves on. */
  const finish = () => {
    let changes: StepChange[] = [];
    let rewards: Reward[] = [];
    changeSave((save) => {
      if (!save.session) return save;
      const safer =
        hurt === 'yes'
          ? {
              ...changeProfile(gameData, save, { injuries: [...save.profile.injuries, ...areas] }),
              session: { ...save.session, painReported: true },
            }
          : save;
      // Pain that fits no listed area holds every target, because the cause is unknown.
      const result = closeSession(gameData, safer, Date.now(), Math.random, hurt === 'yes' && areas.length === 0);
      ({ changes, rewards } = result);
      return result.save;
    });
    props.onFinished(isWorthLogging(session) ? session.startedAt : null, changes, rewards);
  };

  if (!isWorthLogging(session)) {
    return (
      <main className="page session">
        <ScreenTitle>Nothing to log this time</ScreenTitle>
        <p>That is fine. The quest will be here when you are ready.</p>
        <button type="button" className="primary" onClick={finish}>
          Back to camp
        </button>
      </main>
    );
  }
  return (
    <main className="page session">
      <ScreenTitle>One last question</ScreenTitle>
      <Choices
        legend="Did anything hurt?"
        layout="row"
        choices={[
          { value: 'no', label: 'No' },
          { value: 'yes', label: 'Yes' },
        ]}
        value={hurt}
        onChange={setHurt}
      />
      {hurt === 'yes' && (
        <>
          <p>Pick the areas to rest. Exercises that work them are left out until you change it in Settings. You keep full credit.</p>
          <AreaPicker resting={profile.injuries} picked={areas} onChange={setAreas} />
        </>
      )}
      <button type="button" className="primary" disabled={hurt === null} onClick={finish}>
        Finish quest
      </button>
    </main>
  );
}
