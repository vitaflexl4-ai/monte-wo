// Progress insights computed from the athlete's OWN saved sessions. Pure functions, no I/O, no rank logic.
// Every output is a statement about this athlete's record; nothing here compares people or predicts a standard.
const LB_IN_KG = 0.45359237;
const toKg = (load, unit) => Number(load) * (unit === 'lb' ? LB_IN_KG : 1);
const day = (iso) => Date.parse(iso + 'T00:00:00Z');
const round1 = (n) => Math.round(n * 10) / 10;

/** Best top set per session date for one exercise, oldest → newest. */
export function exerciseSeries(workouts, exerciseId) {
  const byDate = new Map();
  for (const w of workouts || []) {
    for (const e of w.exercises || []) {
      if (e.exerciseId !== exerciseId) continue;
      for (const s of e.sets || []) {
        const kg = toKg(s.load, s.unit);
        if (!Number.isFinite(kg) || kg <= 0) continue;
        if (kg > (byDate.get(w.performedOn) || 0)) byDate.set(w.performedOn, kg);
      }
    }
  }
  return [...byDate.entries()].sort((a, b) => day(a[0]) - day(b[0])).map(([date, kg]) => ({ date, kg: round1(kg) }));
}

/** Least-squares slope in kg/week. Needs ≥3 points spanning ≥half a week, else null — no trend from noise. */
export function weeklyTrend(points) {
  if (!Array.isArray(points) || points.length < 3) return null;
  const t0 = day(points[0].date);
  const xs = points.map((p) => (day(p.date) - t0) / 86400000 / 7);
  const ys = points.map((p) => p.kg);
  if (!xs.every(Number.isFinite) || !ys.every(Number.isFinite)) return null;
  if (xs[xs.length - 1] - xs[0] < 0.5) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0, den = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  if (den === 0) return null;
  return { perWeek: Math.round((num / den) * 100) / 100, changeKg: round1(ys[ys.length - 1] - ys[0]) };
}

/** Sessions per week bucket for the last `weeks` weeks, oldest → newest. */
export function weeklyFrequency(workouts, todayIso, weeks = 8) {
  const today = day(todayIso);
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const end = today - i * 7 * 86400000;
    const start = end - 6 * 86400000;
    const days = new Set();
    for (const w of workouts || []) {
      const d = day(w.performedOn);
      if (Number.isFinite(d) && d >= start && d <= end) days.add(w.performedOn);
    }
    out.push({ startIso: new Date(start).toISOString().slice(0, 10), sessions: days.size });
  }
  return out;
}

/** Consecutive weeks with at least one session, ending at the current week. The current week may be empty. */
export function consistencyWeeks(workouts, todayIso) {
  const freq = weeklyFrequency(workouts, todayIso, 26);
  let run = 0;
  for (let i = freq.length - 1; i >= 0; i--) {
    if (freq[i].sessions > 0) run++;
    else if (i === freq.length - 1) continue;
    else break;
  }
  return run;
}

/** Best gain and flat lifts, from exercises with at least three sessions. */
export function liftLeaders(workouts) {
  const ids = new Set();
  for (const w of workouts || []) for (const e of w.exercises || []) ids.add(e.exerciseId);
  let improved = null;
  const stalled = [];
  for (const id of ids) {
    const series = exerciseSeries(workouts, id);
    if (series.length < 3) continue;
    const change = round1(series[series.length - 1].kg - series[0].kg);
    if (change > 0 && (!improved || change > improved.changeKg)) improved = { id, changeKg: change };
    if (change <= 0) stalled.push(id);
  }
  return { improved, stalled: stalled.slice(0, 4) };
}

/** Plain-language read of a trend. Never a promise about the future. */
export function trendReading(trend) {
  if (!trend) return 'Not enough sessions yet to describe a trend.';
  if (trend.perWeek > 0.15) return `Your top set is rising about ${trend.perWeek} kg per week. Keep the jumps small and the reps clean.`;
  if (trend.perWeek < -0.15) return `Your top set is drifting down about ${Math.abs(trend.perWeek)} kg per week. That can be fatigue, a lighter block, or missed sessions — worth a look before adding load.`;
  return 'Your top set is holding steady. A flat line after a hard block is a real result, not a failure.';
}
