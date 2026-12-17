/** The pack: everything earned so far, with a plain line about what each thing does. */
import { Sheet } from '../../components/controls.tsx';
import { countOf } from '../../components/format.ts';
import { gameData } from '../../data/gameData.ts';
import type { SaveData } from '../../data/saveSchema.ts';
import { listWords } from '../../engine/messages.ts';
import { daysOnTheRoad } from '../../engine/progression.ts';

const RARITIES = ['legendary', 'rare', 'uncommon', 'common'] as const;

export function PackSheet({ save, onClose }: { save: SaveData; onClose: () => void }) {
  const { wallet, streak, events } = save;
  const { chapter, streak: streakRules } = gameData.rules;
  const facts: [name: string, value: string | number, note: string][] = [
    ['Embers', wallet.embers, 'You will spend these on rebuilding the camp, in a later update.'],
    [
      'Rest tokens',
      wallet.tokens,
      `At the end of a week, each one covers a missed session by itself, if you trained at least ${countOf(streakRules.minSessionsToUseToken, 'time')} and they complete the goal. You can hold ${streakRules.maxTokens}, and earn one for every ${streakRules.successfulWeeksPerToken} successful weeks.`,
    ],
    ['Days on the road', daysOnTheRoad(events), 'Days with any quest, recovery included. This never goes down.'],
    ['Best streak', countOf(streak.best, 'week'), 'Successful weeks in a row. This never goes down.'],
    [
      'Chapters',
      streak.chapters,
      `A chapter is ${chapter.weeks} weeks. Succeed in ${chapter.successfulWeeksNeeded} of them to earn a story page. So far in this one: ${streak.chapterSuccesses}.`,
    ],
  ];
  return (
    <Sheet title="Your pack" onClose={onClose}>
      <dl className="pack">
        {facts.map(([name, value, note]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
            <dd className="hint">{note}</dd>
          </div>
        ))}
      </dl>
      {wallet.titles.length > 0 && (
        <>
          <h3>Titles</h3>
          <p>{listWords(wallet.titles)}</p>
        </>
      )}
      <h3>Items found</h3>
      <p className="hint">They only change how things look. You will be able to use them in a later update.</p>
      {RARITIES.map((rarity) => {
        const tier = gameData.loot.filter((item) => item.rarity === rarity);
        const found = tier.filter((item) => wallet.items.includes(item.id));
        return (
          <p key={rarity} className="pack-tier">
            <strong>
              {rarity}: {found.length} of {tier.length}
            </strong>
            {found.length > 0 && <small>{listWords(found.map((item) => item.name))}</small>}
          </p>
        );
      })}
      <div className="button-stack">
        <button type="button" className="primary" onClick={onClose}>
          Close
        </button>
      </div>
    </Sheet>
  );
}
