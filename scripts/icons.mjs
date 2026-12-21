import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
const mark = (await readFile('public/mark.svg', 'utf8'))
  .replace('#01847C', '#fff')
  .replace('#19B8A7', '#42e8c0')
for (const [name, size, w] of [
  ['icon-192', 192, 76],
  ['icon-512', 512, 76],
  ['apple-touch-icon', 180, 76],
  ['maskable', 512, 66],
]) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 100 100"><rect width="100" height="100" fill="#07384B"/>' +
    mark.replace('<svg ', '<svg x="' + (100 - w) / 2 + '" width="' + w + '" height="100" ') +
    '</svg>'
  await sharp(Buffer.from(svg))
    .png()
    .toFile('public/' + name + '.png')
}
