const { normalizeRoutineInput } = require('./model.js');
function changeCustomRoutine(routines, id, name, exercises) {
  const index = routines.findIndex((routine) => routine.id === id);
  if (index < 0 || routines[index].source !== 'custom') throw new Error('That custom routine is no longer available.');
  const normalized = normalizeRoutineInput(name, exercises);
  if (!normalized) throw new Error('Use a routine name and 1–20 unique movement names (64 characters max each).');
  return routines.map((routine, i) => {
    if (i !== index) return routine;
    const sameMovements = JSON.stringify(routine.exercises) === JSON.stringify(normalized.exercises);
    return { ...routine, ...normalized, prescriptions: sameMovements ? routine.prescriptions : undefined };
  });
}
function deleteCustomRoutine(routines, id) {
  const found = routines.find((routine) => routine.id === id);
  if (!found || found.source !== 'custom') throw new Error('That custom routine is no longer available.');
  return routines.filter((routine) => routine.id !== id);
}
module.exports = { changeCustomRoutine, deleteCustomRoutine };
