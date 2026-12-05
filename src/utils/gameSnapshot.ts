import { kingdoms } from '../data/kingdoms'
import type { GameState } from '../types/game'
import { MAX_ANSWER, MAX_ENTRIES, parsePuzzleSource } from './crosswordGenerator'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function integerBetween(value: unknown, min: number, max: number): value is number {
  return finite(value) && Number.isInteger(value) && value >= min && value <= max
}

export function decodeGameSnapshot(raw: string | null): GameState | undefined {
  try {
    if (!raw) return
    const state: unknown = JSON.parse(raw)
    if (!isRecord(state) || state.version !== 1) return
    const { puzzle, scores, active, revealed, timer, cue } = state
    if (!isRecord(puzzle) || !integerBetween(puzzle.size, 1, MAX_ENTRIES * (MAX_ANSWER + 2))) return
    const source = parsePuzzleSource(puzzle.source)
    if (!integerBetween(puzzle.rows, 1, puzzle.size) || !integerBetween(puzzle.cols, 1, puzzle.size) ||
        !integerBetween(puzzle.components, 1, source.entries.length) ||
        !Array.isArray(puzzle.clues) || puzzle.clues.length !== source.entries.length) return

    const size = puzzle.size
    const clueIds = new Set(source.entries.map((_, index) => String(index)))
    const ids = new Set(clueIds)
    for (const clue of puzzle.clues) {
      if (!isRecord(clue) || typeof clue.id !== 'string' || !ids.delete(clue.id) ||
          !integerBetween(clue.number, 1, source.entries.length) ||
          !integerBetween(clue.row, 0, size - 1) || !integerBetween(clue.col, 0, size - 1) ||
          (clue.direction !== 'across' && clue.direction !== 'down')) return
      const entry = source.entries[Number(clue.id)]
      if (clue.answer !== entry.answer || clue.clue !== entry.clue || clue.explanation !== entry.explanation ||
          (clue.direction === 'across' ? clue.col : clue.row) + entry.answer.length > size) return
    }

    if (!isRecord(scores) || kingdoms.some(({ id }) => !Number.isSafeInteger(scores[id]))) return
    const validClue = (id: unknown) => typeof id === 'string' && clueIds.has(id)
    if ((active !== null && !validClue(active)) || !isRecord(revealed) ||
        Object.entries(revealed).some(([id, at]) => !validClue(id) || !finite(at))) return
    if (!isRecord(timer) || !finite(timer.durationMs) || timer.durationMs <= 0 ||
        !finite(timer.remainingMs) || timer.remainingMs < 0 || timer.remainingMs > timer.durationMs ||
        !(timer.endAt === null || finite(timer.endAt))) return
    if (cue !== null && (!isRecord(cue) || typeof cue.id !== 'string' || !finite(cue.at) ||
        (cue.kind !== 'tetot' && (cue.kind !== 'victory' || kingdoms.every(({ id }) => cue.winner !== id))))) return

    return state as GameState
  } catch {
    return undefined
  }
}
