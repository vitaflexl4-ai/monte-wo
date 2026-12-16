const RESULT_STATUSES = new Set(["draft", "ineligible", "unranked", "verification-required", "provisional", "verified", "scenario"]);

function normalizeD1RankProfile(value, disciplineIds, rankIds) {
  if (!value || !Array.isArray(value.disciplines) || !Array.isArray(disciplineIds) || !disciplineIds.length || !Array.isArray(rankIds)) {
    throw new Error("The rank service returned an incomplete profile. Nothing was shown as a rank.");
  }
  if (value.disciplines.length !== disciplineIds.length || new Set(disciplineIds).size !== disciplineIds.length) {
    throw new Error("The rank service did not return all four disciplines. Nothing was shown as a rank.");
  }
  const sources = new Map();
  for (const item of value.disciplines) {
    if (!item || typeof item.discipline !== "string" || sources.has(item.discipline)) {
      throw new Error("The rank service returned duplicate or invalid disciplines. Nothing was shown as a rank.");
    }
    sources.set(item.discipline, item);
  }
  const allowedRankIds = new Set(rankIds.filter((id) => typeof id === "string"));
  const cards = {};
  for (const discipline of disciplineIds) {
    const source = sources.get(discipline);
    if (!source) throw new Error("The rank service did not return all four disciplines. Nothing was shown as a rank.");
    const approved = source.modelApproved === true && source.ruleApproved === true;
    const allowedRankId = (result) => approved && typeof result?.rankId === "string" && allowedRankIds.has(result.rankId) ? result.rankId : null;
    const status = source.latestAssessment?.status;
    cards[discipline] = {
      approved,
      verifiedRankId: allowedRankId(source.verified),
      provisionalRankId: allowedRankId(source.provisional),
      pending: approved && !!source.pending && typeof source.pending === "object",
      latestStatus: typeof status === "string" && RESULT_STATUSES.has(status) ? status : null,
    };
  }
  const normalized = Object.values(cards);
  return {
    cards,
    approvedCount: normalized.filter((card) => card.approved).length,
    verifiedCount: normalized.filter((card) => card.verifiedRankId).length,
    provisionalCount: normalized.filter((card) => card.provisionalRankId).length,
  };
}

module.exports = { normalizeD1RankProfile };
