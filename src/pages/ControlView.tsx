import {
  AudioLines, CircleAlert, CornerDownLeft, ExternalLink, Eye, EyeOff,
  Monitor, Pause, Play, RotateCcw, Shield, Square, Target, Volume2, X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { Brand } from '../components/Brand'
import { PuzzleEditor } from '../components/PuzzleEditor'
import { SoundSettings } from '../components/SoundSettings'
import { remainingTime, useCountdown, useGame } from '../context/GameContext'
import { emptyScores, kingdoms, rankedKingdoms } from '../data/kingdoms'
import { useSoundboard } from '../hooks/useSoundboard'
import type { Clue, Direction, KingdomId, Sound } from '../types/game'
import { directionLabel } from '../utils/crosswordGenerator'
import { formatPoints, formatTimer } from '../utils/format'
import { playEffect, playTimerSound, stopEffects, stopTimerSound, unlockAudio } from '../utils/soundEngine'
import { isCustomSound } from '../utils/soundLibrary'
import type { SoundFile } from '../utils/soundLibrary'

const presets = [
  { seconds: 10, label: '10 dtk', title: 'Rebutan' },
  { seconds: 60, label: '60 dtk', title: 'Soal utama' },
  { seconds: 1200, label: '20 mnt', title: 'Sprint' },
]
const directions: Direction[] = ['across', 'down']

function ScoreCard({ kingdom, score, rank, adjust }: {
  kingdom: typeof kingdoms[number]
  score: number
  rank: number
  adjust: (delta: number) => void
}) {
  const [custom, setCustom] = useState('')
  const delta = Number(custom)
  const canSubmit = custom.trim() !== '' && Number.isSafeInteger(delta) && delta !== 0 && Number.isSafeInteger(score + delta)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!canSubmit) return
    adjust(delta)
    setCustom('')
  }

  return (
    <article className="score-card" style={{ '--kingdom': kingdom.color } as CSSProperties}>
      <div className="score-card-header">
        <span className="kingdom-icon"><Shield size={17} fill="currentColor" aria-hidden="true" /></span>
        <h3>{kingdom.name}</h3>
        <span className="rank">J{rank}</span>
      </div>
      <div className="score-value">{formatPoints(score)} <span>poin</span></div>
      <div className="quick-scores">
        <button className="score-plus" type="button" title="Jawaban benar" aria-label={`${kingdom.name} tambah 40 poin`} onClick={() => adjust(40)}>+40</button>
        <button className="score-bonus" type="button" title="Bonus kata" aria-label={`${kingdom.name} tambah 10 poin`} onClick={() => adjust(10)}>+10</button>
        <button className="score-minus" type="button" title="Jawaban salah" aria-label={`${kingdom.name} kurangi 20 poin`} onClick={() => adjust(-20)}>−20</button>
      </div>
      <form className="custom-score" onSubmit={submit}>
        <input type="number" step="1" placeholder="± Poin khusus" aria-label={`Penyesuaian poin ${kingdom.name}`} value={custom} onChange={event => setCustom(event.target.value)} />
        <button className="icon-button" type="submit" disabled={!canSubmit} aria-label={`Terapkan poin ${kingdom.name}`}><CornerDownLeft size={15} /></button>
      </form>
    </article>
  )
}

export function ControlView() {
  const { state, update, storageAvailable } = useGame()
  const [tab, setTab] = useState<'live' | 'editor' | 'sound'>('live')
  const [selectedDirection, setDirection] = useState<Direction>('across')
  const [audio, setAudio] = useState<'ready' | 'error' | 'idle'>('idle')
  const [popupBlocked, setPopupBlocked] = useState(false)
  const library = useSoundboard()
  const direction = state.puzzle.clues.some(clue => clue.direction === selectedDirection) ? selectedDirection : state.puzzle.clues[0].direction
  const remaining = useCountdown(state.timer, sound => {
    void playTimerSound(sound, library.sounds.find(item => item.id === sound)?.audio)
  })
  const running = state.timer.endAt !== null && remaining > 0
  const sorted = rankedKingdoms(state.scores)
  const solved = state.puzzle.clues.filter(({ id }) => state.revealed[id] !== undefined).length
  useEffect(() => stopTimerSound, [state.timer.endAt])

  async function enableAudio() {
    setAudio(await unlockAudio() ? 'ready' : 'error')
  }

  async function preview(sound?: Sound, file?: SoundFile) {
    const played = await playEffect(sound, file?.audio)
    setAudio(played ? 'ready' : 'error')
    return played
  }

  function stopAudio() {
    stopEffects()
    stopTimerSound()
  }

  function soundEffect(sound: Sound) {
    void preview(sound, library.sounds.find(item => item.id === sound))
    if (sound === 'tetot' || sound === 'victory') {
      update(previous => ({
        ...previous,
        cue: { id: crypto.getRandomValues(new Uint32Array(2)).join('-'), kind: sound, at: Date.now(), winner: sound === 'victory' ? rankedKingdoms(previous.scores)[0].id : undefined },
      }))
    }
  }

  function adjustScore(id: KingdomId, delta: number) {
    update(previous => {
      const next = previous.scores[id] + delta
      return Number.isSafeInteger(next) ? { ...previous, scores: { ...previous.scores, [id]: next } } : previous
    })
  }

  function setPreset(seconds: number) {
    const ms = seconds * 1000
    update(previous => ({ ...previous, timer: { durationMs: ms, remainingMs: ms, endAt: null } }))
  }

  function toggleTimer() {
    void enableAudio()
    update(previous => {
      const time = remainingTime(previous.timer)
      const isRunning = previous.timer.endAt !== null && time > 0
      return {
        ...previous,
        timer: {
          durationMs: previous.timer.durationMs,
          remainingMs: time || previous.timer.durationMs,
          endAt: isRunning ? null : Date.now() + (time || previous.timer.durationMs),
        },
      }
    })
  }

  function toggleAnswer(clue: Clue) {
    if (state.revealed[clue.id] === undefined) soundEffect('ding')
    update(previous => {
      const revealed = { ...previous.revealed }
      if (revealed[clue.id] === undefined) {
        revealed[clue.id] = Date.now()
        return { ...previous, revealed, active: clue.id }
      }
      delete revealed[clue.id]
      return { ...previous, revealed }
    })
  }

  return (
    <div className="control-shell">
      <header className="control-header">
        <div className="control-header-inner">
          <Brand />
          <button className="button projector-button" type="button" onClick={() => setPopupBlocked(!window.open('/stage', '_blank'))}>
            <Monitor size={17} /> <span>Buka Layar Proyektor (Stage)</span> <ExternalLink size={14} />
          </button>
        </div>
      </header>
      <main className="control-main">
        <div className="control-title">
          <h1>Ruang Kendali</h1>
          <div className="active-puzzle"><span>Paket aktif <strong>{state.puzzle.source.title}</strong></span></div>
        </div>
        {popupBlocked && <p className="inline-alert" role="alert"><CircleAlert size={17} /> Browser memblokir jendela baru. <a href="/stage" target="_blank" rel="noreferrer">Buka layar proyektor</a></p>}
        {!storageAvailable && <p className="inline-alert" role="alert"><CircleAlert size={17} /> Penyimpanan browser tidak tersedia. Progres dapat hilang saat halaman dimuat ulang.</p>}
        <nav className="control-tabs" aria-label="Panel operator">
          <button type="button" aria-pressed={tab === 'live'} onClick={() => setTab('live')}>Pertandingan</button>
          <button type="button" aria-pressed={tab === 'editor'} onClick={() => setTab('editor')}>Paket Soal</button>
          <button type="button" aria-pressed={tab === 'sound'} onClick={() => setTab('sound')}>Soundboard</button>
        </nav>
        {tab === 'live' && (
          <div className="control-grid">
            <div className="control-primary">
              <section className="panel score-panel" aria-labelledby="score-title">
                <div className="panel-heading">
                  <h2 id="score-title">Skor Kingdom</h2>
                  <button className="button secondary" type="button" onClick={() => {
                    if (window.confirm('Reset skor seluruh Kingdom menjadi 0?')) update(previous => ({ ...previous, scores: emptyScores() }))
                  }}><RotateCcw size={16} /> Reset Skor</button>
                </div>
                <div className="score-grid">
                  {kingdoms.map(kingdom => <ScoreCard key={kingdom.id} kingdom={kingdom} score={state.scores[kingdom.id]}
                    rank={sorted.findIndex(({ id }) => id === kingdom.id) + 1} adjust={delta => adjustScore(kingdom.id, delta)} />)}
                </div>
              </section>

              <section className="panel clue-panel" aria-labelledby="clues-title">
                <div className="panel-heading">
                  <h2 id="clues-title">Kendali Soal</h2>
                  <span className="clue-progress"><strong>{solved}/{state.puzzle.clues.length}</strong> terjawab</span>
                </div>
                <div className="direction-tabs" aria-label="Arah soal">
                  {directions.map(item => (
                    <button key={item} type="button" aria-pressed={item === direction} disabled={!state.puzzle.clues.some(clue => clue.direction === item)}
                      onClick={() => setDirection(item)}>
                      {directionLabel[item]} <span>{state.puzzle.clues.filter(clue => clue.direction === item).length}</span>
                    </button>
                  ))}
                </div>
                <div className="control-clues">
                  {state.puzzle.clues.filter(item => item.direction === direction).map(clue => {
                    const selected = state.active === clue.id
                    const shown = state.revealed[clue.id] !== undefined
                    return (
                      <article className={`control-clue${selected ? ' control-clue-selected' : ''}`} key={clue.id}>
                        <div className="control-clue-number">{clue.number}</div>
                        <div className="control-clue-copy">
                          <p>{clue.clue}</p>
                          <div className="clue-answer"><strong>{clue.answer}</strong><span>·</span>{clue.answer.length} huruf {shown && <span className="answer-open">Terbuka</span>}</div>
                        </div>
                        <div className="control-clue-actions">
                          <button className={`button secondary${selected ? ' active-button' : ''}`} type="button" aria-pressed={selected}
                            onClick={() => update(previous => ({ ...previous, active: previous.active === clue.id ? null : clue.id }))}><Target size={15} /> {selected ? 'Disorot' : 'Sorot Soal'}</button>
                          <button className={`button ${shown ? 'secondary' : 'reveal-button'}`} type="button" onClick={() => toggleAnswer(clue)}>
                            {shown ? <EyeOff size={15} /> : <Eye size={15} />}{shown ? 'Sembunyikan' : 'Buka Jawaban'}
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              </section>
            </div>

            <aside className="control-sidebar">
              <section className="panel control-timer" aria-labelledby="control-time">
                <h2 id="control-time">Hitung Mundur</h2>
                <div className={`control-time${remaining <= 5000 && running ? ' control-time-urgent' : ''}`} role="timer">{formatTimer(remaining)}</div>
                <div className="timer-presets">
                  {presets.map(preset => (
                    <button type="button" key={preset.seconds} title={preset.title} aria-pressed={state.timer.durationMs === preset.seconds * 1000}
                      onClick={() => setPreset(preset.seconds)}>{preset.label}</button>
                  ))}
                </div>
                <div className="timer-actions">
                  <button className="button primary" type="button" onClick={toggleTimer}>{running ? <Pause size={16} /> : <Play size={16} />} {running ? 'Jeda' : 'Mulai'}</button>
                  <button className="button secondary" type="button" onClick={() => setPreset(state.timer.durationMs / 1000)}><RotateCcw size={15} /> Reset</button>
                </div>
              </section>

              <section className="panel sound-panel" aria-labelledby="sound-title">
                <div className="sound-heading">
                  <h2 id="sound-title">Efek Suara</h2>
                  <button type="button" className="icon-button" aria-label="Hentikan audio" onClick={stopAudio}><Square size={13} /></button>
                </div>
                <div className="sound-grid">
                  <button className="button secondary" type="button" onClick={() => soundEffect('ding')}>Benar</button>
                  <button className="button sound-wrong" type="button" onClick={() => soundEffect('tetot')}><X size={18} /> Picu TETOT!</button>
                  <button className="button secondary" type="button" onClick={() => soundEffect('drumroll')}>Tabuh dramatis</button>
                  <button className="button secondary" type="button" onClick={() => soundEffect('victory')}>Fanfare Juara</button>
                  {library.sounds.filter(isCustomSound).map(sound => (
                    <button className="button secondary custom-sound-button" type="button" key={sound.id} onClick={() => void preview(undefined, sound)}>
                      <AudioLines size={15} /> {sound.label}
                    </button>
                  ))}
                </div>
                {audio !== 'ready' && <button className="audio-unlock" type="button" onClick={() => void enableAudio()}><Volume2 size={14} /> {audio === 'error' ? 'Coba aktifkan audio lagi' : 'Aktifkan audio'}</button>}
              </section>
            </aside>
          </div>
        )}
        <div hidden={tab !== 'editor'}>
          <PuzzleEditor puzzle={state.puzzle} isInPlay={solved > 0 || state.active !== null}
            onApply={puzzle => {
              setDirection(puzzle.clues.some(clue => clue.direction === 'across') ? 'across' : 'down')
              update(previous => ({ ...previous, puzzle, active: null, revealed: {}, cue: null }))
            }} />
        </div>
        <div hidden={tab !== 'sound'}>
          <SoundSettings {...library} preview={preview} stop={stopAudio} />
        </div>
      </main>
    </div>
  )
}
