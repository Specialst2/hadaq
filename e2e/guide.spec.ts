import { expect, test } from '@playwright/test'
import { fish } from '../src/fish'
import { kuwaitTime } from '../src/marine/model'

test('every fish, language, photo, restriction, season and citation renders', async ({ page }) => {
  await page.goto('/#guide')
  const cards = page.locator('.guide .species')
  await expect(cards).toHaveCount(fish.length)
  for (const lang of ['en', 'ar'] as const) {
    if (lang === 'ar') await page.locator('.lang').click()
    for (const [index, item] of fish.entries()) {
      const card = cards.nth(index)
      await expect(card).toContainText(item.name[lang])
      await card.click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await expect(dialog).toContainText(item.scientific)
      await expect(dialog).toContainText(item.restriction[lang])
      await expect(dialog.locator('.months>span')).toHaveCount(12)
      await expect(dialog.locator('.months>.active')).toHaveCount(item.months.length)
      await dialog.locator('summary').click()
      await expect(dialog.locator('details a')).toHaveCount(item.sources.length + 2)
      await expect(dialog.locator('details')).toContainText(item.license)
      expect(
        await dialog.locator('img').evaluate(async (img: HTMLImageElement) => {
          await img.decode()
          return img.naturalWidth > 0 && img.naturalHeight > 0
        }),
      ).toBeTruthy()
      await dialog.locator('.close').click()
    }
  }
})
test('current month, monthly seasons, Arabic and scientific search, and log shortcut', async ({ page }) => {
  await page.goto('/')
  const month = Number(kuwaitTime().slice(5, 7))
  const now = fish.filter((f) => f.months.includes(month))
  const featured = page.locator('.seasonal .species')
  await expect(featured).toHaveCount(Math.min(4, now.length))
  for (const [i, f] of now.slice(0, 4).entries()) await expect(featured.nth(i)).toContainText(f.name.en)
  await page.locator('.seasonal .link').click()
  const cards = page.locator('.guide .species')
  for (let i = 1; i <= 12; i++) {
    await page.getByLabel('Month', { exact: true }).selectOption(String(i))
    await expect(cards).toHaveCount(fish.filter((f) => f.months.includes(i)).length)
  }
  await page.getByLabel('Season', { exact: true }).selectOption('unknown')
  await expect(cards).toHaveCount(fish.filter((f) => !f.months.length).length)
  await page.getByLabel('Season', { exact: true }).selectOption('out')
  await expect(cards).toHaveCount(fish.filter((f) => f.months.length && !f.months.includes(12)).length)
  await page.getByText('Clear filters').click()
  const field = page.getByRole('textbox')
  for (const name of ['هامور', 'orange-spotted', 'EPINEPHELUS COIOIDES', 'جنعد', 'ميدة', 'Sinkan']) {
    await field.fill(name)
    await expect(cards).toHaveCount(1)
  }
  await field.fill('abcde1234')
  await expect(cards).toHaveCount(0)
  await field.fill('هامور')
  await cards.first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Log catch' }).click()
  await expect(page.locator('select[name=species]')).toHaveValue('hamour')
})
