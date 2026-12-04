import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import type { Puzzle } from '../types/game'
import { cellKey, wordCells } from '../utils/crosswordGenerator'

type GridTile = { row: number; col: number; letter: string; number?: number; owners: { id: string; offset: number }[] }

export function CrosswordGrid({ puzzle, active, revealed, preview = false }: {
  puzzle: Puzzle
  active?: string | null
  revealed?: Record<string, number>
  preview?: boolean
}) {
  const tiles = useMemo(() => {
    const cells = new Map<string, GridTile>()
    for (const clue of puzzle.clues) {
      wordCells(clue, clue.answer.length).forEach(({ row, col }, offset) => {
        const key = cellKey(row, col)
        const cell = cells.get(key) ?? { row, col, letter: clue.answer[offset], owners: [] }
        if (offset === 0) cell.number = clue.number
        cell.owners.push({ id: clue.id, offset })
        cells.set(key, cell)
      })
    }
    return [...cells.entries()].sort(([, a], [, b]) => a.row - b.row || a.col - b.col)
  }, [puzzle])

  return (
    <div className={`crossword${preview ? ' crossword-preview' : ''}`} style={{ '--size': puzzle.size } as CSSProperties}
      aria-label={preview ? 'Pratinjau kisi jawaban' : 'Kisi teka-teki silang'}>
      {tiles.map(([key, tile]) => {
        const highlighted = tile.owners.some(({ id }) => id === active)
        const visible = preview || tile.owners.some(({ id }) => revealed?.[id] !== undefined)
        const visibleAt = Math.min(...tile.owners.map(({ id, offset }) => {
          const at = revealed?.[id]
          return at === undefined ? Infinity : at + offset * 80
        }))
        const delay = Number.isFinite(visibleAt) ? Math.max(0, visibleAt - Date.now()) : 0

        return (
          <div key={key} className={`tile${highlighted ? ' tile-highlight' : ''}${visible ? ' tile-visible' : ''}`}
            style={{ gridColumn: tile.col + 1, gridRow: tile.row + 1, '--delay': `${delay}ms` } as CSSProperties}>
            <div className="tile-flip">
              <div className="tile-face tile-front" aria-hidden={visible}>
                {tile.number !== undefined && <span className="tile-num">{tile.number}</span>}
              </div>
              <div className="tile-face tile-back" aria-hidden={!visible}>
                {tile.number !== undefined && <span className="tile-num">{tile.number}</span>}
                {visible && <span className="tile-letter">{tile.letter}</span>}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
