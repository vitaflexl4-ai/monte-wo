import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateModel, evaluate, RANK_IDS } from '../server/strength/engine.js';
import { personalReference } from '../server/strength/personal-reference.js';
const load = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const names = ['squat', 'bench', 'deadlift', 'curl'];
const approvedKg = {
 squat: { male: [[23.4,36,45.5,55,66.5,78,106,121.5,137],[91,140,157.5,175,195,215,261,284,307]], female:[[12.35,19,26.5,34,43.5,53,76,89,102],[39,60,71.5,83,97.5,112,145,163,181]] },
 bench: { male: [[17.55,27,34,41,49.5,58,78,89.5,101],[67.6,104,116.5,129,143.5,158,191,208,225]], female:[[6.5,10,14.5,19,26,33,49,58.5,68],[25.35,39,47.5,56,66.5,77,102,115,128]] },
 deadlift: { male: [[29.9,46,57,68,82,96,129,146.5,164],[103.35,159,178.5,198,220.5,243,294,320,346]], female:[[16.9,26,34.5,43,54,65,92,106.5,121],[45.5,70,83,96,112,128,164,183.5,203]] },
 curl: { male: [[9.1,14,18,22,27.5,33,46,53,60],[30.55,47,54.5,62,70.5,79,98,108.5,119]], female:[[1.95,3,6,9,13.5,18,32,40,48],[14.95,23,30.5,38,47,56,78,90.5,103]] },
};
const perf = (d, rule, overrides={}) => ({ discipline:d, load:'100', unit:'kg', reps:1, resultType:'tested', performedOn:'2026-11-01', bodyweight:'50', bodyweightUnit:'kg', sexCategory:'male', ageYears:30, variation:rule.variation, equipment:rule.equipment[0], checks:Object.fromEntries(rule.checks.map(c=>[c.id,true])), ...overrides });
for (const d of names) test(`${d}: owner-proposed nodes are exact and remain gated`, () => {
 const model = load(`../content/strength/proposals/${d}-model-owner-proposal-1.json`);
 const rule = load(`../content/strength/${d}-standard-draft-1.json`);
 assert.equal(model.status,'draft'); assert.equal(model.purpose,'preview'); assert.equal(model.estimate,null); validateModel(model);
 assert.throws(() => validateModel(model,{complete:true}), e => e.code === 'test-fixtures-cannot-publish');
 for (const category of model.categories) {
   assert.deepEqual(category.nodes.map(n => Number(n.bodyweightUg)/1e9), category.sexCategory === 'male' ? [50,140] : [40,120]);
   assert.deepEqual(category.nodes.map(n => n.thresholdsUg.map(v => Number(v)/1e9)), approvedKg[d][category.sexCategory]);
 }
 const p = perf(d,rule);
 assert.equal(evaluate(p,{model,rule}).status, 'draft');
 assert.equal(evaluate(p,{model,rule,modelApproved:true,ruleApproved:true}).status, 'draft');
 // Testing mode exists only in this test; it never changes publications or produces live awards.
 const first = model.categories.find(x=>x.sexCategory==='male').nodes[0].thresholdsUg[0];
 const kg = Number(first)/1e9;
 const at = evaluate(perf(d,rule,{load:String(kg)}),{model,rule,modelApproved:true,ruleApproved:true,testing:true});
 assert.equal(at.eligibleRankId,RANK_IDS[0]);
 const below = evaluate(perf(d,rule,{load:(kg-0.001).toFixed(3)}),{model,rule,modelApproved:true,ruleApproved:true,testing:true});
 assert.equal(below.eligibleRankId,null);
 const out = evaluate(perf(d,rule,{bodyweight:'49'}),{model,rule,modelApproved:true,ruleApproved:true,testing:true});
 assert.equal(out.eligibleRankId,null);
});

test('personal references use exact single-rep thresholds and never create official results', () => {
 const model=load('../content/strength/proposals/squat-model-owner-proposal-1.json');
 const rule=load('../content/strength/squat-standard-draft-1.json');
 const options={model,rule,today:'2026-11-01'};
 const run=(changes)=>personalReference(perf('squat',rule,changes),options);
 assert.deepEqual(run({bodyweight:'95',load:'57.200'}),{state:'reference',referenceId:'debitan',verificationRequired:false});
 assert.deepEqual(run({bodyweight:'95',load:'57.199'}),{state:'below-first',referenceId:null,verificationRequired:false});
 assert.deepEqual(run({bodyweight:'49',load:'100'}),{state:'unsupported-population',referenceId:null,verificationRequired:false});
 assert.deepEqual(run({sexCategory:'unclassified'}),{state:'unsupported-population',referenceId:null,verificationRequired:false});
 assert.deepEqual(run({reps:2,resultType:'estimated'}),{state:'reference',referenceId:'chanpyon',verificationRequired:false});
 assert.deepEqual(run({unit:'lb',load:'51.588'}),{state:'below-first',referenceId:null,verificationRequired:false});
 assert.deepEqual(run({unit:'lb',load:'51.589'}),{state:'reference',referenceId:'debitan',verificationRequired:false});
 assert.throws(()=>run({checks:{}}), e=>e.code==='monte-standard-not-attested');
 assert.throws(()=>personalReference(perf('squat',rule),{...options,model:{...model,purpose:'production'}}), e=>e.code==='not-a-preview-model');
 assert.equal(evaluate(perf('squat',rule),{model,rule,modelApproved:true,ruleApproved:true}).rankId,null);
});

test('preview comparisons agree with the canonical engine across disciplines, categories and units', () => {
 for (const d of names) {
  const model=load(`../content/strength/proposals/${d}-model-owner-proposal-1.json`);
  const rule=load(`../content/strength/${d}-standard-draft-1.json`);
  for (const sexCategory of ['male','female']) for (const bodyweight of sexCategory === 'male' ? ['50','95','140'] : ['40','80','120']) {
   for (const unit of ['kg','lb']) for (const load of ['1','10','25','50','100','150','250','500']) {
    const p=perf(d,rule,{sexCategory,bodyweight,load,unit});
    const result=personalReference(p,{model,rule,today:'2026-11-01'});
    const canonical=evaluate(p,{model,rule,modelApproved:true,ruleApproved:true,testing:true});
    assert.equal(result.referenceId,canonical.rankId,`${d}/${sexCategory}/${bodyweight}/${load}${unit}`);
   }
  }
 }
});

test('self-reported rank is capped below the independent-verification floor', () => {
 const model=load('../content/strength/proposals/squat-model-owner-proposal-1.json');
 const rule=load('../content/strength/squat-standard-draft-1.json');
 const result=personalReference(perf('squat',rule,{load:'300'}),{model,rule,today:'2026-11-01'});
 assert.deepEqual(result,{state:'reference',referenceId:'chanpyon',verificationRequired:true});
});

test('multi-rep ratings use exact Epley estimates, retain rank gates, and do not enable official estimates', () => {
 const model=load('../content/strength/proposals/squat-model-owner-proposal-1.json');
 const rule=load('../content/strength/squat-standard-draft-1.json');
 const options={model,rule,today:'2026-11-01'};
 const run=changes=>personalReference(perf('squat',rule,{reps:10,resultType:'estimated',...changes}),options);
 assert.deepEqual(run({load:'17.550'}),{state:'reference',referenceId:'debitan',verificationRequired:false});
 assert.deepEqual(run({load:'17.549'}),{state:'below-first',referenceId:null,verificationRequired:false});
 assert.deepEqual(run({load:'300'}),{state:'reference',referenceId:'chanpyon',verificationRequired:true});
 assert.equal(model.estimate,null);
 assert.equal(evaluate(perf('squat',rule,{load:'17.550',reps:10,resultType:'estimated'}),{model,rule,modelApproved:true,ruleApproved:true,testing:true}).rankId,null);
});
test('multi-rep reference matches the canonical rational Epley calculation in test mode',()=>{
 for (const d of names) {
  const model=load(`../content/strength/proposals/${d}-model-owner-proposal-1.json`);
  const rule=load(`../content/strength/${d}-standard-draft-1.json`);
  const scenario={...model,estimate:{formula:'epley',minReps:2,maxReps:10}};
  for(const sexCategory of ['male','female']) for(const bodyweight of sexCategory==='male'?['50','95','140']:['40','80','120']) for(const unit of ['kg','lb']) for(const reps of [2,5,8,10]) for(const load of ['10','50','100','250']) {
   const p=perf(d,rule,{sexCategory,bodyweight,unit,reps,load,resultType:'estimated'});
   const local=personalReference(p,{model,rule,today:'2026-11-01'});
   const canonical=evaluate(p,{model:scenario,rule,modelApproved:true,ruleApproved:true,testing:true});
   assert.equal(local.referenceId,canonical.rankId,`${d}/${sexCategory}/${bodyweight}/${load}${unit}/${reps}`);
  }
 }
});
