import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { defaultPuzzle } from '../data/defaultPuzzle'
import { emptyScores } from '../data/kingdoms'
import type { BroadcastMessage, GameState, Timer } from '../types/game'
import { generateCrossword } from '../utils/crosswordGenerator'
import { decodeGameSnapshot } from '../utils/gameSnapshot'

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

const GameContext = createContext<{
  state: GameState
  update: (apply: Update) => void
  storageAvailable: boolean
} | null>(null)

export function GameProvider({ children, isOperator }: { children: ReactNode; isOperator: boolean }) {
  const [initialSnapshot] = useState(readSnapshot)
  const [state, setState] = useState(() => decodeGameSnapshot(initialSnapshot) ?? freshState())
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
      const incoming = decodeGameSnapshot(raw)
      if (incoming) flushSync(() => accept(incoming, raw, persisted))
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== key) return
      sync(readSnapshot(), true)
    }

    window.addEventListener('storage', onStorage)
    try {
      if (typeof BroadcastChannel !== 'undefined') channel.current = new BroadcastChannel(channelName)
    } catch {
      // The storage event still synchronizes same-origin windows.
    }
    if (channel.current) {
      channel.current.onmessage = (event: MessageEvent<BroadcastMessage>) => {
        if (event.data?.type === 'request-state' && isOperator && latestSnapshot.current) {
          channel.current?.postMessage({
            type: 'game-state', snapshot: latestSnapshot.current, persisted: !inMemory.current,
          } satisfies BroadcastMessage)
        }
        if (event.data?.type === 'game-state') {
          const { snapshot, persisted } = event.data
          const saved = persisted ? readSnapshot() : null
          sync(saved ?? snapshot, saved !== null)
        }
      }
    }
    const raw = readSnapshot()
    const saved = decodeGameSnapshot(raw)
    if (raw && saved && raw !== latestSnapshot.current) accept(saved, raw, true)
    if (!saved && !isOperator) channel.current?.postMessage({ type: 'request-state' } satisfies BroadcastMessage)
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
  }, [accept, isOperator])

  const update = useCallback((apply: Update) => {
    const saved = inMemory.current ? undefined : decodeGameSnapshot(readSnapshot())
    const previous = saved ?? latest.current
    const next = apply(previous)
    if (next === previous) return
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
  return timer.endAt === null ? timer.remainingMs : Math.max(0, Math.min(timer.durationMs, timer.endAt - Date.now()))
}

export function useCountdown(timer: Timer, notify?: (sound: 'tick' | 'timeup') => void) {
  const notifyRef = useRef(notify)
  useEffect(() => { notifyRef.current = notify }, [notify])
  const [seconds, setSeconds] = useState(() => Math.ceil(remainingTime(timer) / 1000))
  const current = useRef<{ endAt: number | null; seconds: number }>({ endAt: null, seconds: 0 })

  useEffect(() => {
    let timeout: number | undefined
    function tick() {
      window.clearTimeout(timeout)
      const remaining = remainingTime(timer)
      const nextSeconds = Math.ceil(remaining / 1000)
      const previous = current.current
      if (timer.endAt !== null && previous.endAt === timer.endAt && previous.seconds !== nextSeconds) {
        if (nextSeconds === 0) notifyRef.current?.('timeup')
        else if (nextSeconds <= 5) notifyRef.current?.('tick')
      }
      current.current = { endAt: timer.endAt, seconds: nextSeconds }
      setSeconds(nextSeconds)
      if (timer.endAt !== null && remaining > 0) {
        const untilBoundary = timer.endAt - Date.now() - (nextSeconds - 1) * 1000
        timeout = window.setTimeout(tick, Math.min(1000, Math.max(6, untilBoundary + 6)))
      }
    }

    tick()
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('pageshow', tick)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('pageshow', tick)
    }
  }, [timer.endAt, timer.remainingMs])

  return seconds * 1000
}
