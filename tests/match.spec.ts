import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const snapshot = 'clash-isg-2026-game-v1'

test('projector follows scores, clue reveals, and cues and recovers on reload', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  context.on('page', tab => tab.on('pageerror', error => errors.push(error.message)))
  await page.goto('/control')

  const popup = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Buka Layar Proyektor (Stage)' }).click()
  const stage = await popup
  await expect(stage.getByRole('heading', { name: 'Babak Utama' })).toBeVisible()
  await expect(stage.locator('.tile-letter')).toHaveCount(0)
  await expect(stage.getByRole('button')).toHaveCount(0)

  const clue = page.locator('.control-clue').first()
  const answer = await clue.locator('.clue-answer strong').innerText()
  await clue.getByRole('button', { name: 'Sorot Soal' }).click()
  await expect(stage.locator('.tile-highlight')).toHaveCount(answer.length)
  await expect(stage.locator('.tile-letter')).toHaveCount(0)
  await clue.getByRole('button', { name: 'Buka Jawaban' }).click()
  await expect(stage.locator('.tile-letter')).toHaveCount(answer.length)
  expect((await stage.locator('.tile-letter').allTextContents()).join('')).toEqual(answer)

  await page.getByRole('button', { name: 'Yeti tambah 40 poin' }).click()
  await page.getByRole('button', { name: 'Yeti tambah 10 poin' }).click()
  await page.getByRole('button', { name: 'Yeti kurangi 20 poin' }).click()
  await page.getByRole('spinbutton', { name: 'Penyesuaian poin Yeti' }).fill('75')
  await page.getByRole('button', { name: 'Terapkan poin Yeti' }).click()
  const first = stage.locator('.standing').first()
  await expect(first).toContainText('Yeti')
  await expect(first.locator('.points')).toHaveText('105')

  await stage.reload()
  await page.reload()
  await expect(first.locator('.points')).toHaveText('105')
  await expect(stage.locator('.tile-letter')).toHaveCount(answer.length)
  await clue.getByRole('button', { name: 'Sembunyikan' }).click()
  await expect(stage.locator('.tile-letter')).toHaveCount(0)

  await page.getByRole('button', { name: 'Fanfare Juara' }).click()
  await expect(stage.getByRole('status')).toContainText('Yeti')
  await page.getByRole('button', { name: 'Picu TETOT!' }).click()
  await expect(stage.getByRole('alert')).toContainText('TETOT!')
  await expect(stage.getByRole('status')).toHaveCount(0)
  await expect(stage.getByRole('alert')).toHaveCount(0)

  page.once('dialog', dialog => dialog.dismiss())
  await page.getByRole('button', { name: 'Reset Skor' }).click()
  await expect(first.locator('.points')).toHaveText('105')
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Reset Skor' }).click()
  await expect(first.locator('.points')).toHaveText('0')
  expect(errors).toEqual([])
})

test('countdown survives a reload and works with the storage-event fallback', async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(window, 'BroadcastChannel', { value: undefined }))
  const stage = await context.newPage()
  await stage.goto('/stage')
  await page.goto('/control')
  const clock = stage.getByRole('timer')
  await page.getByRole('button', { name: '20 mnt' }).click()
  await expect(clock).toHaveText('20:00')
  await page.getByRole('button', { name: '10 dtk' }).click()
  await page.getByRole('button', { name: 'Mulai' }).click()
  await expect(clock).toHaveText('00:09')
  await page.getByRole('button', { name: 'Jeda' }).click()
  await expect(clock).toHaveText(await page.getByRole('timer').innerText())
  await page.getByRole('button', { name: 'Mulai' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Jeda' })).toBeVisible()
  await expect(clock).toHaveText('00:00', { timeout: 11_000 })
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(clock).toHaveText('00:10')
})

test('editor validates input, protects a draft, and supports JSON export and import', async ({ page, context }) => {
  const stage = await context.newPage()
  await stage.goto('/')
  await page.goto('/control')
  await page.getByRole('button', { name: 'Paket Soal', exact: true }).click()
  await page.getByRole('textbox', { name: 'Nama paket' }).fill('Babak Rebutan')
  await page.getByRole('button', { name: 'Tambah Soal' }).click()
  await page.getByRole('button', { name: 'Buat Ulang Tata Letak' }).click()
  await expect(page.getByRole('alert')).toContainText('Jawaban 11')
  const row = page.locator('.editor-entry').last()
  await row.getByRole('textbox', { name: 'Jawaban' }).fill('PESAWAT')
  await row.getByRole('textbox', { name: 'Petunjuk' }).fill('Mengangkut penumpang lewat udara.')
  await page.getByRole('button', { name: 'Buat Ulang Tata Letak' }).click()
  await expect(page.getByRole('status')).toContainText('Tata letak baru siap ditinjau.')

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Ekspor JSON' }).click()
  const json = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(json.title).toBe('Babak Rebutan')
  expect(json.entries).toHaveLength(11)

  const tieBreaker = { version: 1, seed: 73, title: 'Tie-Breaker', entries: [
    { answer: 'KOPI', clue: 'Teman rapat.', explanation: 'Tanpa gula.' },
    { answer: 'PILOT', clue: 'Penerbang.' },
  ] }
  const chooseFile = () => page.getByLabel('Pilih paket soal JSON').setInputFiles({
    name: 'tie-breaker.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(tieBreaker)),
  })
  page.once('dialog', dialog => dialog.dismiss())
  await chooseFile()
  await expect(page.getByRole('button', { name: 'Terapkan ke Panggung' })).toBeEnabled()
  await expect(stage.getByRole('heading', { name: 'Babak Utama' })).toBeVisible()
  await page.getByRole('button', { name: 'Terapkan ke Panggung' }).click()
  await expect(stage.getByRole('heading', { name: 'Babak Rebutan' })).toBeVisible()
  await chooseFile()
  await expect(stage.getByRole('heading', { name: 'Tie-Breaker' })).toBeVisible()
  await page.getByRole('button', { name: 'Pertandingan' }).click()
  for (const direction of [/Mendatar/, /Menurun/]) {
    await page.getByRole('button', { name: direction }).click()
    await page.getByRole('button', { name: 'Buka Jawaban' }).click()
  }
  await expect(stage.locator('.tile-letter')).toHaveCount(8)
  await page.reload()
  await expect(page.locator('.active-puzzle')).toContainText('Tie-Breaker')
})

test('invalid stored sessions fall back to the default puzzle', async ({ page }) => {
  await page.goto('/control')
  await page.evaluate(key => localStorage.setItem(key, JSON.stringify({
    version: 1, puzzle: { clues: [{ id: '0' }] }, scores: {}, revealed: {}, timer: {},
  })), snapshot)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ruang Kendali' })).toBeVisible()
  await expect(page.locator('.active-puzzle')).toContainText('Babak Utama')
  await page.getByRole('button', { name: 'PEKKA tambah 40 poin' }).click()
  const stage = await page.context().newPage()
  await stage.goto('/stage')
  await expect(stage.locator('.standing').first().locator('.points')).toHaveText('40')
})

test('a projector reload retrieves volatile scores from the open operator panel', async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get: () => { throw new DOMException('Storage disabled', 'SecurityError') },
  }))
  await page.goto('/control')
  await expect(page.getByRole('alert')).toContainText('Penyimpanan browser tidak tersedia')
  await page.getByRole('button', { name: 'Yeti tambah 40 poin' }).click()
  const stage = await context.newPage()
  await stage.goto('/stage')
  const first = stage.locator('.standing').first()
  await expect(first).toContainText('Yeti')
  await expect(first.locator('.points')).toHaveText('40')
  await stage.reload()
  await expect(first.locator('.points')).toHaveText('40')
  await page.getByRole('button', { name: 'Yeti tambah 10 poin' }).click()
  await expect(first.locator('.points')).toHaveText('50')
})

test('stage fits the projector and operator panels fit narrow screens', async ({ page }) => {
  await page.goto('/stage')
  for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 576]]) {
    await page.setViewportSize({ width, height })
    const fits = await page.evaluate(() => {
      const index = document.querySelector('.clue-index')!.getBoundingClientRect()
      return index.bottom <= innerHeight && document.documentElement.scrollHeight <= innerHeight
    })
    expect(fits, `the stage fits at ${width}×${height}`).toBe(true)
  }
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/control')
  for (const name of ['Pertandingan', 'Paket Soal', 'Soundboard']) {
    await page.getByRole('button', { name, exact: true }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }
})
