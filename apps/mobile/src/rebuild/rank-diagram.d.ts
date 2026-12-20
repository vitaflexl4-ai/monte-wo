import type { D1RankProfile } from './rank-profile.js';
export type DiagramCard = { id: string; discipline: string; region: string; color: string; number: number; verified: string | null; provisional: string | null; pending: boolean; state: 'ranked' | 'review' | 'draft' | 'unranked' };
export const DIAGRAM_DISCIPLINES: { id: string; discipline: string; region: string; color: string }[];
export function diagramCards(profile: D1RankProfile | null, ranks: { id: string; name: string }[]): DiagramCard[];
