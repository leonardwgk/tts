import type { Cell, Clue, Direction, Puzzle, PuzzleSource } from '../types/game'

export const MAX_ENTRIES = 24
export const MAX_ANSWER = 24

export const directionLabel: Record<Direction, string> = {
  across: 'Mendatar',
  down: 'Menurun',
}

type Placement = Cell & { direction: Direction; index: number }
type Tile = Cell & { letter: string; across: boolean; down: boolean }
type Bounds = { top: number; left: number; bottom: number; right: number }

export const cellKey = (row: number, col: number) => `${row},${col}`

export function wordCells(placement: Cell & { direction: Direction }, length: number): Cell[] {
  return Array.from({ length }, (_, offset) => ({
    row: placement.row + (placement.direction === 'down' ? offset : 0),
    col: placement.col + (placement.direction === 'across' ? offset : 0),
  }))
}

export function parsePuzzleSource(value: unknown): PuzzleSource {
  if (!value || typeof value !== 'object') throw new Error('Format paket soal tidak valid.')
  const { version, title, seed, entries } = value as Record<string, unknown>
  if (version !== 1 || typeof title !== 'string' || !title.trim() || title.trim().length > 60 ||
      typeof seed !== 'number' || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff ||
      !Array.isArray(entries) || entries.length < 1 || entries.length > MAX_ENTRIES) {
    throw new Error(`Gunakan judul hingga 60 karakter dan 1–${MAX_ENTRIES} soal dalam format paket versi 1.`)
  }

  const answers = new Set<string>()
  const cleaned = entries.map((entry: unknown, index) => {
    if (!entry || typeof entry !== 'object') throw new Error(`Soal ${index + 1} tidak valid.`)
    const { answer, clue, explanation } = entry as Record<string, unknown>
    const normalized = typeof answer === 'string' ? answer.trim().toUpperCase() : ''
    if (!/^[A-Z]+$/.test(normalized) || normalized.length > MAX_ANSWER) {
      throw new Error(`Jawaban ${index + 1} harus berupa satu kata A–Z (maks. ${MAX_ANSWER} huruf).`)
    }
    if (answers.has(normalized)) throw new Error(`Jawaban ${normalized} muncul lebih dari sekali.`)
    if (typeof clue !== 'string' || !clue.trim() || clue.trim().length > 220) {
      throw new Error(`Petunjuk ${index + 1} wajib diisi (maks. 220 karakter).`)
    }
    if (explanation !== undefined && (typeof explanation !== 'string' || explanation.trim().length > 220)) {
      throw new Error(`Penjelasan ${index + 1} tidak valid (maks. 220 karakter).`)
    }
    answers.add(normalized)
    return { answer: normalized, clue: clue.trim(), explanation: explanation?.trim() || undefined }
  })
  return { version: 1, title: title.trim(), seed, entries: cleaned }
}

function randomFrom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function inspectPlacement(board: Map<string, Tile>, placement: Placement, word: string) {
  const { direction, row, col } = placement
  const horizontal = direction === 'across'
  const has = (r: number, c: number) => board.has(cellKey(r, c))
  if (has(row - Number(!horizontal), col - Number(horizontal)) ||
      has(row + Number(!horizontal) * word.length, col + Number(horizontal) * word.length)) return -1

  let crossings = 0
  for (let offset = 0; offset < word.length; offset++) {
    const r = row + (horizontal ? 0 : offset)
    const c = col + (horizontal ? offset : 0)
    const tile = board.get(cellKey(r, c))
    if (tile) {
      if (tile.letter !== word[offset] || tile[direction]) return -1
      crossings++
    } else if (horizontal ? has(r - 1, c) || has(r + 1, c) : has(r, c - 1) || has(r, c + 1)) {
      return -1
    }
  }
  return crossings
}

function include(bounds: Bounds, placement: Placement, length: number): Bounds {
  return {
    top: Math.min(bounds.top, placement.row),
    left: Math.min(bounds.left, placement.col),
    bottom: Math.max(bounds.bottom, placement.row + (placement.direction === 'down' ? length - 1 : 0)),
    right: Math.max(bounds.right, placement.col + (placement.direction === 'across' ? length - 1 : 0)),
  }
}

function layoutCost(bounds: Bounds) {
  const rows = bounds.bottom - bounds.top + 1
  const cols = bounds.right - bounds.left + 1
  return Math.max(rows, cols) * 2 + Math.min(rows, cols) * 0.45
}

function connectedGroups(board: Map<string, Tile>) {
  const unseen = new Set(board.keys())
  let count = 0
  for (const key of unseen) {
    const queue = [board.get(key)!]
    unseen.delete(key)
    count++
    for (let i = 0; i < queue.length; i++) {
      const { row, col } = queue[i]
      for (const neighbor of [cellKey(row - 1, col), cellKey(row + 1, col), cellKey(row, col - 1), cellKey(row, col + 1)]) {
        if (unseen.delete(neighbor)) queue.push(board.get(neighbor)!)
      }
    }
  }
  return count
}

function tryLayout(entries: PuzzleSource['entries'], random: () => number) {
  const board = new Map<string, Tile>()
  const placements: Placement[] = []
  const remaining = entries.map((entry, index) => ({ index, priority: entry.answer.length + random() * 5 }))
    .sort((a, b) => b.priority - a.priority)
  let bounds: Bounds = { top: 0, left: 0, bottom: 0, right: 0 }
  let crossings = 0

  function place(placement: Placement) {
    const { answer } = entries[placement.index]
    wordCells(placement, answer.length).forEach(({ row, col }, offset) => {
      const key = cellKey(row, col)
      const tile = board.get(key) ?? { row, col, letter: answer[offset], across: false, down: false }
      tile[placement.direction] = true
      board.set(key, tile)
    })
    bounds = include(bounds, placement, answer.length)
    placements.push(placement)
    remaining.splice(remaining.findIndex(({ index }) => index === placement.index), 1)
  }

  while (remaining.length) {
    let best: { placement: Placement; cost: number; overlaps: number } | undefined
    for (const { index } of remaining) {
      const word = entries[index].answer
      const inspected = new Set<number>()
      for (const tile of board.values()) {
        if (tile.across && tile.down) continue
        const direction = tile.across ? 'down' : 'across'
        for (let offset = word.indexOf(tile.letter); offset !== -1; offset = word.indexOf(tile.letter, offset + 1)) {
          const placement: Placement = {
            index, direction,
            row: tile.row - (direction === 'down' ? offset : 0),
            col: tile.col - (direction === 'across' ? offset : 0),
          }
          // Coordinates stay within the total letter count. Pack both coordinates
          // and direction so repeated letters do not recheck the same candidate.
          const key = (placement.row * 4096 + placement.col) * 2 + Number(direction === 'down')
          if (inspected.has(key)) continue
          inspected.add(key)
          const overlaps = inspectPlacement(board, placement, word)
          if (overlaps < 1) continue
          const cost = layoutCost(include(bounds, placement, word.length)) - overlaps * 7 + random() * 3
          if (!best || cost < best.cost) best = { placement, cost, overlaps }
        }
      }
    }
    if (best) {
      place(best.placement)
      crossings += best.overlaps
      continue
    }

    // A word with no legal crossing starts a new group with a blank-cell margin.
    const { index } = remaining[0]
    const direction = random() < 0.5 ? 'across' : 'down'
    const below: Placement = { index, direction: 'across', row: bounds.bottom + 2, col: bounds.left }
    const beside: Placement = { index, direction: 'down', row: bounds.top, col: bounds.right + 2 }
    const length = entries[index].answer.length
    const isolated = layoutCost(include(bounds, below, length)) <= layoutCost(include(bounds, beside, length)) ? below : beside
    place(board.size ? isolated : { index, direction, row: 0, col: 0 })
  }

  const components = connectedGroups(board)
  return { placements, bounds, components, cost: components * 1000 + layoutCost(bounds) - crossings * 2 + random() * 6 }
}

export function generateCrossword(input: PuzzleSource): Puzzle {
  const source = parsePuzzleSource(input)
  const random = randomFrom(source.seed)
  const letters = source.entries.reduce((sum, entry) => sum + entry.answer.length, 0)
  const attempts = Math.max(2, Math.min(18, Math.floor(1200 / letters)))
  let best = tryLayout(source.entries, random)
  for (let attempt = 1; attempt < attempts; attempt++) {
    const candidate = tryLayout(source.entries, random)
    if (candidate.cost < best.cost) best = candidate
  }

  const { placements, bounds, components } = best
  const rows = bounds.bottom - bounds.top + 1
  const cols = bounds.right - bounds.left + 1
  const size = Math.max(rows, cols)
  const offsetRow = Math.floor((size - rows) / 2) - bounds.top
  const offsetCol = Math.floor((size - cols) / 2) - bounds.left
  const numbers = new Map<string, number>()
  const clues: Clue[] = placements.sort((a, b) => a.row - b.row || a.col - b.col || a.direction.localeCompare(b.direction))
    .map(({ row, col, direction, index }) => {
      const start = cellKey(row, col)
      if (!numbers.has(start)) numbers.set(start, numbers.size + 1)
      return {
        ...source.entries[index],
        id: String(index),
        number: numbers.get(start)!,
        direction, row: row + offsetRow, col: col + offsetCol,
      }
    })
  return { source, size, rows, cols, clues, components }
}
