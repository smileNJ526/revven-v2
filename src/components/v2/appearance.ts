/**
 * Shared v2 appearance state.
 *
 * Both v2 shells (V2Layout's internal shell and V2Shell) plus the /v2/settings
 * page read and write the same localStorage keys, so the allowed text-size
 * steps and the restore logic live here instead of being copied three times.
 */

/** localStorage key holding the interface zoom. */
export const SCALE_KEY = "v2_scale";

/** Text-size steps, in the order the header's cycle button walks them. */
export const SCALE_STEPS = [
  { value: 1, label: "Default" },
  { value: 1.15, label: "Large" },
  { value: 1.3, label: "Largest" },
] as const;

const SCALE_VALUES = SCALE_STEPS.map((step) => step.value);

/** Float comparison tolerance — stored values are strings like "1.15". */
const EPSILON = 0.01;

/** Index of `value` in the step list, or -1 when it is not a known step. */
function stepIndex(value: number): number {
  return SCALE_VALUES.findIndex((step) => Math.abs(value - step) < EPSILON);
}

/**
 * Restore the saved text scale, falling back to 100% for anything that is not
 * a known step. This rejects more than NaN: an out-of-range value such as `0`
 * or `5` would otherwise be applied as `zoom`, leaving the interface invisible
 * or unusable with no way to get back to the settings page and fix it.
 */
export function readStoredScale(): number {
  const stored = parseFloat(localStorage.getItem(SCALE_KEY) ?? "");
  const index = stepIndex(stored);
  return index === -1 ? 1 : SCALE_VALUES[index];
}

/** Next step in the cycle, wrapping back to the start. */
export function nextScale(current: number): number {
  return SCALE_VALUES[(stepIndex(current) + 1) % SCALE_VALUES.length];
}
