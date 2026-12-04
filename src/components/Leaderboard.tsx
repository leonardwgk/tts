import { Crown, Shield, Trophy } from 'lucide-react'
import type { CSSProperties } from 'react'
import { rankedKingdoms } from '../data/kingdoms'
import type { Scores } from '../types/game'
import { formatPoints } from '../utils/format'

export function Leaderboard({ scores }: { scores: Scores }) {
  return (
    <section className="side-panel standings" aria-labelledby="standings-title">
      <h2 className="section-label" id="standings-title"><Trophy size={15} /> Klasemen Sementara</h2>
      <ol>
        {rankedKingdoms(scores).map((kingdom, index) => (
          <li key={kingdom.id} className="standing" style={{ '--kingdom': kingdom.color } as CSSProperties}>
            <span className={`rank${index === 0 ? ' rank-first' : ''}`}>J{index + 1}</span>
            <span className="standing-icon"><Shield size={17} aria-hidden="true" fill="currentColor" /></span>
            <strong className="standing-name">{kingdom.name}</strong>
            {index === 0 && <Crown size={15} className="standing-crown" aria-hidden="true" />}
            <span className="points">{formatPoints(kingdom.score)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
