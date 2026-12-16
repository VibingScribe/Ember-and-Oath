/** A ring that burns down as a countdown runs, with the time in the middle. */
import { clockText } from '../../components/format.ts';

const RADIUS = 54;
const LENGTH = 2 * Math.PI * RADIUS;

export function CountdownRing({ leftMs, totalMs, label }: { leftMs: number; totalMs: number; label: string }) {
  const share = totalMs > 0 ? leftMs / totalMs : 0;
  return (
    <div className="ring" role="timer" aria-label={`${label}: ${clockText(leftMs)} left`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="ring-track" cx="60" cy="60" r={RADIUS} />
        <circle className="ring-fire" cx="60" cy="60" r={RADIUS} strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - share)} />
      </svg>
      <p aria-hidden="true">
        <span>{clockText(leftMs)}</span>
        {label}
      </p>
    </div>
  );
}
