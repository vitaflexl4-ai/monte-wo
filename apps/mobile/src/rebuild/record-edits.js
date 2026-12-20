const { normalizeNutritionInput, isValidWaterAmount, normalizeWorkoutLogs } = require('./model.js');
function replace(records, id, update) {
  if (!records.some(item => item.id === id)) throw new Error('This record is no longer available.');
  return records.map(item => item.id === id ? update(item) : item);
}
function remove(records, id) {
  if (!records.some(item => item.id === id)) throw new Error('This record is no longer available.');
  return records.filter(item => item.id !== id);
}
function editMeal(records, id, input) {
  const normalized = normalizeNutritionInput(input);
  if (!normalized) throw new Error('Enter a name and valid nutrition estimates (calories 0–5000, macros 0–500 g).');
  // Values edited manually are no longer attributable to the original provider's serving.
  return replace(records, id, item => ({ id: item.id, loggedAt: item.loggedAt, ...normalized, source: 'Manually edited', basis: 'User-entered values' }));
}
function editWater(records, id, amount) {
  if (!isValidWaterAmount(amount)) throw new Error('Water amount must be between 50 and 2,000 mL.');
  return replace(records, id, item => ({ ...item, milliliters: amount }));
}
function editSession(records, id, name, logs) {
  const clean = typeof name === 'string' ? name.trim() : '';
  const normalized = normalizeWorkoutLogs(logs);
  if (!clean || clean.length > 80 || !normalized || !normalized.some(log => log.sets.length)) throw new Error('Enter a name (up to 80 characters) and at least one valid set.');
  return replace(records, id, item => ({ ...item, name: clean, logs: normalized }));
}
module.exports = { editMeal, editWater, editSession, remove };
