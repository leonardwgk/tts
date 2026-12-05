import { useEffect, useState } from 'react'
import { deleteSoundFile, listSoundFiles, saveSoundFile } from '../utils/soundLibrary'
import type { SoundFile } from '../utils/soundLibrary'

export function useSoundboard() {
  const [sounds, setSounds] = useState<SoundFile[]>([])
  const [storage, setStorage] = useState<'loading' | 'ready' | 'unavailable'>('loading')

  useEffect(() => {
    let disposed = false
    listSoundFiles().then(files => {
      if (disposed) return
      setSounds(files)
      setStorage('ready')
    }).catch(() => {
      if (!disposed) setStorage('unavailable')
    })
    return () => { disposed = true }
  }, [])

  async function save(sound: SoundFile) {
    await saveSoundFile(sound)
    setSounds(previous => [...previous.filter(item => item.id !== sound.id), sound])
  }

  async function remove(id: string) {
    await deleteSoundFile(id)
    setSounds(previous => previous.filter(item => item.id !== id))
  }

  return { sounds, storage, save, remove }
}
