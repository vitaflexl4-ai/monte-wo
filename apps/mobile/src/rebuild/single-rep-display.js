// Read-only presentation selection: training sets and assessments remain independent records.
const { bestLoggedEstimate } = require('./model.js');

function singleRepDisplay(sessions, performances, discipline, exerciseNames) {
  let training = null;
  for (const session of sessions || []) {
    for (const log of session.logs || []) {
      const singleLog = { ...log, sets: (log.sets || []).filter(set => set.reps === 1) };
      const result = bestLoggedEstimate([{ completedAt: session.completedAt, logs: [singleLog] }], exerciseNames);
      if (result && (!training || result.estimateKg > training.estimateKg)) {
        training = { ...result, exercise: log.exercise };
      }
    }
  }
  const assessment = (performances || [])
    .filter(record => record.data.discipline === discipline && record.data.reps === 1 && record.data.resultType === 'tested')
    .slice().sort((a, b) => b.data.performedOn.localeCompare(a.data.performedOn) || b.createdAt.localeCompare(a.createdAt))[0] || null;
  return { training, assessment };
}
module.exports = { singleRepDisplay };
