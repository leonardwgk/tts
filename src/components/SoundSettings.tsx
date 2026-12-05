import { Play, Plus, RotateCcw, Square, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Sound } from '../types/game'
import { isCustomSound, soundFileTypes, soundSlots } from '../utils/soundLibrary'
import type { SoundFile } from '../utils/soundLibrary'
import { validateSoundFile } from '../utils/soundEngine'

type Props = {
  sounds: SoundFile[]
  storage: 'loading' | 'ready' | 'unavailable'
  save: (sound: SoundFile) => Promise<void>
  remove: (id: string) => Promise<void>
  preview: (slot?: Sound, sound?: SoundFile) => Promise<boolean>
  stop: () => void
}

export function SoundSettings({ sounds, storage, save, remove, preview, stop }: Props) {
  const [name, setName] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ error: boolean; text: string }>()
  const input = useRef<HTMLInputElement>(null)
  const custom = sounds.filter(isCustomSound)
  const ready = storage === 'ready' && !busy

  async function update(action: () => Promise<void>, success: string) {
    setBusy(true)
    setMessage(undefined)
    try {
      await action()
      setMessage({ error: false, text: success })
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : 'Perubahan gagal disimpan.' })
    } finally {
      setBusy(false)
    }
  }

  async function persist(id: string, label: string, audio: File) {
    await validateSoundFile(audio)
    try {
      await save({ id, label, fileName: audio.name, audio })
    } catch {
      throw new Error('Audionya tidak tersimpan. Periksa sisa ruang penyimpanan browser.')
    }
  }

  function add(event: FormEvent) {
    event.preventDefault()
    if (!ready || !name.trim() || !file) return
    void update(async () => {
      const id = 'custom-' + crypto.getRandomValues(new Uint32Array(2)).join('-')
      await persist(id, name.trim(), file)
      setName('')
      setFile(null)
      if (input.current) input.current.value = ''
    }, 'Tombol audio ditambahkan ke Pertandingan.')
  }

  async function test(slot?: Sound, sound?: SoundFile) {
    setMessage(undefined)
    if (!(await preview(slot, sound))) {
      setMessage({ error: true, text: slot && sound ? 'File gagal diputar. Jika tersedia, efek bawaan digunakan.' : 'Suara gagal diputar. Periksa pengaturan audio browser.' })
    }
  }

  function replace(id: string, label: string, audio: File | undefined) {
    if (audio && ready) void update(() => persist(id, label, audio), 'File audio disimpan.')
  }

  function discard(id: string, success: string) {
    return update(async () => {
      try {
        await remove(id)
        stop()
      } catch {
        throw new Error('File audio gagal dihapus dari browser.')
      }
    }, success)
  }

  const filePicker = (id: string, label: string) => (
    <label className={`button secondary audio-picker${ready ? '' : ' picker-disabled'}`}>
      <Upload size={15} /> Ganti
      <input type="file" accept={soundFileTypes} aria-label={`Ganti audio ${label}`} disabled={!ready}
        onChange={event => {
          const audio = event.target.files?.[0]
          event.target.value = ''
          replace(id, label, audio)
        }} />
    </label>
  )

  return (
    <>
      <div className="audio-settings-header">
        <p>File disimpan di browser ini. Maksimal 15 MB dan 2 menit per file.</p>
        <button className="button secondary" type="button" onClick={stop}><Square size={14} /> Hentikan audio</button>
      </div>
      {storage === 'unavailable' && <p className="inline-alert" role="alert">Penyimpanan audio tidak tersedia. Efek bawaan tetap bisa digunakan.</p>}
      {storage === 'loading' && <p className="audio-settings-status" role="status">Memuat file audio…</p>}
      {message && <p className={`audio-settings-status ${message.error ? 'form-error' : 'form-success'}`} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
      <div className="audio-settings">
        <section className="panel" aria-labelledby="sound-slots-title" aria-busy={busy}>
          <h2 id="sound-slots-title">Efek pertandingan</h2>
          <ul className="audio-items">
            {(Object.keys(soundSlots) as Sound[]).map(slot => {
              const label = soundSlots[slot]
              const sound = sounds.find(item => item.id === slot)
              return (
                <li className="audio-item" key={slot}>
                  <div><strong>{label}</strong><p>{sound?.fileName ?? 'Bawaan'}</p></div>
                  <div className="audio-item-actions">
                    <button className="icon-button" type="button" aria-label={`Dengarkan ${label}`} onClick={() => void test(slot, sound)}><Play size={14} /></button>
                    {filePicker(slot, label)}
                    {sound && <button className="icon-button" type="button" aria-label={`Pulihkan audio ${label}`} disabled={!ready}
                      onClick={() => void discard(slot, 'Efek bawaan dipulihkan.')}><RotateCcw size={15} /></button>}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
        <section className="panel" aria-labelledby="custom-audio-title" aria-busy={busy}>
          <h2 id="custom-audio-title">Suara tambahan</h2>
          <form className="audio-add" onSubmit={add}>
            <label className="field">Nama tombol
              <input value={name} onChange={event => setName(event.target.value)} maxLength={40} disabled={!ready} />
            </label>
            <div className="audio-add-file">
              <label className={`button secondary audio-picker${ready ? '' : ' picker-disabled'}`}>
                <Upload size={15} /> Pilih file
                <input type="file" aria-label="File audio" accept={soundFileTypes} ref={input}
                  onChange={event => setFile(event.target.files?.[0] ?? null)} disabled={!ready} />
              </label>
              {file && <span>{file.name}</span>}
            </div>
            <button className="button primary" type="submit" disabled={!ready || !name.trim() || !file}><Plus size={16} /> Tambah suara</button>
          </form>
          {custom.length > 0 && (
            <ul className="audio-items">
              {custom.map(sound => (
                <li className="audio-item" key={sound.id}>
                  <div><strong>{sound.label}</strong><p>{sound.fileName}</p></div>
                  <div className="audio-item-actions">
                    <button className="icon-button" type="button" aria-label={`Dengarkan ${sound.label}`} onClick={() => void test(undefined, sound)}><Play size={14} /></button>
                    {filePicker(sound.id, sound.label)}
                    <button className="icon-button" type="button" aria-label={`Hapus audio ${sound.label}`} disabled={!ready}
                      onClick={() => void discard(sound.id, 'Suara tambahan dihapus.')}><Trash2 size={15} /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
