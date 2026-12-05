import { expect, test } from '@playwright/test'

function wave(name: string) {
  const rate = 8000
  const buffer = Buffer.alloc(44 + rate * 8 * 2)
  buffer.write('RIFF')
  buffer.writeUInt32LE(buffer.length - 8, 4)
  buffer.write('WAVEfmt ', 8)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(rate, 24)
  buffer.writeUInt32LE(rate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(buffer.length - 44, 40)
  return { name, mimeType: 'audio/wav', buffer }
}

test('local audio can be added, replaced, played, stopped, and restored across reloads', async ({ page, context }) => {
  await page.addInitScript(() => {
    const bufferStart = AudioBufferSourceNode.prototype.start
    const oscillatorStart = OscillatorNode.prototype.start
    const marker = (key: string) => {
      const value = Number(document.documentElement.dataset[key] ?? 0)
      document.documentElement.dataset[key] = String(value + 1)
    }
    AudioBufferSourceNode.prototype.start = function (...args) {
      this.addEventListener('ended', () => marker('buffersEnded'), { once: true })
      bufferStart.apply(this, args)
      marker('buffers')
    }
    OscillatorNode.prototype.start = function (...args) {
      oscillatorStart.apply(this, args)
      marker('oscillators')
    }
  })

  await page.goto('/control')
  await page.getByRole('button', { name: 'Soundboard', exact: true }).click()
  const html = page.locator('html')
  const tetot = page.getByLabel('Ganti audio TETOT!')
  await tetot.setInputFiles({ name: 'rusak.wav', mimeType: 'audio/wav', buffer: Buffer.from('bukan audio') })
  await expect(page.getByRole('alert')).toContainText('Format audio tidak didukung')
  await tetot.setInputFiles(wave('buzzer.wav'))
  await expect(page.getByText('buzzer.wav')).toBeVisible()
  await page.getByLabel('Nama tombol').fill('Jingle ronde')
  await page.getByLabel('File audio', { exact: true }).setInputFiles(wave('jingle.wav'))
  await page.getByRole('button', { name: 'Tambah suara' }).click()
  await expect(page.getByText('jingle.wav')).toBeVisible()
  await page.getByLabel('Ganti audio Jingle ronde').setInputFiles(wave('jingle-baru.wav'))
  await expect(page.getByText('jingle-baru.wav')).toBeVisible()

  await page.reload()
  await page.getByRole('button', { name: 'Jingle ronde' }).click()
  await expect(html).toHaveAttribute('data-buffers', '1')
  await page.getByRole('button', { name: 'Hentikan audio' }).click()
  await expect(html).toHaveAttribute('data-buffers-ended', '1', { timeout: 2500 })

  const stage = await context.newPage()
  await stage.goto('/stage')
  await page.getByRole('button', { name: 'Picu TETOT!' }).click()
  await expect(stage.getByRole('alert')).toContainText('TETOT!')
  await expect(html).toHaveAttribute('data-buffers', '2')
  await expect(html).not.toHaveAttribute('data-oscillators')

  await page.getByRole('button', { name: 'Soundboard', exact: true }).click()
  await expect(page.getByText('jingle-baru.wav')).toBeVisible()
  await page.getByRole('button', { name: 'Pulihkan audio TETOT!' }).click()
  await expect(page.getByText('buzzer.wav')).toHaveCount(0)
  await page.getByRole('button', { name: 'Dengarkan TETOT!' }).click()
  await expect(html).toHaveAttribute('data-oscillators', '2')
  await page.getByRole('button', { name: 'Hapus audio Jingle ronde' }).click()
  await expect(page.getByText('jingle-baru.wav')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Jingle ronde' })).toHaveCount(0)
})

test('the countdown plays uploaded tick and expiry sounds', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args)
      const key = args[2] === 0.95 ? 'ticks' : 'expiry'
      document.documentElement.dataset[key] = String(Number(document.documentElement.dataset[key] ?? 0) + 1)
    }
  })
  await page.goto('/control')
  await page.getByRole('button', { name: 'Soundboard', exact: true }).click()
  await page.getByLabel('Ganti audio Detik terakhir').setInputFiles(wave('tick.wav'))
  await expect(page.getByText('tick.wav')).toBeVisible()
  await page.getByLabel('Ganti audio Waktu habis').setInputFiles(wave('selesai.wav'))
  await expect(page.getByText('selesai.wav')).toBeVisible()
  await page.getByRole('button', { name: 'Pertandingan' }).click()
  await page.getByRole('button', { name: '10 dtk' }).click()
  await page.getByRole('button', { name: 'Mulai' }).click()
  await expect(page.getByRole('timer')).toHaveText('00:00', { timeout: 12_000 })
  await expect(page.locator('html')).toHaveAttribute('data-ticks', '5')
  await expect(page.locator('html')).toHaveAttribute('data-expiry', '1')
})
