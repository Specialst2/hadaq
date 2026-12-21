import { chromium, webkit } from 'playwright'
import { mkdir } from 'node:fs/promises'
const port = process.env.PORT || 3000
const browser = await (process.env.WEBKIT ? webkit : chromium).launch({ headless: true })
try {
  await mkdir('test-results/screens', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  page.on('pageerror', (err) => console.error(err))
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) console.log(msg.text().slice(0, 300))
  })
  page.on('requestfailed', (r) => console.log('failed', r.url(), r.failure()))
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.waitForSelector('.outlook', { timeout: 18000 })
  await page.evaluate(() => document.fonts.ready)
  console.log((await page.locator('body').innerText()).slice(0, 1100))
  const sizes = (process.argv[2] || '1440,390').split(',').map(Number)
  const routes = (process.argv[3] || 'home').split(',')
  if (process.env.DARK) await page.locator('.theme').click()
  if (process.env.AR) await page.locator('.lang').click()
  for (const route of routes) {
    await page.locator('.mainNav a[href="#' + route + '"]').click()
    await page.waitForSelector({ home: '.hero', guide: '.guide', forecast: '.hourly', log: '.j-box' }[route])
    for (const width of sizes) {
      await page.setViewportSize({ width, height: width < 700 ? 844 : 960 })
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          Array.from(document.images).map((i) => {
            i.loading = 'eager'
            return i.decode().catch(() => {})
          }),
        )
      })
      await page.waitForTimeout(350)
      const name = (process.env.AR ? 'ar-' : '') + (process.env.DARK ? 'dark-' : '') + route + '-' + width
      console.log(name, await page.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight]))
      await page.screenshot({ path: 'test-results/screens/' + name + '.png', fullPage: width > 760 })
    }
  }
} finally {
  await browser.close()
}
