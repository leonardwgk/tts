import type { Sound } from '../types/game'

type Output = Set<AudioScheduledSourceNode>
let effects: Output = new Set()
let timer: Output = new Set()
const decoded = new WeakMap<Blob, Promise<AudioBuffer>>()

let context: AudioContext | undefined

export async function unlockAudio() {
  try {
    context ??= new AudioContext()
    if (context.state !== 'running') await context.resume()
    return context.state === 'running'
  } catch {
    return false
  }
}

function wire(output: Output, source: AudioScheduledSourceNode, nodes: AudioNode[]) {
  output.add(source)
  source.onended = () => {
    output.delete(source)
    source.disconnect()
    nodes.forEach(node => node.disconnect())
  }
}

function stop(output: Output) {
  // Disconnect immediately to silence even sources that have yet to start.
  for (const source of output) {
    source.disconnect()
    source.stop()
  }
  output.clear()
}

export function stopEffects() {
  stop(effects)
  effects = new Set()
}

export function stopTimerSound() {
  stop(timer)
  timer = new Set()
}

function readAudio(audio: AudioContext, blob: Blob) {
  const loading = decoded.get(blob)
  if (loading) return loading
  const buffer = blob.arrayBuffer().then(bytes => audio.decodeAudioData(bytes)).catch(error => {
    decoded.delete(blob)
    throw error
  })
  decoded.set(blob, buffer)
  return buffer
}

export async function validateSoundFile(file: File) {
  if (file.size === 0 || file.size > 15 * 1024 * 1024) throw new Error('Pilih file audio berukuran hingga 15 MB.')

  const url = URL.createObjectURL(file)
  const media = new Audio()
  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('File audio tidak dapat dibaca.')), 5000)
      media.onloadedmetadata = () => {
        window.clearTimeout(timeout)
        resolve(media.duration)
      }
      media.onerror = () => {
        window.clearTimeout(timeout)
        reject(new Error('Format audio tidak didukung atau file rusak.'))
      }
      media.preload = 'metadata'
      media.src = url
    })
    if (!Number.isFinite(duration) || duration <= 0 || duration > 120) {
      throw new Error('Durasi audio harus lebih dari 0 detik dan maksimal 2 menit.')
    }
  } finally {
    media.onloadedmetadata = null
    media.onerror = null
    media.removeAttribute('src')
    media.load()
    URL.revokeObjectURL(url)
  }

  try {
    context ??= new AudioContext()
    await readAudio(context, file)
  } catch {
    throw new Error('Format audio tidak didukung atau file rusak.')
  }
}

export async function playEffect(sound?: Sound, file?: Blob) {
  stopEffects()
  const output = effects
  if (!(await unlockAudio())) return false
  return playOn(output, sound, file, () => output === effects)
}

export function playTimerSound(sound: 'tick' | 'timeup', file?: Blob) {
  stopTimerSound()
  const output = timer
  return playOn(output, sound, file, () => output === timer)
}

async function playOn(output: Output, sound: Sound | undefined, file: Blob | undefined, isCurrent: () => boolean) {
  const audio = context
  if (!audio || audio.state !== 'running') return false
  if (file) {
    try {
      const buffer = await readAudio(audio, file)
      if (!isCurrent()) return true
      const source = audio.createBufferSource()
      source.buffer = buffer
      source.connect(audio.destination)
      source.start(0, 0, sound === 'tick' ? Math.min(buffer.duration, 0.95) : buffer.duration)
      wire(output, source, [])
      return true
    } catch {
      if (sound && isCurrent()) synthesize(audio, output, sound)
      return false
    }
  }
  if (sound && isCurrent()) synthesize(audio, output, sound)
  return true
}

function tone(audio: AudioContext, output: Output, start: number, length: number, frequency: number,
  volume: number, type: OscillatorType = 'sine', endFrequency = frequency) {
  const voice = audio.createOscillator()
  const envelope = audio.createGain()
  voice.type = type
  voice.frequency.setValueAtTime(frequency, start)
  voice.frequency.exponentialRampToValueAtTime(endFrequency, start + length)
  envelope.gain.setValueAtTime(0.0001, start)
  envelope.gain.exponentialRampToValueAtTime(volume, start + 0.012)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(envelope).connect(audio.destination)
  wire(output, voice, [envelope])
  voice.start(start)
  voice.stop(start + length)
}

function snare(audio: AudioContext, output: Output, start: number, noise: AudioBuffer, volume: number) {
  const hit = audio.createBufferSource()
  const band = audio.createBiquadFilter()
  const envelope = audio.createGain()
  hit.buffer = noise
  band.type = 'bandpass'
  band.frequency.value = 2000
  envelope.gain.setValueAtTime(volume, start)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.13)
  hit.connect(band).connect(envelope).connect(audio.destination)
  wire(output, hit, [band, envelope])
  hit.start(start)
}

function synthesize(audio: AudioContext, output: Output, sound: Sound) {
  const now = audio.currentTime + 0.01

  switch (sound) {
    case 'ding':
      ;[523.25, 659.25, 783.99].forEach((note, i) => tone(audio, output, now + i * 0.055, 0.72, note, 0.12, 'triangle'))
      break
    case 'tetot':
      tone(audio, output, now, 0.49, 143, 0.2, 'sawtooth', 75)
      tone(audio, output, now + 0.07, 0.42, 111, 0.095, 'square', 69)
      break
    case 'drumroll': {
      const noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.15), audio.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      for (let i = 0; i < 17; i++) snare(audio, output, now + i * (0.108 - i * 0.0018), noise, 0.09 + i * 0.011)
      tone(audio, output, now + 1.42, 0.31, 92, 0.2, 'triangle', 50)
      break
    }
    case 'victory':
      ;[392, 523.25, 659.25, 783.99, 1046.5].forEach((note, i) => {
        tone(audio, output, now + i * 0.12, i === 4 ? 1.05 : 0.35, note, 0.085, 'sawtooth')
        tone(audio, output, now + i * 0.12, 0.51, note / 2, 0.11, 'triangle')
      })
      break
    case 'tick':
      tone(audio, output, now, 0.082, 950, 0.08, 'triangle')
      break
    case 'timeup':
      tone(audio, output, now, 0.46, 880, 0.15, 'square', 430)
      tone(audio, output, now + 0.13, 0.38, 660, 0.08, 'triangle', 330)
      break
  }
}
