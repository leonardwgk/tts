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

function tone(audio: AudioContext, start: number, length: number, frequency: number,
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
  voice.start(start)
  voice.stop(start + length)
}

function snare(audio: AudioContext, start: number, noise: AudioBuffer, volume: number) {
  const hit = audio.createBufferSource()
  const band = audio.createBiquadFilter()
  const envelope = audio.createGain()
  hit.buffer = noise
  band.type = 'bandpass'
  band.frequency.value = 2000
  envelope.gain.setValueAtTime(volume, start)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.13)
  hit.connect(band).connect(envelope).connect(audio.destination)
  hit.start(start)
}

export function playSound(sound: 'ding' | 'tetot' | 'drumroll' | 'victory' | 'tick' | 'timeup') {
  if (!context || context.state !== 'running') return
  const audio = context
  const now = audio.currentTime + 0.01

  switch (sound) {
    case 'ding':
      ;[523.25, 659.25, 783.99].forEach((note, i) => tone(audio, now + i * 0.055, 0.72, note, 0.12, 'triangle'))
      break
    case 'tetot':
      tone(audio, now, 0.49, 143, 0.2, 'sawtooth', 75)
      tone(audio, now + 0.07, 0.42, 111, 0.095, 'square', 69)
      break
    case 'drumroll': {
      const noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.15), audio.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      for (let i = 0; i < 17; i++) snare(audio, now + i * (0.108 - i * 0.0018), noise, 0.09 + i * 0.011)
      tone(audio, now + 1.42, 0.31, 92, 0.2, 'triangle', 50)
      break
    }
    case 'victory':
      ;[392, 523.25, 659.25, 783.99, 1046.5].forEach((note, i) => {
        tone(audio, now + i * 0.12, i === 4 ? 1.05 : 0.35, note, 0.085, 'sawtooth')
        tone(audio, now + i * 0.12, 0.51, note / 2, 0.11, 'triangle')
      })
      break
    case 'tick':
      tone(audio, now, 0.082, 950, 0.08, 'triangle')
      break
    case 'timeup':
      tone(audio, now, 0.46, 880, 0.15, 'square', 430)
      tone(audio, now + 0.13, 0.38, 660, 0.08, 'triangle', 330)
      break
  }
}
