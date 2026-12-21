import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { fish } from '../src/fish'

test('catalogue preserves Kuwait names, distinct identifiers and bilingual source-backed entries', () => {
  assert.ok(fish.length >= 12)
  for (const key of ['id', 'scientific', 'photo', 'photoSource'] as const) {
    assert.equal(new Set(fish.map((item) => item[key])).size, fish.length, key)
  }
  for (const item of fish) {
    assert.match(item.id, /^[a-z][a-z-]*$/)
    assert.match(item.scientific, /^[A-Z][a-z]+ [a-z]+$/)
    for (const field of [
      'name',
      'description',
      'bait',
      'habitat',
      'technique',
      'season',
      'restriction',
    ] as const) {
      assert.match(item[field].ar, /[ؠ-ي]/u)
      assert.match(item[field].en, /[a-z]/i)
    }
    assert.ok(item.sources.some((ref) => ref.url.startsWith('https://epa.gov.kw/')))
    assert.ok(item.sources.some((ref) => ref.url.includes('/1169066/')))
    for (const ref of item.sources) assert.equal(new URL(ref.url).protocol, 'https:')
  }

  const byName = new Map(fish.map((item) => [item.name.ar, item.scientific]))
  for (const [name, latin] of Object.entries({
    زبيدي: 'Pampus argenteus',
    هامور: 'Epinephelus coioides',
    شعم: 'Acanthopagrus arabicus',
    سبيطي: 'Sparidentex hasta',
    نويبي: 'Otolithes ruber',
    شيم: 'Eleutheronema tetradactylum',
    ميد: 'Planiliza klunzingeri',
    سكن: 'Rachycentron canadum',
    كنعد: 'Scomberomorus commerson',
  }))
    assert.equal(byName.get(name), latin)
  for (const term of ['Mayda', 'ميدة', 'Sinkan', 'Chanad', 'جنعد']) {
    assert.ok(
      fish.some((item) => item.aliases.includes(term)),
      term,
    )
  }
})

test('angling months include winter boundaries and exclude unverified spawning-only entries', () => {
  for (const item of fish) {
    assert.ok(item.months.every((m) => Number.isInteger(m) && m >= 1 && m <= 12))
    assert.deepEqual(
      item.months,
      [...new Set(item.months)].sort((a, b) => a - b),
    )
    if (item.months.length) assert.ok(item.sources.some((ref) => ref.title.includes('بحري')))
  }
  const inSeason = (m: number) => fish.filter((item) => item.months.includes(m)).map((item) => item.id)
  for (let month = 1; month <= 12; month++) {
    assert.ok(inSeason(month).length > 0)
    for (const id of ['zubaidi', 'maid']) assert.ok(!inSeason(month).includes(id))
  }
  assert.ok(inSeason(12).includes('nuwaibi'))
  assert.ok(inSeason(1).includes('nuwaibi'))
  assert.ok(!inSeason(8).includes('nuwaibi'))
  assert.ok(!inSeason(9).includes('kanaad'))
  assert.ok(inSeason(4).includes('sikin'))
})

test('all local species photos fully decode and carry explicit attribution and license URLs', async () => {
  for (const item of fish) {
    assert.equal(item.photo, `/fish/${item.id}.webp`)
    const bytes = await readFile(`public${item.photo}`)
    const image = sharp(bytes, { failOn: 'warning' })
    assert.equal((await image.metadata()).format, 'webp')
    const { info } = await image.raw().toBuffer({ resolveWithObject: true })
    assert.ok(info.width >= 600 && info.height >= 200, item.id)
    assert.match(item.credit, /FishBase|Wikimedia Commons|iNaturalist/)
    assert.equal(new URL(item.photoSource).protocol, 'https:')
    assert.equal(new URL(item.licenseUrl).hostname, 'creativecommons.org')
    if (item.credit.includes('FishBase')) assert.equal(item.license, 'CC BY-NC 4.0')
  }
})
