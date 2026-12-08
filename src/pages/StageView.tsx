import confetti from 'canvas-confetti'
import { Check, Clock3, ListOrdered, Trophy, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Brand } from '../components/Brand'
import { CrosswordGrid } from '../components/CrosswordGrid'
import { Leaderboard } from '../components/Leaderboard'
import { useCountdown, useGame } from '../context/GameContext'
import { kingdoms } from '../data/kingdoms'
import type { Direction, StageCue } from '../types/game'
import { directionLabel } from '../utils/crosswordGenerator'
import { formatTimer } from '../utils/format'

const directions: Direction[] = ['across', 'down']
const cueDuration = { tetot: 2000, victory: 5200 }

function StageOverlay({ cue }: { cue: StageCue | null }) {
  const [dismissed, setDismissed] = useState<string | null>(null)

  const id = cue?.id
  const kind = cue?.kind
  const at = cue?.at

  useEffect(() => {
    if (!id || !kind || at === undefined) return
    const remaining = at + cueDuration[kind] - Date.now()
    if (remaining <= 0) return
    const dismissal = window.setTimeout(() => setDismissed(id), remaining)
    let secondBurst: number | undefined
    if (kind === 'victory' && remaining > 4000) {
      const colors = ['#f59e0b', '#fef3c7', '#fbbf24', '#a78bfa', '#38bdf8']
      void confetti({ particleCount: 95, spread: 100, origin: { x: 0.25, y: 0.62 }, angle: 65, colors, zIndex: 40, disableForReducedMotion: true })
      secondBurst = window.setTimeout(() => {
        void confetti({ particleCount: 105, spread: 105, origin: { x: 0.75, y: 0.63 }, angle: 115, colors, zIndex: 40, disableForReducedMotion: true })
      }, 220)
    }
    return () => {
      window.clearTimeout(dismissal)
      window.clearTimeout(secondBurst)
      if (kind === 'victory') confetti.reset()
    }
  }, [id, kind, at])

  if (!cue || cue.id === dismissed || cue.at + cueDuration[cue.kind] <= Date.now()) return null

  return cue.kind === 'tetot' ? (
    <div className="stage-overlay tetot-overlay" role="alert" key={cue.id}>
      <div className="stage-overlay-content"><X size={100} strokeWidth={2.7} aria-hidden="true" /><strong>SALAH!</strong></div>
    </div>
  ) : (
    <div className="stage-overlay victory-overlay" role="status" key={cue.id}>
      <div className="stage-overlay-content"><Trophy size={75} aria-hidden="true" /><span>JUARA 1</span><strong>{kingdoms.find(({ id }) => id === cue.winner)?.name}</strong></div>
    </div>
  )
}

export function StageView() {
  const { state } = useGame()
  const { puzzle, active, revealed, timer, scores, cue } = state
  const time = useCountdown(timer)
  const clue = puzzle.clues.find(({ id }) => id === active)
  const solved = puzzle.clues.filter(({ id }) => revealed[id] !== undefined).length
  const activeSolved = clue && revealed[clue.id] !== undefined
  const urgent = timer.endAt !== null && time <= 5000

  return (
    <main className="stage">
      <section className="stage-board" aria-labelledby="board-title">
        <header className="stage-board-header">
          <h1 id="board-title">{puzzle.source.title}</h1>
          <p className="board-progress"><strong>{solved}</strong> / {puzzle.clues.length} terjawab</p>
        </header>

        <div className="stage-grid-frame">
          <CrosswordGrid key={`${puzzle.source.title}:${puzzle.source.seed}`} puzzle={puzzle} active={active} revealed={revealed} />
        </div>

        <div className={`clue-banner${clue ? ' clue-banner-active' : ''}`} aria-live="polite">
          {clue ? (
            <>
              <div className="clue-banner-number">{clue.number}</div>
              <div className="clue-banner-copy">
                <div className="eyebrow">{directionLabel[clue.direction]} <span>·</span> {clue.answer.length} Huruf {activeSolved && <span className="clue-checked"><Check size={14} /> Terjawab</span>}</div>
                <p>{clue.clue}</p>
                {activeSolved && clue.explanation && <div className="clue-explanation">{clue.explanation}</div>}
              </div>
            </>
          ) : (
            <div className="clue-banner-copy"><p>Menunggu soal</p></div>
          )}
        </div>
      </section>

      <aside className="stage-sidebar" aria-label="Informasi pertandingan">
        <div className="stage-brand"><Brand /></div>
        <section className={`side-panel timer-stage${urgent ? ' timer-urgent' : ''}`} aria-labelledby="timer-title">
          <h2 className="section-label" id="timer-title"><Clock3 size={15} /> Waktu Tersisa</h2>
          <div className="stage-time" role="timer">{formatTimer(time)}</div>
          <div className="timer-track" aria-hidden="true"><span style={{ width: `${Math.min(100, time / timer.durationMs * 100)}%` }} /></div>
        </section>

        <Leaderboard scores={scores} />

        <section className="side-panel clue-index" aria-labelledby="index-title">
          <h2 className="section-label" id="index-title"><ListOrdered size={16} /> Daftar Soal</h2>
          {directions.map(direction => (
            <div className="clue-index-row" key={direction}>
              <span>{directionLabel[direction]}</span>
              <div className="clue-index-numbers">
                {puzzle.clues.filter(clue => clue.direction === direction).map(entry => (
                  <span key={entry.id} aria-label={`${entry.number}${revealed[entry.id] !== undefined ? ', terjawab' : ''}`}
                    className={`clue-chip${entry.id === active ? ' selected' : ''}${revealed[entry.id] !== undefined ? ' solved' : ''}`}>{entry.number}</span>
                ))}
              </div>
            </div>
          ))}
        </section>
      </aside>
      <StageOverlay cue={cue} />
    </main>
  )
}
