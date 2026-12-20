// A discipline points to a relevant region; it is not a separate muscle rank.
const DIAGRAM_DISCIPLINES = [
  { id: 'curl', discipline: 'Biceps Curl', region: 'Arms', color: '#b882ff' },
  { id: 'bench', discipline: 'Bench Press', region: 'Chest', color: '#65caff' },
  { id: 'squat', discipline: 'Squat', region: 'Legs', color: '#f5b16d' },
  { id: 'deadlift', discipline: 'Deadlift', region: 'Posterior chain', color: '#79c8d8' },
];
function diagramCards(profile, ranks) {
  const names = new Map((ranks || []).map((rank) => [rank.id, rank.name]));
  return DIAGRAM_DISCIPLINES.map((item, index) => {
    const card = profile?.cards?.[item.id];
    // Never infer a rank from workout volume or from an unpublished standard.
    const verified = card?.approved && names.get(card.verifiedRankId) || null;
    const provisional = card?.approved && names.get(card.provisionalRankId) || null;
    const pending = !!card?.approved && (card.pending || card.latestStatus === 'verification-required');
    return { ...item, number: index + 1, verified, provisional, pending,
      state: verified || provisional ? 'ranked' : pending ? 'review' : card && !card.approved ? 'draft' : 'unranked' };
  });
}
module.exports = { DIAGRAM_DISCIPLINES, diagramCards };
