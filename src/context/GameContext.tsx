import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { defaultPuzzle } from '../data/defaultPuzzle'
import { emptyScores } from '../data/kingdoms'
import type { BroadcastMessage, GameState, Timer } from '../types/game'
import { generateCrossword } from '../utils/crosswordGenerator'
import { playSound } from '../utils/soundEngine'

const key = 'clash-isg-2026-game-v1'
const channelName = 'clash-isg-2026-broadcast-v1'
type Update = (state: GameState) => GameState

const freshState = (): GameState => ({
  version: 1,
  puzzle: generateCrossword(defaultPuzzle),
  scores: emptyScores(),
  active: null,
  revealed: {},
  timer: { durationMs: 60_000, remainingMs: 60_000, endAt: null },
  cue: null,
})

function readSnapshot() {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function decodeSnapshot(raw: string | null): GameState | undefined {
  try {
    if (!raw) return undefined
    const state = JSON.parse(raw) as GameState
    if (state.version === 1 && state.puzzle?.clues?.length && state.scores && state.revealed && state.timer) return state
  } catch {
    // The app can still run in memory when browser storage is unavailable.
  }
}

const GameContext = createContext<{
  state: GameState
  update: (apply: Update) => void
  storageAvailable: boolean
} | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const [initialSnapshot] = useState(readSnapshot)
  const [state, setState] = useState(() => decodeSnapshot(initialSnapshot) ?? freshState())
  const [storageAvailable, setStorageAvailable] = useState(true)
  const latest = useRef(state)
  const latestSnapshot = useRef(initialSnapshot)
  const inMemory = useRef(false)
  const channel = useRef<BroadcastChannel | null>(null)

  const accept = useCallback((incoming: GameState, raw: string, persisted: boolean) => {
    latest.current = incoming
    latestSnapshot.current = raw
    inMemory.current = !persisted
    setState(incoming)
  }, [])

  useEffect(() => {
    function sync(raw: string | null, persisted: boolean) {
      if (!raw || raw === latestSnapshot.current) return
      const incoming = decodeSnapshot(raw)
      if (incoming) flushSync(() => accept(incoming, raw, persisted))
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== key) return
      sync(readSnapshot(), true)
    }

    window.addEventListener('storage', onStorage)
    if (typeof BroadcastChannel !== 'undefined') {
      channel.current = new BroadcastChannel(channelName)
      channel.current.onmessage = (event: MessageEvent<BroadcastMessage>) => {
        if (event.data?.type === 'game-state') {
          const { snapshot, persisted } = event.data
          const saved = persisted ? readSnapshot() : null
          sync(saved ?? snapshot, saved !== null)
        }
      }
    }
    const raw = readSnapshot()
    const saved = decodeSnapshot(raw)
    if (raw && saved && raw !== latestSnapshot.current) accept(saved, raw, true)
    try {
      const probe = key + '-probe'
      localStorage.setItem(probe, '1')
      localStorage.removeItem(probe)
    } catch {
      setStorageAvailable(false)
    }

    return () => {
      window.removeEventListener('storage', onStorage)
      channel.current?.close()
      channel.current = null
    }
  }, [accept])

  const update = useCallback((apply: Update) => {
    const saved = inMemory.current ? undefined : decodeSnapshot(readSnapshot())
    const next = apply(saved ?? latest.current)
    const snapshot = JSON.stringify(next)
    let persisted = true
    try {
      localStorage.setItem(key, snapshot)
    } catch {
      persisted = false
    }
    channel.current?.postMessage({ type: 'game-state', snapshot, persisted } satisfies BroadcastMessage)
    setStorageAvailable(persisted)
    accept(next, snapshot, persisted)
  }, [accept])

  return <GameContext.Provider value={{ state, update, storageAvailable }}>{children}</GameContext.Provider>
}

export function useGame() {
  const context = useContext(GameContext)
  if (!context) throw new Error('GameProvider wajib tersedia.')
  return context
}

export function remainingTime(timer: Timer) {
  return timer.endAt === null ? timer.remainingMs : Math.max(0, timer.endAt - Date.now())
}

export function useCountdown(timer: Timer, withSound = false) {
  const [seconds, setSeconds] = useState(() => Math.ceil(remainingTime(timer) / 1000))
  const current = useRef<{ endAt: number | null; seconds: number }>({ endAt: null, seconds: 0 })

  useEffect(() => {
    let timeout: number | undefined
    function tick() {
      const remaining = remainingTime(timer)
      const nextSeconds = Math.ceil(remaining / 1000)
      const previous = current.current
      if (withSound && timer.endAt !== null && previous.endAt === timer.endAt && previous.seconds !== nextSeconds) {
        if (nextSeconds === 0) playSound('timeup')
        else if (nextSeconds <= 5) playSound('tick')
      }
      current.current = { endAt: timer.endAt, seconds: nextSeconds }
      setSeconds(nextSeconds)
      if (timer.endAt !== null && remaining > 0) {
        timeout = window.setTimeout(tick, remaining % 1000 + 6)
      }
    }

    tick()
    return () => window.clearTimeout(timeout)
  }, [timer.endAt, timer.remainingMs, withSound])

  return seconds * 1000
}
