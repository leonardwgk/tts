import type { PuzzleSource } from '../types/game'
import { generateCrossword } from './crosswordGenerator'

self.addEventListener('message', (event: MessageEvent<PuzzleSource>) => {
  try {
    self.postMessage({ puzzle: generateCrossword(event.data) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Tata letak gagal dibuat.' })
  }
})
