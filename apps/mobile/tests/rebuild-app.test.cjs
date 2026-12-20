const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { countThisWeek, summarizeTrainingSnapshot, estimateOneRepMax, localDateKey, summarizeNutrition, sumWater, normalizeNutritionInput, isValidWaterAmount, normalizeRoutineInput, normalizeWorkoutLogs, calendarGrid, summarizeMovementSets, bestLoggedEstimate, summarizeExerciseProgress } = require('../src/rebuild/model.js');
const { normalizeD1RankProfile } = require('../src/rebuild/rank-profile.js');
const { LIMITLESS_SPLIT, formatPrescription, routineForProgramDay } = require('../src/rebuild/limitless-split.js');
const { normalizeLocalFood, normalizeOpenFoodFacts, normalizeUsdaFood, searchNutritionFoods, requestNutritionEstimate } = require('../src/rebuild/nutrition-services.js');
const root = path.resolve(__dirname, '..');

test('MONTE workout estimate is bounded and never labels itself a rank', () => {
  assert.equal(estimateOneRepMax(60, 5), 70);
  assert.equal(estimateOneRepMax(42.5, 8), 53.8);
  for (const input of [[0, 5], [-10, 5], [60, 0], [60, 13], [60, 2.5], [Infinity, 3]]) {
    assert.equal(estimateOneRepMax(...input), null);
  }
});

test('manual nutrition logs validate user-entered values and summarize only the selected local day', () => {
  assert.deepEqual(normalizeNutritionInput({ name: '  Oatmeal  ', calories: 220, proteinG: 7.5, carbsG: 38, fatG: 4 }), { name: 'Oatmeal', calories: 220, proteinG: 7.5, carbsG: 38, fatG: 4 });
  for (const value of [
    { name: '', calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
    { name: 'Meal', calories: 5001, proteinG: 1, carbsG: 1, fatG: 1 },
    { name: 'Meal', calories: 20.5, proteinG: 1, carbsG: 1, fatG: 1 },
    { name: 'Meal', calories: 10, proteinG: -1, carbsG: 0, fatG: 0 },
    { name: 'Meal', calories: 10, proteinG: Infinity, carbsG: 0, fatG: 0 },
  ]) assert.equal(normalizeNutritionInput(value), null);

  const day = localDateKey(new Date(2026, 4, 10, 12));
  const entries = [
    { loggedAt: new Date(2026, 4, 10, 8).toISOString(), calories: 220, proteinG: 7.5, carbsG: 38, fatG: 4 },
    { loggedAt: new Date(2026, 4, 10, 19).toISOString(), calories: 500, proteinG: 25, carbsG: 50, fatG: 12.25 },
    { loggedAt: new Date(2026, 4, 9, 23).toISOString(), calories: 1000, proteinG: 20, carbsG: 80, fatG: 40 },
  ];
  assert.deepEqual(summarizeNutrition(entries, day), { calories: 720, proteinG: 32.5, carbsG: 88, fatG: 16.3, meals: 2 });
  assert.equal(localDateKey('not-a-date'), null);
  assert.deepEqual(normalizeNutritionInput({ name: 'Apple', calories: 52, proteinG: 0.3, carbsG: 14, fatG: 0.2, source: 'Open Food Facts', basis: 'per 100 g', sourceUrl: 'https://world.openfoodfacts.org/product/1' }), { name: 'Apple', calories: 52, proteinG: 0.3, carbsG: 14, fatG: 0.2, source: 'Open Food Facts', basis: 'per 100 g', sourceUrl: 'https://world.openfoodfacts.org/product/1' });
  assert.equal(normalizeNutritionInput({ name: 'Apple', calories: 52, proteinG: 0.3, carbsG: 14, fatG: 0.2, sourceUrl: 'javascript:alert(1)' }), null);
});

test('mobile food catalog stays byte-equivalent to the maintained MONTE WO food data', () => {
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, 'src/rebuild/nutrition-catalog.json'), 'utf8')), JSON.parse(fs.readFileSync(path.join(root, '../../content/nutrition/foods.json'), 'utf8')));
});

test('global food search normalizes source provenance and never requires a user credential', async () => {
  const localGriot = normalizeLocalFood({ id: 'griot', name: 'Griot (Fried Pork)', status: 'verified', serving: '100g', macros: { calories: 290, protein: 24, carbs: 0, fats: 21 } });
  assert.equal(localGriot.source, 'User-provided MONTE WO record');
  assert.match(localGriot.basis, /not independently verified/);
  const product = normalizeOpenFoodFacts({ code: '123', product_name: 'Apple drink', brands: 'Farm Co', nutriments: { 'energy-kcal_100g': 42, proteins_100g: 0.2, carbohydrates_100g: 10, fat_100g: 0.1 } });
  assert.equal(product.source, 'Open Food Facts');
  assert.equal(product.basis, 'per 100 g · source-reported');
  assert.equal(product.complete, true);
  assert.equal(normalizeOpenFoodFacts({ code: '1', product_name: 'Unknown food', nutriments: {} }).complete, false);
  const usda = normalizeUsdaFood({ fdcId: 4, description: 'Oats', foodNutrients: [{ nutrientName: 'Energy', value: 389, unitName: 'kcal' }, { nutrientName: 'Protein', value: 16.9, unitName: 'g' }, { nutrientName: 'Carbohydrate, by difference', value: 66.3, unitName: 'g' }, { nutrientName: 'Total lipid (fat)', value: 6.9, unitName: 'g' }] });
  assert.equal(usda.source, 'USDA FoodData Central');
  assert.equal(usda.complete, true);
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes('openfoodfacts')) return new Response(JSON.stringify({ products: [{ code: '123', product_name: 'Apple drink', nutriments: { 'energy-kcal_100g': 42, proteins_100g: 0.2, carbohydrates_100g: 10, fat_100g: 0.1 } }] }), { status: 200 });
    return new Response(JSON.stringify({ source: 'USDA FoodData Central', foods: [] }), { status: 200 });
  };
  const result = await searchNutritionFoods('  apple  ', 'https://example.test', fetcher);
  assert.equal(result.foods.length, 1);
  assert.deepEqual(result.sources, ['MONTE WO food records', 'Open Food Facts', 'USDA FoodData Central']);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((call) => call.options.credentials === 'omit'));
  assert.ok(calls.some((call) => call.url.startsWith('https://example.test/api/nutrition/foods?q=apple')));
});

test('text nutrition AI stays behind the server contract and fails honestly while unconfigured', async () => {
  let captured;
  const fetcher = async (url, options) => {
    captured = { url: String(url), options };
    return new Response(JSON.stringify({ error: 'nutrition-ai-not-configured', message: 'Text-based nutrition AI is not configured yet. Nothing was estimated or saved.' }), { status: 503 });
  };
  await assert.rejects(requestNutritionEstimate('Rice and chicken, one cup', 'https://example.test', fetcher), /not configured yet/);
  assert.equal(captured.url, 'https://example.test/api/nutrition/estimate');
  assert.equal(captured.options.credentials, 'omit');
  assert.equal(JSON.parse(captured.options.body).description, 'Rice and chicken, one cup');
  await assert.rejects(requestNutritionEstimate('x', 'https://example.test', fetcher), /3–500 characters/);
});

test('manual water entries enforce sensible input bounds and sum by local day', () => {
  assert.equal(isValidWaterAmount(250), true);
  for (const amount of [0, -100, 25, 2001, 250.5, NaN]) assert.equal(isValidWaterAmount(amount), false);
  const day = localDateKey(new Date(2026, 4, 10, 12));
  const entries = [
    { loggedAt: new Date(2026, 4, 10, 8).toISOString(), milliliters: 250 },
    { loggedAt: new Date(2026, 4, 10, 14).toISOString(), milliliters: 500 },
    { loggedAt: new Date(2026, 4, 9, 23).toISOString(), milliliters: 1000 },
  ];
  assert.equal(sumWater(entries, day), 750);
});

test('custom routines preserve the exact user movement list and reject duplicates or oversized input', () => {
  assert.deepEqual(normalizeRoutineInput('  Upper body  ', [' Bench Press ', 'Seated Row', 'Pull-up']), { name: 'Upper body', exercises: ['Bench Press', 'Seated Row', 'Pull-up'] });
  for (const [name, exercises] of [
    ['', ['Squat']],
    ['Routine', []],
    ['Routine', ['Squat', ' squat ']],
    ['Routine', Array.from({ length: 21 }, (_, i) => `Move ${i}`)],
    ['Routine', ['x'.repeat(65)]],
  ]) assert.equal(normalizeRoutineInput(name, exercises), null);
});

test('workout logs retain per-set weight and reps, and migrate legacy aggregate records without data loss', () => {
  const modern = normalizeWorkoutLogs([
    { exercise: 'Bench Press', sets: [{ reps: 8, loadKg: 60 }, { reps: 6, loadKg: 65.25 }] },
    { exercise: 'Push-up', sets: [] },
  ]);
  assert.deepEqual(modern, [
    { exercise: 'Bench Press', sets: [{ reps: 8, loadKg: 60 }, { reps: 6, loadKg: 65.25 }] },
    { exercise: 'Push-up', sets: [] },
  ]);
  assert.deepEqual(normalizeWorkoutLogs([{ exercise: 'Squat', sets: 3, reps: 5, loadKg: 80 }]), [
    { exercise: 'Squat', sets: [{ reps: 5, loadKg: 80 }, { reps: 5, loadKg: 80 }, { reps: 5, loadKg: 80 }] },
  ]);
  for (const value of [
    [{ exercise: 'Bench', sets: [{ reps: 0, loadKg: 50 }] }],
    [{ exercise: 'Bench', sets: [{ reps: 8, loadKg: -1 }] }],
    [{ exercise: 'Bench', sets: Array.from({ length: 21 }, () => ({ reps: 8, loadKg: 10 })) }],
    [{ exercise: 'Bench', sets: 3, reps: 8, loadKg: Infinity }],
  ]) assert.equal(normalizeWorkoutLogs(value), null);
});

test('training calendar generates correctly aligned real dates, including leap February', () => {
  const leap = calendarGrid(2024, 1);
  assert.equal(leap.length, 35);
  assert.deepEqual(leap.slice(0, 4), [null, null, null, '2024-02-01']);
  assert.equal(leap[31], '2024-02-29');
  assert.ok(leap.slice(32).every((day) => day === null));
  assert.equal(calendarGrid(2021, 1).filter(Boolean).length, 28);
});

test('weekly movement snapshot counts only real logged sets and labels unrecognized movements separately', () => {
  const now = Date.parse('2026-05-10T12:00:00.000Z');
  const day = new Date(now); day.setDate(day.getDate() - 1);
  const old = new Date(now); old.setDate(old.getDate() - 8);
  const catalog = [
    { name: 'Bench Press', group: 'Chest', aliases: ['Barbell Bench'] },
    { name: 'Seated Cable Row', group: 'Back', aliases: [] },
  ];
  const summary = summarizeMovementSets([
    { completedAt: new Date(now - 60_000).toISOString(), logs: [{ exercise: 'Bench Press', sets: [{}, {}, {}] }, { exercise: 'Novel Lift', sets: [{}, {}] }] },
    { completedAt: day.toISOString(), logs: [{ exercise: 'Barbell Bench', sets: 2 }, { exercise: 'Seated Cable Row', sets: [{}, {}, {}] }] },
    { completedAt: old.toISOString(), logs: [{ exercise: 'Bench Press', sets: [{}, {}, {}, {}] }] },
    { completedAt: new Date(now + 60_000).toISOString(), logs: [{ exercise: 'Bench Press', sets: [{}, {}] }] },
  ], catalog, now);
  assert.deepEqual(summary, { counts: { Arms: 0, Back: 3, Chest: 5, Core: 0, Legs: 0, Shoulders: 0, Cardio: 0, Other: 2 }, totalSets: 10, unmappedSets: 2, sessionCount: 2 });
});

test('Limitless Split is free for now, preserves the supplied six-day schedule, and carries set guides into workout sessions', () => {
  assert.equal(LIMITLESS_SPLIT.title, 'The Limitless Split');
  assert.equal(LIMITLESS_SPLIT.availability, 'Free for now');
  assert.equal(LIMITLESS_SPLIT.days.length, 6);
  assert.equal(LIMITLESS_SPLIT.restDay.number, 7);
  assert.deepEqual(LIMITLESS_SPLIT.days.map((day) => day.exercises.length), [6, 6, 5, 6, 6, 5]);
  assert.equal(LIMITLESS_SPLIT.days[0].exercises[0].name, 'Flat Barbell Bench Press');
  assert.equal(formatPrescription(LIMITLESS_SPLIT.days[0].exercises[0].targets), '5 sets · 10 / 8 / 6 / 4 / 2');
  assert.equal(formatPrescription(LIMITLESS_SPLIT.days[2].exercises[1].targets), '4 × 10–12');
  assert.equal(LIMITLESS_SPLIT.days[0].exercises.find((exercise) => exercise.name === 'Weighted Dips').note, 'Weighted if possible.');
  assert.equal(LIMITLESS_SPLIT.days[5].exercises.find((exercise) => exercise.name === 'Walking Lunges').targets[0].min, 20);
  assert.equal(routineForProgramDay(7), null);
  const dayTwo = routineForProgramDay(2);
  assert.equal(dayTwo.name, 'Day 2 · Pull (Back + Biceps)');
  assert.deepEqual(dayTwo.exercises, LIMITLESS_SPLIT.days[1].exercises.map((exercise) => exercise.name));
  assert.deepEqual(dayTwo.prescriptions[0].targets.map((target) => target.min), [10, 8, 6, 4, 2]);
  const screens = fs.readFileSync(path.join(root, 'src/rebuild/screens.tsx'), 'utf8');
  assert.match(screens, /\["Tracker", "My Plan", "Programs", "History"\]/);
  assert.match(screens, /FREE FOR NOW · NO PAYWALL/);
  assert.match(screens, /Program guide/);
});

test('progress review compares each movement against its previous exposure using transparent Epley estimates', () => {
  const sessions = [
    { completedAt: '2026-05-15T12:00:00.000Z', logs: [{ exercise: 'Bench Press', sets: [{ reps: 5, loadKg: 60 }] }] },
    { completedAt: '2026-05-01T12:00:00.000Z', logs: [{ exercise: 'Bench Press', sets: [{ reps: 5, loadKg: 60 }, { reps: 8, loadKg: 55 }] }, { exercise: 'Curl', sets: [{ reps: 8, loadKg: 10 }] }] },
    { completedAt: '2026-05-08T12:00:00.000Z', logs: [{ exercise: ' bench press ', sets: [{ reps: 5, loadKg: 62.5 }, { reps: 15, loadKg: 90 }] }] },
    { completedAt: 'invalid', logs: [{ exercise: 'Bench Press', sets: [{ reps: 5, loadKg: 500 }] }] },
  ];
  const progress = summarizeExerciseProgress(sessions);
  const bench = progress.find((item) => item.exercise.toLowerCase() === 'bench press');
  assert.equal(bench.exposures.length, 3);
  assert.deepEqual(bench.previous, { exercise: 'bench press', completedAt: '2026-05-08T12:00:00.000Z', loadKg: 62.5, reps: 5, estimateKg: 72.9 });
  assert.equal(bench.latest.estimateKg, 70);
  assert.equal(bench.changeKg, -2.9);
  assert.equal(bench.trend, 'down');
  assert.equal(progress.find((item) => item.exercise === 'Curl').trend, 'first');
  assert.ok(progress.every((item) => item.exposures.length <= 6));
});

test('personal discipline estimates use matching real logged sets and stay separate from rank awards', () => {
  const sessions = [
    { completedAt: '2026-05-01T12:00:00.000Z', logs: [{ exercise: 'Squat', sets: [{ reps: 5, loadKg: 80 }] }] },
    { completedAt: '2026-05-02T12:00:00.000Z', logs: [{ exercise: 'Back Squat', sets: [{ reps: 3, loadKg: 100 }] }] },
    { completedAt: '2026-05-03T12:00:00.000Z', logs: [{ exercise: 'Biceps Curl', sets: [{ reps: 8, loadKg: 20 }] }] },
  ];
  assert.deepEqual(bestLoggedEstimate(sessions, ['Squat', 'Back Squat']), { estimateKg: 110, loadKg: 100, reps: 3, completedAt: '2026-05-02T12:00:00.000Z' });
  assert.equal(bestLoggedEstimate(sessions, ['Deadlift']), null);
});

test('weekly count includes the prior six calendar days and excludes future or malformed entries', () => {
  const now = Date.parse('2026-06-01T12:00:00.000Z');
  const sessions = [
    { completedAt: '2026-06-01T10:00:00.000Z' },
    { completedAt: '2026-05-26T12:00:00.000Z' },
    { completedAt: '2026-05-25T23:59:59.000Z' },
    { completedAt: '2026-06-02T00:00:00.000Z' },
    { completedAt: 'not-a-date' },
  ];
  assert.equal(countThisWeek(sessions, now), 2);
});

test('D1 rank cards accept only published, whitelisted rank results and keep verification states distinct', () => {
  const disciplineIds = ['squat', 'bench', 'deadlift', 'curl'];
  const rankIds = ['debitan', 'bati', 'solid', 'fo', 'avanse', 'met', 'chanpyon', 'titan', 'lejand'];
  const disciplines = [
    { discipline: 'squat', modelApproved: true, ruleApproved: true, verified: { rankId: 'solid' }, provisional: { rankId: 'fo' } },
    { discipline: 'bench', modelApproved: false, ruleApproved: true, verified: { rankId: 'titan' }, provisional: null },
    { discipline: 'deadlift', modelApproved: true, ruleApproved: true, verified: null, provisional: null, pending: { verificationRequired: true }, latestAssessment: { status: 'verification-required' } },
    { discipline: 'curl', modelApproved: true, ruleApproved: true, verified: { rankId: 'made-up-rank' }, provisional: null, latestAssessment: { status: 'unrecognized' } },
  ];
  const profile = normalizeD1RankProfile({ disciplines }, disciplineIds, rankIds);
  assert.equal(profile.approvedCount, 3);
  assert.equal(profile.verifiedCount, 1);
  assert.equal(profile.provisionalCount, 1);
  assert.equal(profile.cards.squat.verifiedRankId, 'solid');
  assert.equal(profile.cards.squat.provisionalRankId, 'fo');
  assert.equal(profile.cards.bench.verifiedRankId, null, 'unpublished standards never produce a visible rank');
  assert.equal(profile.cards.deadlift.pending, true);
  assert.equal(profile.cards.deadlift.latestStatus, 'verification-required');
  assert.equal(profile.cards.curl.verifiedRankId, null, 'unknown rank ids are rejected');
  assert.equal(profile.cards.curl.latestStatus, null, 'unknown statuses are ignored');
  assert.throws(() => normalizeD1RankProfile({ disciplines: disciplines.slice(1) }, disciplineIds, rankIds), /all four disciplines/);
  assert.throws(() => normalizeD1RankProfile({ disciplines: [...disciplines, disciplines[0]] }, disciplineIds, rankIds), /all four disciplines/);
});

test('personal training snapshot counts real sessions and sets, orders recent work, and excludes future or invalid dates', () => {
  const now = Date.parse('2026-06-01T12:00:00.000Z');
  const newest = { id: 'new', name: 'Push day', completedAt: '2026-06-01T10:00:00.000Z', logs: [{ exercise: 'Bench Press', sets: [{}, {}] }] };
  const recent = { id: 'recent', name: 'Pull day', completedAt: '2026-05-28T10:00:00.000Z', logs: [{ exercise: 'Row', sets: [{}, {}, {}] }] };
  const older = { id: 'older', name: 'Leg day', completedAt: '2026-05-24T10:00:00.000Z', logs: [{ exercise: 'Squat', sets: 2 }] };
  const snapshot = summarizeTrainingSnapshot([
    recent,
    { id: 'future', completedAt: '2026-06-02T10:00:00.000Z', logs: [{ exercise: 'Press', sets: [{}] }] },
    older,
    { id: 'bad', completedAt: 'not-a-date', logs: [{ exercise: 'Press', sets: [{}] }] },
    newest,
  ], now);
  assert.equal(snapshot.totalSessions, 3);
  assert.equal(snapshot.totalSets, 7);
  assert.equal(snapshot.sessionsThisWeek, 2);
  assert.equal(snapshot.setsThisWeek, 5);
  assert.equal(snapshot.trainingDaysThisWeek, 2);
  assert.equal(snapshot.latestSession, newest);
  assert.deepEqual(snapshot.recentSessions.map(({ session }) => session.id), ['new', 'recent', 'older']);
  assert.deepEqual(summarizeTrainingSnapshot([], now), {
    totalSessions: 0, totalSets: 0, sessionsThisWeek: 0, setsThisWeek: 0, trainingDaysThisWeek: 0, latestSession: null, recentSessions: [],
  });
});

test('Black Steel + Volt theme matches MONTE WO branding and meets contrast for key text actions', () => {
  const theme = fs.readFileSync(path.join(root, 'src/theme.ts'), 'utf8');
  const tokens = Object.fromEntries([...theme.matchAll(/([A-Za-z]+):\s*"(#[0-9A-Fa-f]{6})"/g)].map((match) => [match[1], match[2]]));
  const luminance = (hex) => {
    const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const contrast = (foreground, background) => {
    const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    return (values[0] + 0.05) / (values[1] + 0.05);
  };
  assert.equal(tokens.ink, '#0A0A0C');
  assert.equal(tokens.accent, '#CDFF4F');
  assert.equal(tokens.brandRed, '#E32636');
  assert.ok(contrast(tokens.accent, tokens.ink) >= 4.5);
  assert.ok(contrast(tokens.accentText, tokens.inkCardAlt) >= 4.5);
  assert.ok(contrast(tokens.accentInk, tokens.accentStrong) >= 4.5);
  assert.ok(contrast(tokens.brandRedText, tokens.ink) >= 4.5);
  const ui = fs.readFileSync(path.join(root, 'src/rebuild/ui.tsx'), 'utf8');
  assert.match(ui, /surface: P\.inkCard/);
  assert.match(ui, /bg: P\.accentStrong, border: P\.accentStrong, text: P\.accentInk/);
  assert.doesNotMatch(ui, /purple/i);
  const screens = fs.readFileSync(path.join(root, 'src/rebuild/screens.tsx'), 'utf8');
  assert.doesNotMatch(screens, /R\.purple|tone="purple"/);
});

test('new app has the six requested real-product sections and keeps social data honest', () => {
  const tabs = fs.readFileSync(path.join(root, 'src/app/(tabs)/_layout.tsx'), 'utf8');
  assert.match(tabs, /brand-emblem\.webp/);
  for (const name of ['workout', 'index', 'ranks', 'nutrition', 'friends', 'profile']) {
    assert.match(tabs, new RegExp(`<Tabs\\.Screen name="${name}"`));
  }
  const screens = fs.readFileSync(path.join(root, 'src/rebuild/screens.tsx'), 'utf8');
  const home = fs.readFileSync(path.join(root, 'src/rebuild/home.tsx'), 'utf8');
  assert.match(screens, /source=\{view === "f" \? figureFront : figureBack\}/);
  assert.match(home, /LIFT\. RANK\. CLIMB HIGH\./);
  assert.match(home, /Sessions · last 7 days/);
  assert.match(screens, /A product of VitaFlex/);
  assert.match(screens, /WeeklyMovementMap/);
  assert.match(screens, /Recent workouts/);
  assert.match(screens, /summarizeTrainingSnapshot\(data\.sessions\)/);
  assert.match(screens, /Personal progress/);
  assert.match(screens, /Today’s nutrition log/);
  assert.match(screens, /D1 rank profile/);
  assert.match(screens, /normalizeD1RankProfile/);
  assert.match(screens, /requestMobileApi\("\/strength\/me"\)/);
  assert.match(screens, /SELF-REPORTED · NOT VERIFIED/);
  assert.match(screens, /not official or verified/);
  assert.match(screens, /No fake followers, social posts, or activity feed/);
  assert.match(screens, /not an official result/);
  const state = fs.readFileSync(path.join(root, 'src/rebuild/state.tsx'), 'utf8');
  assert.match(state, /addMeal:/);
  assert.match(state, /addWater:/);
  assert.match(state, /Saved on this device/);
  assert.match(screens, /Nutrition · this device/);
  assert.match(screens, /Search foods/);
  assert.match(screens, /Open Food Facts/);
  assert.match(screens, /USDA FoodData Central/);
  assert.match(screens, /Describe a meal · AI estimate/);
  assert.match(screens, /AI SERVICE NOT CONFIGURED/);
  assert.match(screens, /FOOD SEARCH SHARES QUERY WITH PROVIDERS/);
  assert.match(screens, /TRAINING MEMORIES/);
  assert.match(screens, /Movement balance/);
  assert.match(screens, /not muscle activation or rank/);
  assert.match(screens, /computeMuscleGroups\(data\.sessions, movementCatalog\)/);
  assert.match(screens, /items=\{\["Front", "Back", "Both"\]\}/);
  assert.match(screens, /Toggle the front, back, or combined figures/);
  assert.match(screens, /Training estimate/);
});

test('one-tap swap offers same-pattern substitutes and carries logged sets over', () => {
  const { swapCandidates } = require('../src/rebuild/model.js');
  const catalog = [
    { name: 'Bench Press', group: 'Chest', aliases: ['flat bench'] },
    { name: 'Push-up', group: 'chest', aliases: [] },
    { name: 'Incline Press', group: 'Chest', aliases: [] },
    { name: 'Seated Cable Row', group: 'Back', aliases: [] },
  ];
  // Same group regardless of casing; current movement and everything already in the session are excluded.
  assert.deepEqual(swapCandidates(catalog, 'Bench Press', ['Bench Press']), ['Push-up', 'Incline Press']);
  // Aliases resolve to the catalog entry's pattern.
  assert.deepEqual(swapCandidates(catalog, 'flat bench', ['Bench Press', 'Push-up']), ['Incline Press']);
  // Known pattern but every substitute is taken: honest empty list, not null.
  assert.deepEqual(swapCandidates(catalog, 'Bench Press', ['Bench Press', 'Push-up', 'Incline Press']), []);
  // No catalog pattern: nothing honest to suggest.
  assert.equal(swapCandidates(catalog, 'Mystery Move', []), null);
  // Deduplicates repeated catalog names case-insensitively.
  const withDupes = catalog.concat([{ name: 'push-up', group: 'chest', aliases: [] }]);
  assert.deepEqual(swapCandidates(withDupes, 'Bench Press', ['Bench Press']), ['Push-up', 'Incline Press']);

  const screens = fs.readFileSync(path.join(root, 'src/rebuild/screens.tsx'), 'utf8');
  assert.match(screens, /accessibilityLabel=\{`Swap \$\{log\.exercise\}`\}/);
  assert.match(screens, /swapCandidates\(movementCatalog, logs\[swapIndex\]\?\.exercise/);
  assert.match(screens, /your logged sets carry over to the new movement/);
  assert.match(screens, /No sets logged yet\./);
  assert.match(screens, /updateActiveLogs\(logs\)/);
  const state = fs.readFileSync(path.join(root, 'src/rebuild/state.tsx'), 'utf8');
  assert.match(state, /function swapExercise\(from: string, to: string\)/);
  assert.match(state, /logs: \(chosen\.exercises \|\| \[\]\)\.map\(\(exercise\) => \(\{ exercise, sets: \[\] \}\)\)/);
  assert.match(state, /updateActiveLogs: \(logs: SetLog\[\]\) => void/);
  const layout = fs.readFileSync(path.join(root, 'src/app/(tabs)/_layout.tsx'), 'utf8');
  assert.match(layout, /if \(!active\) startWorkout\(\)/);
});

test('signup onboarding: confirmation step, make-it-yours, and an explicit first backup', () => {
  const state = fs.readFileSync(path.join(root, 'src/rebuild/state.tsx'), 'utf8');
  assert.match(state, /createAccount: \(email: string, password: string\) => Promise<\{ confirmationRequired: boolean \}>/);
  assert.match(state, /return \{ confirmationRequired: true \}/);
  assert.match(state, /Open the confirmation email first, then sign in\./);
  const screens = fs.readFileSync(path.join(root, 'src/rebuild/screens.tsx'), 'utf8');
  assert.match(screens, /CONFIRM YOUR EMAIL/);
  assert.match(screens, /I've confirmed — sign in/);
  assert.match(screens, /Make it yours/);
  assert.match(screens, /Your first backup/);
  assert.match(screens, /Nothing uploads until you choose — not even now/);
  assert.match(screens, /onboardingStore\.seen\(\)/);
  assert.match(screens, /finishOnboarding\(true\)/);
  const store = fs.readFileSync(path.join(root, 'src/session-store.ts'), 'utf8');
  assert.match(store, /montewo\.onboarding\.v1/);
  assert.match(store, /never part of AppData and never synced/);
  // Onboarding never uploads on its own: syncAccountData runs only from the two explicit
  // buttons (profile Sync row and the "Back up now" choice), never from an effect.
  const syncCalls = screens.match(/\bsyncAccountData\b/g) || [];
  assert.equal(syncCalls.length, 3);
});

test('workout weight units convert without changing stored kg', () => {
  const { fromKg, toKg, formatWeight } = require('../src/rebuild/weight-units.js');
  assert.equal(fromKg(100, 'kg'), 100);
  assert.equal(toKg(100, 'kg'), 100);
  assert.ok(Math.abs(fromKg(100, 'lb') - 220.46226218) < 1e-8);
  assert.ok(Math.abs(toKg(fromKg(137.5, 'lb'), 'lb') - 137.5) < 1e-10);
  assert.equal(formatWeight(100, 'lb'), '220.46 lb');
  assert.equal(formatWeight(100, 'kg'), '100 kg');
  assert.equal(formatWeight(-5, 'lb'), '-11.02 lb');
});

test('dark theme selection is device-local and applies to the app shell', () => {
  const state = fs.readFileSync(path.join(root, 'src/rebuild/state.tsx'), 'utf8');
  const ui = fs.readFileSync(path.join(root, 'src/rebuild/ui.tsx'), 'utf8');
  const tabs = fs.readFileSync(path.join(root, 'src/app/(tabs)/_layout.tsx'), 'utf8');
  const screens = fs.readFileSync(path.join(root, 'src/rebuild/screens.tsx'), 'utf8');
  assert.match(state, /theme: parsed\.theme === "midnight" \? "midnight" : "steel"/);
  assert.match(state, /function updateTheme/);
  assert.match(ui, /data\.theme === "midnight"/);
  assert.match(tabs, /const R = useColors\(\)/);
  assert.match(screens, /updateTheme\("midnight"\)/);
});
