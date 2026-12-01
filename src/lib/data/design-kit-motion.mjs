export const motionDurations = Object.freeze({ control: 0.12, panel: 0.16, list: 0.18 });

/** Unknown preferences and unavailable optional features must stay static and readable.
 * @param {boolean | null} reducedMotion
 * @param {boolean} ready
 * @param {keyof typeof motionDurations} kind
 */
export function getMotionPolicy(reducedMotion, ready, kind = "panel") {
  const enabled = ready && reducedMotion === false;
  return { enabled, duration: enabled ? motionDurations[kind] : 0 };
}

/** A live external store: Motion's useReducedMotion snapshots only the initial preference.
 * @param {((query: string) => MediaQueryList) | undefined} matchMedia
 */
export function createMotionPreferenceStore(matchMedia) {
  const query = matchMedia?.("(prefers-reduced-motion: reduce)");
  return {
    getSnapshot: () => query?.matches ?? null,
    getServerSnapshot: () => null,
    /** @param {() => void} onChange */
    subscribe(onChange) {
      query?.addEventListener("change", onChange);
      return () => query?.removeEventListener("change", onChange);
    },
  };
}
