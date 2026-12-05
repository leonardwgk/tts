import type { Sound } from '../types/game'

export type SoundFile = {
  id: string
  label: string
  fileName: string
  audio: Blob
}

export const soundSlots: Record<Sound, string> = {
  ding: 'Jawaban benar',
  tetot: 'TETOT!',
  drumroll: 'Tabuh dramatis',
  victory: 'Fanfare juara',
  tick: 'Detik terakhir',
  timeup: 'Waktu habis',
}

export const soundFileTypes = 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac'
export const isCustomSound = (sound: SoundFile) => sound.id.startsWith('custom-')

function openLibrary(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('clash-isg-audio', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('sounds', { keyPath: 'id' })
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      database.onversionchange = () => database.close()
      resolve(database)
    }
    request.onblocked = () => reject(new Error('Penyimpanan audio sedang dipakai oleh jendela lain.'))
  })
}

async function runTransaction<T>(mode: IDBTransactionMode, execute: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openLibrary()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction('sounds', mode)
      const request = execute(transaction.objectStore('sounds'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Perubahan penyimpanan dibatalkan.'))
      transaction.oncomplete = () => resolve(request.result)
    })
  } finally {
    database.close()
  }
}

export const listSoundFiles = (): Promise<SoundFile[]> => runTransaction('readonly', store => store.getAll())
export const saveSoundFile = (sound: SoundFile) => runTransaction('readwrite', store => store.put(sound))
export const deleteSoundFile = (id: string) => runTransaction('readwrite', store => store.delete(id))
