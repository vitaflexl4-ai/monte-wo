export type D1DisciplineRank = {
  approved: boolean;
  verifiedRankId: string | null;
  provisionalRankId: string | null;
  pending: boolean;
  latestStatus: string | null;
};
export type D1RankProfile = {
  cards: Record<string, D1DisciplineRank>;
  approvedCount: number;
  verifiedCount: number;
  provisionalCount: number;
};
export function normalizeD1RankProfile(value: unknown, disciplineIds: readonly string[], rankIds: readonly string[]): D1RankProfile;
