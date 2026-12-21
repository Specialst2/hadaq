import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { kuwaitTime } from '../src/marine/model'

async function openCatch(page: Page) {
  await page.locator('.quickCatch').click()
  await expect(page.getByRole('dialog')).toBeVisible()
}
async function removeItem(page: Page) {
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await dialog.locator('.j-remove').click()
  await expect(dialog).toHaveCount(0)
}

test('trip and catch create, validation, photo, history, edits, statistics, export and deletion', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#log')
  const dialog = page.getByRole('dialog')
  const field = (name: string) => dialog.locator('[name=' + name + ']')
  const tab = (name: string) => page.locator('.j-tabs').getByText(name, { exact: true })
  const save = () => dialog.locator('[type=submit]').click()
  const row = page.locator('.j-list .j-row')
  await expect(page.getByText('No catches yet')).toBeVisible()
  await page.getByRole('button', { name: 'Add trip', exact: true }).click()
  await field('name').fill('Reef day')
  await field('spot').fill('Private mooring')
  await field('location').selectOption('kubbar')
  await save()
  await expect(row).toContainText('Reef day')
  await row.click()
  await dialog.getByText('Edit').click()
  await field('name').fill('Island trip')
  await save()
  await expect(row).toContainText('Island trip')
  await row.click()
  await dialog.getByText('Add a catch to this trip', { exact: false }).click()
  await expect(field('spot')).toHaveValue('Private mooring')
  await expect(field('location')).toHaveValue('kubbar')
  await save()
  expect(await field('species').evaluate((el) => el.matches(':invalid'))).toBeTruthy()
  await field('species').selectOption('hamour')
  await field('weight').fill('-3')
  await save()
  expect(await field('weight').evaluate((el) => el.matches(':invalid'))).toBeTruthy()
  await field('weight').fill('4.3')
  await field('length').fill('67')
  await field('bait').fill('Squid')
  await field('method').fill('Handline')
  await field('notes').fill('First cast')
  await field('photo').setInputFiles({
    name: 'not-an-image.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('bad'),
  })
  await expect(dialog.getByRole('alert')).toBeVisible()
  await field('photo').setInputFiles('public/fish/hamour.webp')
  await expect(dialog.locator('.j-thumb img')).toBeVisible()
  await save()
  await expect(row).toContainText('Hamour')
  await expect(page.locator('.j-notice')).toContainText('marine estimates')
  await page.reload()
  await expect(row.locator('img')).toBeVisible()
  await row.click()
  for (const text of [
    'Private mooring',
    'First cast',
    'Island trip',
    '4.3 kg',
    '67 cm',
    'Handline',
    'Forecast model',
    'EOT20',
    'Squid',
  ])
    await expect(dialog).toContainText(text)
  await dialog.getByText('Edit').click()
  await field('weight').fill('4.6')
  await save()
  await expect(row).toContainText('4.6 kg')
  await openCatch(page)
  await field('species').selectOption('hamour')
  await field('bait').fill('Squid')
  await field('time').fill('2024-06-03T06:27')
  const lookup = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/api/forecast'))
  await save()
  expect((await lookup).postDataJSON()).toEqual({ location: 'kuwait-bay', date: '2024-06-03' })
  await expect(row).toHaveCount(2)
  await row.last().click()
  await expect(dialog).toContainText('Historical model')
  await expect(dialog).toContainText('2024')
  await dialog.locator('.close').click()
  await openCatch(page)
  await field('species').selectOption('other')
  await field('custom').fill('Unknown bream')
  await field('bait').fill('Shrimp')
  await field('time').fill('1938-08-08T12:09')
  await save()
  await expect(row).toHaveCount(3)
  await row.last().click()
  await expect(dialog).toContainText('Marine data was unavailable')
  await dialog.locator('.close').click()
  await expect(page.locator('.j-totals dd')).toHaveText(['3', '1', '4.6 kg', '2'])
  await tab('Stats').click()
  await expect(page.locator('.j-record').first()).toContainText('4.6 kg')
  await expect(page.locator('.j-leader').nth(1)).toContainText('Squid · 2')
  await expect(page.locator('.j-metrics')).toContainText('More data needed')
  await expect(page.locator('.j-history li')).toHaveCount(12)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export' }).click()
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(data.catches.length).toBe(3)
  expect(data.catches[0].trip_id).toBe(data.trips[0].id)
  expect(data.photos[data.catches[0].photo]).toMatch(/^data:image\/jpeg;base64,/)
  expect(data.catches[1].conditions.time).toBe('2024-06-03T06:00')
  expect(data.catches[2].conditions).toBeNull()
  await tab('Trips').click()
  await row.click()
  await removeItem(page)
  await expect(page.getByText('No trips yet')).toBeVisible()
  await tab('Catches').click()
  await expect(row).toHaveCount(3)
  for (let i = 3; i > 0; i--) {
    await row.first().click()
    await removeItem(page)
    await expect(row).toHaveCount(i - 1)
  }
  await page.reload()
  await expect(page.getByText('No catches yet')).toBeVisible()
  expect(errors).toEqual([])
})

test('offline launch includes the guide and read/write device log, never private responses', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expect(page.locator('.outlook')).toBeVisible()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 })
  const assets = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys()).find((name) => name.startsWith('hadaq-'))!)
    return (await cache.keys()).map((req) => new URL(req.url).pathname)
  })
  expect(assets.filter((p) => p.startsWith('/fish/'))).toHaveLength(12)
  expect(assets.some((p) => p.startsWith('/api/'))).toBeFalsy()
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()
  expect(manifest.display).toBe('standalone')
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBeTruthy()
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.notice').first()).toContainText('Offline')
  await expect(page.locator('.outlook')).toBeVisible()
  await page.locator('nav a[href="#guide"]').click()
  await page.locator('.species').first().click()
  await expect(page.locator('.fullPhoto img')).toBeVisible()
  await page.locator('.fullPhoto img').evaluate(async (img: HTMLImageElement) => img.decode())
  await page.locator('dialog .primary').click()
  await page.locator('input[name=weight]').fill('1.25')
  await page.getByRole('button', { name: 'Save catch' }).click()
  await expect(page.locator('.j-row')).toContainText('1.25 kg')
  await page.reload()
  await expect(page.locator('.j-row')).toContainText('1.25 kg')
  await page.locator('.j-row').click()
  await expect(page.getByRole('dialog')).toContainText(kuwaitTime().slice(0, 4))
  await context.setOffline(false)
})
