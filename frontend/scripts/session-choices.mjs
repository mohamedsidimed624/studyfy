// The study session's focus lengths, found the way a screen reader finds them: a radio in the "Focus for" group,
// named by its label. SessionPage labels the block's planned length "N min (as planned)" and the others "N min",
// so a choice of 25 min reads "25 min", or "25 min (as planned)" when the block is planned at exactly 25 min.
// The name is matched whole: "45 min", "2 h 25 min" or a radio in another group never match.
// Used by smoke-session.mjs and e2e/session-focus-choice.spec.ts.

const group = (page) => page.getByRole('group', { name: 'Focus for', exact: true });

/** The accessible name of the focus choice of `minutes` (under an hour), in both of its label states. */
export function focusChoiceName(minutes) {
  if (!Number.isInteger(minutes) || minutes <= 0 || minutes >= 60) throw new Error(`focusChoiceName: ${minutes} is not a length in whole minutes under an hour`);
  return new RegExp(`^${minutes} min( \\(as planned\\))?$`);
}

/** The radio for a focus length of `minutes` on the study session page: read its state (checked, name) here. */
export function focusChoice(page, minutes) {
  return group(page).getByRole('radio', { name: focusChoiceName(minutes) });
}

/**
 * Chooses a focus length as a person does: the radio is visually hidden, so this clicks the visible choice around
 * it, the label that holds that one radio.
 */
export async function chooseFocus(page, minutes) {
  await group(page).locator('label').filter({ has: page.getByRole('radio', { name: focusChoiceName(minutes) }) }).click();
}
