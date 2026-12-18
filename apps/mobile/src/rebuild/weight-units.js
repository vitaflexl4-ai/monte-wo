// Workout records always use kilograms, regardless of the entry unit.
const LB_PER_KG = 2.2046226218;
function fromKg(kg, unit) { return unit === 'lb' ? kg * LB_PER_KG : kg; }
function toKg(weight, unit) { return unit === 'lb' ? weight / LB_PER_KG : weight; }
function formatWeight(kg, unit) {
  const value = Math.round((fromKg(kg, unit) + Number.EPSILON) * 100) / 100;
  return `${Object.is(value, -0) ? 0 : value} ${unit}`;
}
module.exports = { fromKg, toKg, formatWeight };
