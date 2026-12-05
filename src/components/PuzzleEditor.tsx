import { Download, Plus, RotateCw, Save, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Entry, Puzzle, PuzzleSource } from '../types/game'
import { MAX_ANSWER, MAX_ENTRIES, parsePuzzleSource } from '../utils/crosswordGenerator'
import { CrosswordGrid } from './CrosswordGrid'
import PuzzleWorker from '../utils/puzzleWorker?worker'

type DraftEntry = Entry & { key: number }

async function generate(source: PuzzleSource) {
  const worker = new PuzzleWorker()
  try {
    return await new Promise<Puzzle>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<{ puzzle: Puzzle } | { error: string }>) => {
        if ('puzzle' in event.data) resolve(event.data.puzzle)
        else reject(new Error(event.data.error))
      }
      worker.onerror = () => reject(new Error('Tata letak gagal dibuat. Coba muat ulang halaman.'))
      worker.onmessageerror = () => reject(new Error('Hasil tata letak tidak bisa dibaca.'))
      worker.postMessage(source)
    })
  } finally {
    worker.terminate()
  }
}

function exportPuzzle(puzzle: Puzzle) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(puzzle.source, null, 2) + '\n'], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${puzzle.source.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'paket-soal'}.json`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function PuzzleEditor({ puzzle, isInPlay, onApply }: { puzzle: Puzzle; isInPlay: boolean; onApply: (puzzle: Puzzle) => void }) {
  const nextKey = useRef(puzzle.clues.length)
  const input = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState(puzzle.source.title)
  const [entries, setEntries] = useState<DraftEntry[]>(() => puzzle.source.entries.map((entry, key) => ({ ...entry, key })))
  const [preview, setPreview] = useState(puzzle)
  const [dirty, setDirty] = useState(false)
  const [unapplied, setUnapplied] = useState(false)
  const [busy, setBusy] = useState(false)
  const inPlay = useRef(isInPlay)
  inPlay.current = isInPlay

  function markDirty() {
    setDirty(true)
    setFeedback(null)
  }
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null)

  function updateEntry(key: number, patch: Partial<Entry>) {
    setEntries(previous => previous.map(entry => entry.key === key ? { ...entry, ...patch } : entry))
    markDirty()
  }

  async function regenerate() {
    setBusy(true)
    setFeedback(null)
    try {
      const seed = (preview.source.seed + 1) >>> 0
      setPreview(await generate({ version: 1, title, entries, seed }))
      setDirty(false)
      setUnapplied(true)
      setFeedback({ error: false, message: 'Tata letak baru siap ditinjau.' })
    } catch (error) {
      setFeedback({ error: true, message: error instanceof Error ? error.message : 'Tata letak gagal dibuat.' })
    } finally {
      setBusy(false)
    }
  }

  function apply(next: Puzzle, discardDraft = false) {
    const notes = [
      discardDraft && 'Draf di editor akan diganti.',
      inPlay.current && 'Sorotan dan jawaban terbuka akan direset.',
    ].filter(Boolean).join(' ')
    if (notes && !window.confirm('Ganti paket di panggung? ' + notes)) return false
    onApply(next)
    setUnapplied(false)
    setFeedback({ error: false, message: 'Paket soal sudah tampil di panggung.' })
    return true
  }

  async function importFile(file: File) {
    setBusy(true)
    setFeedback(null)
    try {
      if (file.size > 256_000) throw new Error('Ukuran paket JSON melebihi 256 KB.')
      const source = parsePuzzleSource(JSON.parse(await file.text()))
      const imported = await generate(source)
      if (!apply(imported, dirty || unapplied)) return
      setTitle(source.title)
      setEntries(source.entries.map(entry => ({ ...entry, key: nextKey.current++ })))
      setPreview(imported)
      setDirty(false)
    } catch (error) {
      setFeedback({ error: true, message: error instanceof SyntaxError ? 'File bukan JSON yang valid.' : error instanceof Error ? error.message : 'Paket soal gagal diimpor.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="editor-layout">
      <section className="panel editor-form">
        <div className="panel-heading">
          <h2>Editor Paket Soal</h2>
          <button className="button secondary" type="button" disabled={busy} onClick={() => input.current?.click()}><Upload size={16} /> Impor JSON</button>
          <input type="file" ref={input} disabled={busy} accept=".json,application/json" className="sr-only" tabIndex={-1} aria-label="Pilih paket soal JSON"
            onChange={event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void importFile(file)
            }} />
        </div>
        <fieldset disabled={busy}>
          <label className="field editor-title">Nama paket
            <input value={title} maxLength={60} onChange={event => { setTitle(event.target.value); markDirty() }} />
          </label>
          <div className="editor-entries">
            {entries.map((entry, index) => (
              <div className="editor-entry" key={entry.key}>
                <div className="editor-entry-top"><strong>Soal {index + 1}</strong>
                  <button className="icon-button" type="button" aria-label={`Hapus soal ${index + 1}`} disabled={entries.length === 1}
                    onClick={() => { setEntries(entries.filter(item => item.key !== entry.key)); markDirty() }}><Trash2 size={16} /></button>
                </div>
                <div className="editor-fields">
                  <label className="field">Jawaban
                    <input value={entry.answer} maxLength={MAX_ANSWER} autoComplete="off" onChange={event => updateEntry(entry.key, { answer: event.target.value.toUpperCase() })} />
                  </label>
                  <label className="field">Petunjuk
                    <input value={entry.clue} maxLength={220} onChange={event => updateEntry(entry.key, { clue: event.target.value })} />
                  </label>
                  <label className="field explanation-field">Penjelasan <span>(opsional)</span>
                    <input value={entry.explanation ?? ''} maxLength={220} onChange={event => updateEntry(entry.key, { explanation: event.target.value })} />
                  </label>
                </div>
              </div>
            ))}
          </div>
          <button className="button secondary add-entry" type="button" disabled={entries.length >= MAX_ENTRIES}
            onClick={() => { setEntries([...entries, { key: nextKey.current++, answer: '', clue: '' }]); markDirty() }}><Plus size={17} /> Tambah Soal</button>
        </fieldset>
      </section>
      <aside className="panel editor-preview">
        <h2>Pratinjau Tata Letak</h2>
        <p>{preview.source.title} · {preview.clues.length} soal · {preview.size} × {preview.size}</p>
        <div className="preview-frame" aria-busy={busy}><CrosswordGrid puzzle={preview} preview /></div>
        {preview.components > 1 && <p className="form-warning">Kisi memuat beberapa kelompok terpisah. Coba tata letak lain atau ubah jawaban agar lebih banyak huruf berpotongan.</p>}
        <div className="editor-actions">
          <button className="button secondary" type="button" disabled={busy} onClick={() => void regenerate()}><RotateCw size={16} /> Buat Ulang Tata Letak</button>
          <button className="button secondary" type="button" disabled={busy || dirty} onClick={() => exportPuzzle(preview)}><Download size={16} /> Ekspor JSON</button>
          <button className="button primary" type="button" disabled={busy || dirty} onClick={() => apply(preview)}><Save size={16} /> Terapkan ke Panggung</button>
        </div>
        {busy && <p role="status">Menyiapkan tata letak…</p>}
        {dirty && !busy && <p className="form-warning">Buat ulang tata letak untuk memeriksa perubahan sebelum menerapkan atau mengekspor paket.</p>}
        {feedback && <p className={feedback.error ? 'form-error' : 'form-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
      </aside>
    </div>
  )
}
