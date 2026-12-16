/**
 * Camp, the home screen. In Milestone 0 it is a placeholder that proves the app
 * installs, loads its content and opens offline. Quests arrive in Milestone 1.
 */
import { gameData } from '../../data/gameData.ts';
import { isOnHomeScreen, useOfflineReady } from '../../data/installState.ts';
import { CampScene } from './CampScene.tsx';
import './camp.css';

/** Shows the ruined camp, what is coming, and whether the phone is ready to go offline. */
export function CampScreen() {
  const offlineReady = useOfflineReady();
  const installed = isOnHomeScreen();
  const exerciseCount = gameData.nodes.reduce((total, skill) => total + skill.options.length, 0);

  return (
    <main className="camp">
      <CampScene />
      <div className="camp-body">
        <h1>Ember &amp; Oath</h1>
        <p className="camp-intro">The camp lies in ruins, but one ember still glows.</p>

        <section className="camp-panel" aria-labelledby="road-heading">
          <h2 id="road-heading">The road ahead</h2>
          <p>
            {gameData.nodes.length} skills and {exerciseCount} exercises are packed and ready. Your first quest
            arrives in the next update.
          </p>
        </section>

        <section className="camp-panel" aria-labelledby="phone-heading">
          <h2 id="phone-heading">Your phone</h2>
          <p>{installed ? '✓ Opened from your Home Screen' : '○ Open in a browser. Add it to your Home Screen.'}</p>
          <p role="status">{offlineReady ? '✓ Ready to open offline' : '○ Saving for offline use…'}</p>
        </section>
      </div>
    </main>
  );
}
