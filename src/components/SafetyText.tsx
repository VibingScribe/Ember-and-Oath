/** Safety wording from the handoff, kept in one place so every screen says the same thing. */

/** Shown before training, during the warm-up and in Settings. */
export function StopWarning() {
  return (
    <p className="note">
      Stop if you feel chest pain, faintness or unusual shortness of breath, and get medical help.
    </p>
  );
}

export const NOT_MEDICAL_ADVICE =
  'This game gives general fitness guidance for adults. It is not medical advice.';

/** Shown beside the injury switches. */
export const SWITCHES_ARE_CAUTIOUS =
  'These switches are a cautious filter. They do not mean it is safe to train with an injury.';

/** Advice for players with a health concern, with a link to the official questionnaire. */
export function HealthAdvice() {
  return (
    <div className="note">
      <p>Please talk with a health professional before you start. These things can change which exercise is safe for you.</p>
      <p>
        The PAR-Q+ is a free questionnaire that can help you prepare:{' '}
        <a href="https://eparmedx.com" target="_blank" rel="noopener noreferrer">
          eparmedx.com (opens another website)
        </a>
      </p>
    </div>
  );
}
