// Presentation-side honesty helpers. These describe the LIMITS of an estimated 1RM so the app can show them
// next to a log entry. They are NOT the MONTE WO Strength Index engine, award nothing, and compare no thresholds:
// the canonical assessment stays in server/strength/engine.js, which today returns DRAFT — NOT OFFICIAL.
export const OPTIMAL_MIN_REPS = 2;
export const OPTIMAL_MAX_REPS = 10;
export const ESTIMATE_REP_CAP = 30;

/**
 * How much a single log can be trusted as a strength signal.
 *  optimal        — 1 to 10 reps: inside the range 1RM formulas handle best
 *  high-rep       — 11 to 30 reps: the estimate drifts; a hard set of 3–8 reads truer
 *  repeat-range   — above 30 reps: measuring endurance, not strength
 *  unknown        — not a usable rep count
 */
export function logHonesty(reps) {
  if (!Number.isFinite(reps) || reps < 1) return 'unknown';
  if (reps <= OPTIMAL_MAX_REPS) return 'optimal';
  if (reps <= ESTIMATE_REP_CAP) return 'high-rep';
  return 'repeat-range';
}

/**
 * Epley estimate: weight × (1 + reps ÷ 30), reps capped at 30. Returns null for unusable input.
 * Deterministic, unit-preserving (the unit is whatever the athlete logged).
 */
export function estimateOneRepMax(load, reps) {
  const weight = Number(load);
  if (!Number.isFinite(weight) || weight <= 0) return null;
  if (!Number.isFinite(reps) || reps < 1) return null;
  return weight * (1 + Math.min(reps, ESTIMATE_REP_CAP) / ESTIMATE_REP_CAP);
}

/** A short, plain-language limit for the given rep count. Used verbatim in the app. */
export function honestyNote(reps) {
  switch (logHonesty(reps)) {
    case 'optimal':
      return 'Inside the 2–10 rep range where an estimated 1RM is most reliable.';
    case 'high-rep':
      return 'Above 10 reps the estimate drifts. Hard sets of 3–8 reps read truest.';
    case 'repeat-range':
      return 'Above 30 reps a load barely predicts strength. This is an endurance record.';
    default:
      return 'No usable rep count.';
  }
}
