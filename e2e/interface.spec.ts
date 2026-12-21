import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

test('bilingual navigation, responsive layouts, contrast and accessible controls', async ({
  page,
  browserName,
}) => {
  const failures: string[] = []
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('/')
  await expect(page.locator('.outlook')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const performance = await page.evaluate(() => ({
    bytes: (window.performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter((entry) => entry.name.includes('.js'))
      .reduce((total, entry) => total + entry.encodedBodySize, 0),
    dom: Math.round(
      (window.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)
        .domContentLoadedEventEnd,
    ),
  }))
  console.log(browserName, 'initial JS transfer (bytes), DOM ready (ms)', performance)
  for (const rtl of [false, true]) {
    if (rtl) {
      await page.locator('.theme').click()
      await page.locator('.lang').click()
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    }
    for (const [route, selector] of Object.entries({
      home: '.hero',
      forecast: '.hourly',
      guide: '.guide',
      log: '.j-totals',
    })) {
      await page.locator('nav a[href="#' + route + '"]').click()
      await expect(page.locator(selector)).toBeVisible()
      await expect(page.locator('h1')).toBeVisible()
      if (route === 'home') await expect(page.locator('.outlook')).toBeVisible()
      const widths = browserName === 'chromium' ? [320, 375, 430, 600, 768, 820, 1024, 1440] : [320, 390, 430]
      for (const width of widths) {
        await page.setViewportSize({ width, height: 850 })
        const dimensions = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
          metrics: Array.from(document.querySelectorAll('.metrics>div')).filter((el) => {
            const bounds = el.getBoundingClientRect()
            const hero = document.querySelector('.hero')!.getBoundingClientRect()
            return bounds.x < hero.x || bounds.right > hero.right
          }).length,
          missing: Array.from(document.querySelectorAll('button,a,select,textarea,input')).filter(
            (el) =>
              !el.textContent?.trim() &&
              !el.getAttribute('aria-label') &&
              !el.closest('label') &&
              !el.getAttribute('placeholder'),
          ).length,
        }))
        expect(dimensions, route + ' ' + width + ' RTL ' + rtl).toEqual({
          overflow: 0,
          metrics: 0,
          missing: 0,
        })
      }
      if (browserName === 'chromium') {
        const results = await new AxeBuilder({ page }).analyze()
        for (const v of results.violations)
          failures.push(
            [
              rtl ? 'ar' : 'en',
              route,
              v.id,
              v.nodes.length,
              v.nodes[0].target.join(' '),
              v.nodes[0].failureSummary,
            ].join(' '),
          )
      }
    }
  }
  expect(errors).toEqual([])
  expect(failures).toEqual([])
})

test('location picker, smallest phone and Arabic marine controls', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/')
  await expect(page.locator('.outlook')).toBeVisible()
  await page.locator('.state').click()
  await expect(page.getByRole('dialog')).toContainText('model estimates')
  await page.locator('dialog .finish').click()
  await page.locator('.location').click()
  await expect(page.locator('.areaList button')).toHaveCount(10)
  await page.locator('.areaList button').last().click()
  await expect(page.locator('.location')).toHaveText('Umm Al-Maradim Island')
  await expect(page.locator('.outlook')).toBeVisible()
  await page.locator('.lang').click()
  await expect(page.locator('.location')).toHaveText('جزيرة أم المرادم')
  await page.locator('.switcher button').nth(1).click()
  const box = await page.locator('.scrub').boundingBox()
  expect(box).toBeTruthy()
  await page.locator('.scrub').click({ position: { x: box!.width / 4, y: box!.height / 2 } })
  await expect(page.locator('.tooltip')).toContainText('ص')
  await page.locator('.quickCatch').click()
  await expect(page.locator('select[name=location]')).toHaveValue('umm-al-maradim')
  await page.locator('[name=species]').selectOption('subaiti')
  await page.locator('[name=weight]').fill('1.8')
  await page.locator('dialog button[type=submit]').click()
  await expect(page.locator('.j-row')).toContainText('سبيطي')
  await page.locator('.j-row').click()
  await expect(page.locator('dialog')).toContainText('حالة البحر')
  await page.locator('dialog .close').click()
  await page.locator('.j-tabs button').last().click()
  await expect(page.locator('.j-stats')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})
