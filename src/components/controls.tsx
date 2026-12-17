/**
 * Shared controls. They are built on ordinary checkboxes, radio buttons and
 * dialogs, so VoiceOver and keyboards work without extra effort.
 */
import { useEffect, useId, useRef, type ReactNode } from 'react';
import './controls.css';

/** The heading of a full screen. It takes focus when it appears, so VoiceOver reads the new screen. */
export function ScreenTitle({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);
  return (
    <h1 ref={heading} tabIndex={-1}>
      {children}
    </h1>
  );
}

/** An on and off switch with a label and an optional second line. */
export function Switch(props: { label: string; note?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch">
      <span>
        {props.label}
        {props.note && <small>{props.note}</small>}
      </span>
      <input type="checkbox" role="switch" checked={props.checked} onChange={(event) => props.onChange(event.target.checked)} />
    </label>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  note?: string;
}

/**
 * One choice from a few. "row" places short answers side by side; "stack" gives
 * each its own line. The marked answer has a tick, so it never relies on color alone.
 */
export function Choices<T extends string>(props: {
  legend: string;
  layout: 'row' | 'stack';
  choices: Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  const group = useId();
  return (
    <fieldset className={`choices choices-${props.layout}`}>
      <legend>{props.legend}</legend>
      <div>
        {props.choices.map((choice) => (
          <label key={choice.value}>
            <input
              type="radio"
              name={group}
              checked={props.value === choice.value}
              onChange={() => props.onChange(choice.value)}
            />
            <span>
              {choice.label}
              {choice.note && <small>{choice.note}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A number with large minus and plus buttons. */
export function Stepper(props: {
  label: string;
  text: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  const { value, min, max, step = 1 } = props;
  const change = (by: number) => props.onChange(Math.min(max, Math.max(min, value + by)));
  return (
    <div className="stepper" role="group" aria-label={props.label}>
      <button type="button" aria-label={`Less: ${props.label}`} disabled={value <= min} onClick={() => change(-step)}>
        −
      </button>
      <output aria-live="polite">{props.text}</output>
      <button type="button" aria-label={`More: ${props.label}`} disabled={value >= max} onClick={() => change(step)}>
        +
      </button>
    </div>
  );
}

/**
 * A panel that slides over the screen for one decision. It closes with its own
 * buttons or the Escape key. Its title takes focus, so a long panel opens at the top.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    heading.current?.focus();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 ref={heading} id={titleId} tabIndex={-1}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
