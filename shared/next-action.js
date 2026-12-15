// Next-action clarity: turn what the athlete has already logged into ONE honest next step.
//
// This module contains no rank mathematics and no thresholds. It only reads records the app already holds
// (device performances, device training sessions, the bundled DRAFT MONTE Standards) and describes the next
// action a lifter should take. With the shipped DRAFT standards it never claims a rank, never predicts one,
// and never invents a target load — it points at the governed step that is actually available today.
//
// Shared deliberately: the mobile app (apps/mobile) and the website's strength module import this exact file,
// so "next action" cannot drift between surfaces. Plain ESM, no dependencies, deterministic.
export const NEXT_ACTIONS = ['profile', 'performance', 'evidence', 'retest'];

const DAY = 86400000;
const dateValue = (d) => {
  const t = Date.parse(String(d) + 'T00:00:00Z');
  return Number.isNaN(t) ? null : t;
};
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

// A qualifying performance needs corroborating footage; it gets stale. These are OUR exercise-policy windows,
// not strength thresholds: they only decide when to suggest filming a fresh attempt.
export const EVIDENCE_FRESH_DAYS = 30;
export const RETEST_AFTER_DAYS = 28;
export const RETEST_AFTER_DAYS_ESTIMATE = 21;

export function progressBetween(previousLoadKg, newLoadKg) {
  if (!Number.isFinite(previousLoadKg) || !Number.isFinite(newLoadKg) || previousLoadKg <= 0) return null;
  return Math.round(((newLoadKg - previousLoadKg) / previousLoadKg) * 1000) / 10;
}

// One heaviest performance per discipline, in kg, for comparison against the rest of the athlete's history.
function bestByDiscipline(performances) {
  const best = new Map();
  for (const p of performances || []) {
    const kg = p?.kg;
    if (!Number.isFinite(kg) || kg <= 0) continue;
    const cur = best.get(p.discipline);
    if (!cur || kg > cur.kg) best.set(p.discipline, { ...p, kg });
  }
  return best;
}

function evidenceState(p, todayMs) {
  const performed = dateValue(p?.performedOn);
  if (performed === null || performed > todayMs) return 'unscheduled';
  const age = Math.floor((todayMs - performed) / DAY);
  if (age > EVIDENCE_FRESH_DAYS) return 'stale';
  if (age <= 1) return 'ready';
  return 'scheduled';
}

/**
 * decideNextAction({performances, workouts, today, standards})
 *   performances: [{discipline, performedOn, resultType:'tested'|'estimated', kg, assessment:{status}}]
 *   workouts:     [{performedOn, exercises:[{exerciseId, sets:[{reps, load, unit}]}]}]  (device training record)
 *   today:        'YYYY-MM-DD'
 * Returns {action, headline, detail, cta, discipline|null, reason}
 *   action ∈ NEXT_ACTIONS. The caller renders it; nothing here is a rank claim.
 */
export function decideNextAction({ performances = [], workouts = [], today, standards = [] } = {}) {
  const todayMs = dateValue(today);
  const approved = (standards || []).some((s) => s && s.status === 'approved');

  if (!performances.length && !workouts.length) {
    return {
      action: 'profile',
      headline: 'Set your baseline first',
      detail: 'Bodyweight, category and a saved training session are what a performance is measured against. Nothing is awarded for saving them.',
      cta: 'Open your profile',
      discipline: null,
      reason: 'no-records',
    };
  }

  // A recorded performance under the real MONTE Standard is the shortest honest path to a rank — once
  // standards are approved. Today they are DRAFT, so the step stays framed as preparing evidence, not earning.
  const tested = (performances || [])
    .filter((p) => p && p.resultType === 'tested' && dateValue(p.performedOn) !== null)
    .sort((a, b) => dateValue(b.performedOn) - dateValue(a.performedOn));
  if (tested.length) {
    const latest = tested[0];
    const state = evidenceState(latest, todayMs);
    const name = latest.discipline;
    if (state === 'ready') {
      return {
        action: 'evidence',
        headline: `Film your ${name} this session`,
        detail: approved
          ? 'Your qualifying performance is fresh. A continuous, unedited recording is what a reviewer needs; self-reported numbers alone stay Provisional.'
          : 'Your qualifying performance is fresh. A reviewer needs continuous, unedited footage — but with DRAFT standards no rank can be awarded yet.',
        cta: 'Open the verification steps',
        discipline: name,
        reason: 'fresh-tested-single',
      };
    }
    if (state === 'stale') {
      return {
        action: 'retest',
        headline: `Re-test your ${name}`,
        detail: `Your last measured single is ${Math.floor((todayMs - dateValue(latest.performedOn)) / DAY)} days old. Evidence older than ${EVIDENCE_FRESH_DAYS} days is not a fresh attempt; log a new one when you feel strong.`,
        cta: `Log a ${name} performance`,
        discipline: name,
        reason: 'stale-evidence',
      };
    }
  }

  const estimates = (performances || [])
    .filter((p) => p && p.resultType === 'estimated' && dateValue(p.performedOn) !== null)
    .sort((a, b) => dateValue(b.performedOn) - dateValue(a.performedOn));
  if (estimates.length) {
    const latest = estimates[0];
    return {
      action: 'retest',
      headline: `Turn your ${latest.discipline} estimate into a tested single`,
      detail: 'An estimated 1RM is a calculation, not a measurement. One hard single, filmed, is the only thing a reviewer can assess.',
      cta: `Log a tested ${latest.discipline} single`,
      discipline: latest.discipline,
      reason: 'estimate-only',
    };
  }

  // No discipline performance yet: guide from the actual training record (minimal taps, explicit next step).
  const sessions = (workouts || []).filter((w) => dateValue(w?.performedOn) !== null).sort((a, b) => dateValue(b.performedOn) - dateValue(a.performedOn));
  if (sessions.length) {
    const best = bestByDiscipline(performances || []);
    const gap = (standards || []).find((s) => !best.has(s.discipline)) || (standards || [])[0] || null;
    const discipline = gap ? gap.discipline : null;
    return {
      action: 'performance',
      headline: discipline ? `Log a ${discipline} performance` : 'Log a qualifying performance',
      detail: 'Your training sessions are saved. A training set is not a qualifying performance — one tested single under the MONTE Standard is the next step.',
      cta: discipline ? `Start with ${discipline}` : 'Open performance logging',
      discipline,
      reason: 'training-only',
    };
  }

  return {
    action: 'performance',
    headline: 'Log a qualifying performance',
    detail: 'Nothing is measured yet. One tested single — or an honest 1RM estimate — starts your record.',
    cta: 'Log a performance',
    discipline: null,
    reason: 'no-performances',
  };
}

/**
 * retestPrompt({performances, daysSince, today}) — the softer, time-based nudge shown after the primary action.
 * Returns null when there is nothing specific to say (never a generic "train harder").
 */
export function retestPrompt({ performances = [], today, afterDays = RETEST_AFTER_DAYS } = {}) {
  const todayMs = dateValue(today);
  if (todayMs === null) return null;
  const best = bestByDiscipline(performances);
  let oldest = null;
  for (const [discipline, p] of best) {
    const t = dateValue(p.performedOn);
    if (t === null) continue;
    const age = Math.floor((todayMs - t) / DAY);
    const limit = p.resultType === 'estimated' ? RETEST_AFTER_DAYS_ESTIMATE : afterDays;
    if (age >= limit && (!oldest || age > oldest.age)) oldest = { discipline, age, last: p };
  }
  if (!oldest) return null;
  return {
    action: 'retest',
    discipline: oldest.discipline,
    headline: `Your ${oldest.discipline} record is ${oldest.age} days old`,
    detail: 'A record that never moves cannot show progress. Log a new attempt when you are recovered — no rank changes without it.',
    cta: `Re-test ${oldest.discipline}`,
  };
}
