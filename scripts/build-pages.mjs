import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

// Build in isolation so the ordinary Next server can keep running.
const base = '/hadaq'
const root = process.cwd()
await mkdir('build', { recursive: true })
const dir = await mkdtemp(join(root, 'build/pages-build-'))
const options = {
  cwd: dir,
  stdio: 'inherit',
  env: {
    ...process.env,
    NEXT_PUBLIC_PAGES_PATH: base,
    NEXT_PUBLIC_SUPABASE_URL: '',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
  },
}
try {
  for (const path of ['src', 'public', 'tsconfig.json', 'package.json']) {
    await cp(path, join(dir, path), {
      recursive: true,
      filter: (file) => !['src/app/api', 'public/sw.js'].includes(file),
    })
  }
  const config = {
    output: 'export',
    basePath: base,
    trailingSlash: true,
    images: { unoptimized: true },
    turbopack: { root },
  }
  await writeFile(join(dir, 'next.config.mjs'), 'export default ' + JSON.stringify(config))
  const css = join(dir, 'src/app/globals.css')
  await writeFile(css, (await readFile(css, 'utf8')).replaceAll("url('/", "url('" + base + '/'))
  const manifest = join(dir, 'public/manifest.webmanifest')
  const app = JSON.parse(await readFile(manifest, 'utf8'))
  app.id = app.scope = app.start_url = base + '/'
  for (const icon of app.icons) icon.src = base + icon.src
  await writeFile(manifest, JSON.stringify(app))
  execFileSync(process.execPath, [resolve('node_modules/next/dist/bin/next'), 'build'], options)
  execFileSync(process.execPath, [resolve('scripts/worker.mjs')], options)
  await writeFile(join(dir, 'out/.nojekyll'), '')
  await rm('build/pages', { recursive: true, force: true })
  await rename(join(dir, 'out'), 'build/pages')
} finally {
  await rm(dir, { recursive: true, force: true })
}
