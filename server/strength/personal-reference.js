// Device-only self-reported ranks for owner-approved tables. This is intentionally
// separate from governed official rankings; it never verifies a lift or publishes a model.
import { RANK_IDS, requireThat, validateModel, validatePerformance } from './engine.js';
const mass = (value, unit) => {
  const [whole, fraction = ''] = value.split('.');
  const thousandths = BigInt(whole) * 1000n + BigInt((fraction + '000').slice(0, 3));
  return unit === 'kg' ? {n:thousandths * 1000000n, d:1n} : {n:thousandths * 45359237n, d:100n};
};
const compare = (a, b) => a.n * b.d >= b.n * a.d;
export function personalReference(p, {model, rule, today}) {
  validatePerformance(p, rule, today);
  validateModel(model);
  requireThat(model.purpose === 'preview' && model.status === 'draft', 'not-a-preview-model');
  requireThat(model.discipline === p.discipline && model.rulebookId === rule.id, 'model-rulebook-mismatch');
  const category = model.categories.find(c => c.sexCategory === p.sexCategory && p.ageYears >= c.minAge && p.ageYears <= c.maxAge);
  if (!category) return {state:'unsupported-population', referenceId:null, verificationRequired:false};
  const bodyweight = mass(p.bodyweight, p.bodyweightUnit || p.unit);
  let pair;
  for (let i=1; i<category.nodes.length; i++) {
    const a = category.nodes[i-1], b = category.nodes[i];
    if (compare(bodyweight,{n:BigInt(a.bodyweightUg),d:1n}) && compare({n:BigInt(b.bodyweightUg),d:1n},bodyweight)) { pair=[a,b]; break; }
  }
  if (!pair) return {state:'unsupported-population', referenceId:null, verificationRequired:false};
  const [a,b] = pair, lo = BigInt(a.bodyweightUg), span = BigInt(b.bodyweightUg) - lo;
  const actual = mass(p.load,p.unit);
  // Multi-rep references use Epley as an approximate, non-verified personal rating only.
  // Keep exact rational arithmetic; no estimate is enabled in the official ranking engine.
  const lifted = p.resultType === 'estimated'
    ? {n:actual.n * BigInt(30 + p.reps), d:actual.d * 30n}
    : actual;
  let index = -1;
  a.thresholdsUg.forEach((v,i) => {
    const threshold = {n:BigInt(v)*span*bodyweight.d + (BigInt(b.thresholdsUg[i])-BigInt(v))*(bodyweight.n-lo*bodyweight.d), d:span*bodyweight.d};
    if (compare(lifted,threshold)) index = i;
  });
  // Titan and above require independent evidence review, so cap device-only self-reports below that floor.
  const floor = RANK_IDS.indexOf(model.requireVerifiedFrom);
  const limited = index >= floor;
  const awarded = limited ? floor - 1 : index;
  return {state:index < 0 ? 'below-first' : 'reference', referenceId:awarded < 0 ? null : RANK_IDS[awarded], verificationRequired:limited};
}
