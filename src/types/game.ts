export type Direction = 'across' | 'down'
export type KingdomId = 'pekka' | 'golem' | 'yeti' | 'giant'
export type Scores = Record<KingdomId, number>

export type Entry = {
  answer: string
  clue: string
  explanation?: string
}

export type PuzzleSource = {
  version: 1
  title: string
  seed: number
  entries: Entry[]
}

export type Clue = Entry & {
  id: string
  number: number
  direction: Direction
  row: number
  col: number
}

export type Puzzle = {
  source: PuzzleSource
  size: number
  rows: number
  cols: number
  clues: Clue[]
  components: number
}

export type Cell = { row: number; col: number }

export type Timer = {
  durationMs: number
  remainingMs: number
  endAt: number | null
}

export type Sound = 'ding' | 'tetot' | 'drumroll' | 'victory' | 'tick' | 'timeup'
export type StageCue = { id: string; kind: 'tetot' | 'victory'; at: number; winner?: KingdomId }

export type GameState = {
  version: 1
  puzzle: Puzzle
  scores: Scores
  active: string | null
  revealed: Record<string, number>
  timer: Timer
  cue: StageCue | null
}

export type BroadcastMessage =
  | { type: 'game-state'; snapshot: string; persisted: boolean }
  | { type: 'request-state' }
