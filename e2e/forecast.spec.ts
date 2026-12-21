import { expect, test } from '@playwright/test'
import { locations, kuwaitTime, type Forecast } from '../src/marine/model'
import { clock, numberText } from '../src/format'

test('real seven-day measurements and interactive series at every area', async ({
  page,
  request,
  browserName,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  // Compare the same five-minute tide sample even if an area loads across a time boundary.
  const instant = new Date()
  const time = kuwaitTime(instant)
  await page.clock.setFixedTime(instant)
  await page.goto('/')
  await expect(page.locator('.outlook')).toBeVisible()
  const areas = browserName === 'webkit' ? [locations[0], locations[9]] : locations
  for (const area of areas) {
    if (area !== locations[0]) {
      await page.locator('.location').click()
      await page.locator('.areaList button').filter({ hasText: area.en }).click()
      await expect(page.locator('.location')).toContainText(area.en)
      await expect(page.locator('.outlook')).toBeVisible()
    }
    const source: Forecast = await page.evaluate(
      (id) => JSON.parse(localStorage.getItem('hadaq.marine.v1.' + id)!),
      area.id,
    )
    expect(source.location).toBe(area.id)
    expect(source.days.length).toBe(7)
    expect(source.days[0].date).toBe(time.slice(0, 10))
    const rows = source.days.flatMap((d) => d.hours)
    expect(rows).toHaveLength(168)
    for (const key of ['wave', 'waveDir', 'wind', 'windDir', 'gust', 'sst', 'tide', 'seaLevel'] as const)
      expect(
        rows.every((h) => Number.isFinite(h[key])),
        area.id + ' ' + key,
      ).toBeTruthy()
    const current = rows.find((h) => h.time.slice(0, 13) === time.slice(0, 13))!
    const metrics = await page.locator('.metrics strong>bdi').allTextContents()
    const tideIndex = Number(time.slice(11, 13)) * 12 + Math.floor(Number(time.slice(14)) / 5)
    expect(metrics).toEqual([
      numberText(current.wave, 2),
      numberText(current.wind, 0),
      numberText(current.sst),
      numberText(source.days[0].tide5m![tideIndex], 2),
    ])
    await expect(page.locator('.sunTimes strong').first()).toHaveText(clock(source.days[0].sunrise, 'en'))
    const next = source.days.flatMap((d) => d.tides).find((e) => e.time >= time)!
    await expect(page.locator('.rangeRow')).toContainText(clock(next.time, 'en'))
  }
  await page.getByRole('link', { name: 'Full forecast' }).click()
  await expect(page.locator('.week button')).toHaveCount(7)
  await expect(page.locator('.hourly tbody tr')).toHaveCount(24)
  const area = areas.at(-1)!
  const data: Forecast = await page.evaluate(
    (id) => JSON.parse(localStorage.getItem('hadaq.marine.v1.' + id)!),
    area.id,
  )
  for (const index of [0, 1, 2, 3, 4, 5, 6]) {
    await page.locator('.week button').nth(index).click()
    await expect(page.locator('.week button').nth(index)).toHaveAttribute('aria-pressed', 'true')
    const row = data.days[index].hours[11]
    await expect(page.locator('.hourly tbody tr').nth(11)).toContainText(numberText(row.sst))
    if (index === 6)
      for (const [i, key] of (['tide', 'wave', 'wind', 'seaLevel'] as const).entries()) {
        await page.locator('.switcher button').nth(i).click()
        const slider = page.getByRole('slider')
        await slider.focus()
        await slider.press('Home')
        await expect(slider).toHaveValue('0')
        await slider.press('ArrowRight')
        await expect(page.locator('.tooltip')).toContainText(
          numberText(data.days[index].hours[1][key], key === 'wind' ? 0 : 2),
        )
        await expect(slider).toHaveAttribute('aria-valuetext', /1:00 AM/)
      }
  }
  let fetches = 0
  page.on('request', (req) => {
    if (req.url().includes('/api/forecast?')) fetches++
  })
  await page.reload()
  await expect(page.locator('.outlook')).toBeVisible()
  await expect(page.locator('.location')).toHaveText(area.en)
  expect(fetches).toBe(0)
  await page.locator('.update').click()
  await expect.poll(() => fetches).toBeGreaterThanOrEqual(1)
  expect((await request.get('/api/forecast?location=unlisted')).status()).toBe(400)
  expect(
    (await request.post('/api/forecast', { data: { location: area.id, date: '2070-02-30' } })).status(),
  ).toBe(400)
  expect(errors).toEqual([])
})
test.describe('Injected failures', () => {
  // WebKit delegates the request to the installed worker before Playwright can intercept it.
  test.use({ serviceWorkers: 'block' })
  test('outage, recovery, missing measurements and stale fallback', async ({ page }) => {
    const pattern = '**/api/forecast?*'
    await page.route(pattern, (r) => r.abort())
    await page.goto('/')
    await expect(page.locator('.notice')).toContainText('No forecast available')
    await expect(page.locator('.metrics strong>bdi')).toHaveText(['—', '—', '—', '—'])
    await page.unroute(pattern)
    await page.locator('.notice button').click()
    await expect(page.locator('.outlook')).toBeVisible()
    await page.evaluate(() => {
      const k = 'hadaq.marine.v1.kuwait-bay'
      const f = JSON.parse(localStorage.getItem(k)!)
      f.updatedAt = new Date(Date.now() - 8 * 3600000).toISOString()
      localStorage.setItem(k, JSON.stringify(f))
    })
    await page.route(pattern, (r) => r.fulfill({ status: 503 }))
    await page.reload()
    await expect(page.locator('.notice')).toContainText('outdated')
    await page.unroute(pattern)
    await page.route(pattern, async (route) => {
      const response = await route.fetch()
      const f: Forecast = await response.json()
      f.partial = true
      f.tideSource = null
      f.days.forEach((d) => {
        d.tides = []
        d.hours.forEach((h) => {
          h.tide = null
          h.tideDirection = null
          h.wave = null
          h.sst = null
        })
      })
      await route.fulfill({ response, json: f })
    })
    await page.locator('.update').click()
    await expect(page.locator('.notice')).toContainText('unavailable')
    await page.locator('.switcher button').first().click()
    await expect(page.locator('.noChart')).toContainText('Astronomical tides unavailable')
    await page.locator('.switcher button').nth(1).click()
    await expect(page.locator('.noChart')).toContainText('No forecast')
    await expect(page.locator('.metrics strong>bdi').nth(2)).toHaveText('—')
  })
})
