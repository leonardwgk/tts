import type { KingdomId, Scores } from '../types/game'

export const kingdoms: { id: KingdomId; name: string; color: string }[] = [
  { id: 'pekka', name: 'PEKKA', color: '#9333EA' },
  { id: 'golem', name: 'Golem', color: '#D97706' },
  { id: 'yeti', name: 'Yeti', color: '#0284C7' },
  { id: 'giant', name: 'Giant', color: '#DC2626' },
]

export const emptyScores = (): Scores => ({ pekka: 0, golem: 0, yeti: 0, giant: 0 })

export function rankedKingdoms(scores: Scores) {
  return kingdoms.map(kingdom => ({ ...kingdom, score: scores[kingdom.id] }))
    .sort((a, b) => b.score - a.score)
}
