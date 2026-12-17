/** Camp, the home screen: how things are going, anything new, and the one quest to do next. */
import { ScreenTitle } from '../../components/controls.tsx';
import { LootRolls, RewardList } from '../../components/Rewards.tsx';
import { gameData } from '../../data/gameData.ts';
import type { SaveData, SessionKind } from '../../data/saveSchema.ts';
import { changeSave } from '../../data/store.ts';
import type { Day } from '../../engine/days.ts';
import { backupIsDue, setAway } from '../../engine/saveChanges.ts';
import { fireSize } from '../../engine/streak.ts';
import { CampScene } from './CampScene.tsx';
import { CampStatus } from './CampStatus.tsx';
import { TodayCard } from './TodayCard.tsx';
import './camp.css';

export interface CampProps {
  save: SaveData;
  today: Day;
  onPrepare: (kind: SessionKind) => void;
  onResume: () => void;
  onOpenSettings: () => void;
}

export function CampScreen(props: CampProps) {
  const { save, today } = props;
  return (
    <main className="camp">
      <CampScene fire={fireSize(gameData, save.streak)} isLow={save.streak.missedInRow > 0} />
      <div className="camp-body">
        <ScreenTitle>{save.profile.name ? `${save.profile.name}’s camp` : 'Your camp'}</ScreenTitle>
        <CampStatus save={save} today={today} />
        {save.news.length > 0 && <NewsPanel save={save} />}
        {save.away && (
          <section className="camp-panel">
            <h2>Away mode is on</h2>
            <p>Your weeks are paused. You can still do any quest and earn its rewards.</p>
            <button type="button" onClick={() => changeSave((current) => setAway(current, false, today))}>
              I’m back
            </button>
          </section>
        )}
        <TodayCard {...props} />
        {backupIsDue(gameData, save, today) && (
          <section className="camp-panel">
            <h2>Time for a backup</h2>
            <p>Your progress is stored only on this phone. A fresh backup keeps it safe.</p>
            <button type="button" onClick={props.onOpenSettings}>
              Open Settings
            </button>
          </section>
        )}
      </div>
    </main>
  );
}

/** Rewards earned while the player was not looking. They are already in the wallet; this only tells the story. */
function NewsPanel({ save }: { save: SaveData }) {
  return (
    <section className="camp-panel">
      <h2>New rewards</h2>
      <RewardList rewards={save.news} weeks={save.weeks} />
      <LootRolls rewards={save.news} />
      <button type="button" className="quiet" onClick={() => changeSave((current) => ({ ...current, news: [] }))}>
        Put everything in your pack
      </button>
    </section>
  );
}
