/**
 * The step between Camp and a session. It asks "Anything sore or hurting today?",
 * rebuilds the quest as the player answers, and starts it.
 */
import { useState } from 'react';
import { AreaCheck, areasThatAre, type AreaState } from '../../components/BodyAreas.tsx';
import { Choices, ScreenTitle } from '../../components/controls.tsx';
import { describeTarget } from '../../components/format.ts';
import { QuestList } from '../../components/QuestList.tsx';
import { StopWarning } from '../../components/SafetyText.tsx';
import { gameData } from '../../data/gameData.ts';
import type { SaveData, SessionKind } from '../../data/saveSchema.ts';
import { changeSave } from '../../data/store.ts';
import { stressesAny } from '../../engine/availability.ts';
import type { Day } from '../../engine/days.ts';
import { getExercise } from '../../engine/library.ts';
import { soreMessage } from '../../engine/messages.ts';
import { planMinutes, planRecovery, planShortQuests, planTraining, type Plan, type PlanContext } from '../../engine/planner.ts';
import { changeProfile, traineeOn } from '../../engine/saveChanges.ts';
import { startSession } from '../../engine/session.ts';

const TITLES: Record<SessionKind, string> = {
  training: 'Ready your quest',
  short: 'Choose a short quest',
  recovery: 'Choose a recovery quest',
};

/** The sessions on offer. A day with no safe training falls back to recovery, with the reason. */
function offer(ctx: PlanContext, kind: SessionKind): { plans: Plan[]; messages: string[] } {
  if (kind === 'recovery') return { plans: planRecovery(ctx), messages: [] };
  if (kind === 'short') return { plans: planShortQuests(ctx), messages: [] };
  const { plan, expedition, messages } = planTraining(ctx);
  return { plans: expedition && plan ? [plan, expedition] : plan ? [plan] : planRecovery(ctx), messages };
}

/** Tells plans apart, since an Expedition has the same exercise as its shorter version. */
function planKey({ steps }: Plan): string {
  return `${steps[0]?.exerciseId} ${steps[0]?.amount}`;
}

/** Sore areas that this plan works, for the gentle reminder. */
function soreAreasIn(plan: Plan, sore: readonly string[]): string[] {
  const exercises = plan.steps.map((step) => getExercise(gameData, step.exerciseId).exercise);
  return sore.filter((area) => exercises.some((exercise) => stressesAny(exercise, [area])));
}

export function ReadyScreen(props: {
  save: SaveData;
  today: Day;
  kind: SessionKind;
  onBegin: () => void;
  onBack: () => void;
}) {
  const { save, today } = props;
  const checkedToday = save.checkIn?.day === today ? save.checkIn.sore : null;
  const [answers, setAnswers] = useState<Record<string, AreaState>>(() =>
    Object.fromEntries((checkedToday ?? []).map((area) => [area, 'sore' as const])),
  );
  const [feeling, setFeeling] = useState<'good' | 'areas' | null>(
    checkedToday === null ? null : checkedToday.length ? 'areas' : 'good',
  );
  const [picked, setPicked] = useState<string | null>(null);

  const resting = save.profile.injuries;
  const asked = feeling === 'areas' ? answers : {};
  const pain = areasThatAre(asked, 'pain').filter((area) => !resting.includes(area));
  const sore = areasThatAre(asked, 'sore').filter((area) => !resting.includes(area));
  const profile = { ...save.profile, injuries: [...resting, ...pain] };
  const ctx: PlanContext = { ...traineeOn(gameData, save, today), profile, weeks: save.weeks, events: save.events, sore, today };
  const { plans, messages } = offer(ctx, props.kind);
  const plan = plans.find((entry) => planKey(entry) === picked) ?? plans[0];
  const expedition = props.kind === 'training' && plans.length === 2 && plans[0]!.type === 'endurance' ? plans[1] : undefined;
  const gently = plan ? soreAreasIn(plan, sore) : [];

  /** Saves the answers, turns on switches for pain, and starts the session. */
  const begin = () => {
    if (!plan) return;
    changeSave((current) => ({
      ...changeProfile(gameData, current, { injuries: profile.injuries }),
      checkIn: { day: today, sore },
      session: startSession(plan, today, sore, Date.now()),
    }));
    props.onBegin();
  };

  return (
    <main className="page ready">
      <ScreenTitle>{TITLES[props.kind]}</ScreenTitle>
      <Choices
        legend="Anything sore or hurting today?"
        layout="row"
        choices={[
          { value: 'good', label: 'No' },
          { value: 'areas', label: 'Yes' },
        ]}
        value={feeling}
        onChange={setFeeling}
      />
      {feeling === 'areas' && <AreaCheck resting={resting} answers={answers} onChange={setAnswers} />}

      {messages.map((message) => (
        <p key={message} className="note">
          {message}
        </p>
      ))}
      {gently.length > 0 && <p className="note">{soreMessage(gameData, gently)}</p>}

      {!plan && <p>Every exercise for this is switched off or resting. You can change that in Settings.</p>}
      {plan && plans.length === 1 && (
        <section>
          <h2>Your quest</h2>
          <p className="hint">About {planMinutes(gameData, plan)} min</p>
          <QuestList plan={plan} sore={sore} />
        </section>
      )}
      {plan && plans.length > 1 && (
        <Choices
          legend="Pick one"
          layout="stack"
          choices={plans.map((entry) => {
            const step = entry.steps[0]!;
            const { exercise, branch } = getExercise(gameData, step.exerciseId);
            const label = entry === expedition ? `Expedition: ${exercise.name}` : exercise.name;
            return { value: planKey(entry), label, note: `${branch.name} · ${describeTarget(exercise, step)}` };
          })}
          value={planKey(plan)}
          onChange={setPicked}
        />
      )}

      {expedition && (
        <p className="hint">
          Your full target is longer than the {profile.minutes} minutes you planned. The shorter one counts just as much for
          your week. The Expedition is the one that moves your target.
        </p>
      )}

      <StopWarning />
      <div className="button-stack">
        <button type="button" className="primary" disabled={!plan || feeling === null} onClick={begin}>
          {feeling === null ? 'Answer the question above to begin' : 'Begin'}
        </button>
        <button type="button" className="quiet" onClick={props.onBack}>
          Back to camp
        </button>
      </div>
    </main>
  );
}
