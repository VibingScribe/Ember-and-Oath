/** Turns targets, results and times into short, readable text. */
import type { Exercise } from '../data/gameDataSchema.ts';
import type { SessionStep } from '../data/saveSchema.ts';
import { listWords } from '../engine/messages.ts';

const UNITS: Record<Exercise['metric'], string> = { reps: 'reps', seconds: 'seconds', minutes: 'min', rounds: 'rounds' };

/** A count with its noun, such as "1 session" or "3 sessions". */
export function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** An amount with its unit, such as "8 reps" or "6 reps each side". */
export function describeAmount(exercise: Exercise, amount: number): string {
  const unit = exercise.metric !== 'minutes' && amount === 1 ? UNITS[exercise.metric].slice(0, -1) : UNITS[exercise.metric];
  return `${amount} ${unit}${exercise.perSide ? ' each side' : ''}`;
}

/** A full target, such as "2 sets of 8 reps" or "10 min". */
export function describeTarget(exercise: Exercise, step: Pick<SessionStep, 'sets' | 'amount'>): string {
  const amount = describeAmount(exercise, step.amount);
  return step.sets > 1 ? `${step.sets} sets of ${amount}` : amount;
}

/** What was done, such as "8, 8 and 6 reps". */
export function describeResults(exercise: Exercise, results: readonly number[]): string {
  const last = results.at(-1);
  if (last === undefined) return 'No sets logged';
  return listWords([...results.slice(0, -1).map(String), describeAmount(exercise, last)]);
}

/** A countdown as minutes and seconds, such as "0:30". Part seconds round up, so it reaches zero only at the end. */
export function clockText(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
