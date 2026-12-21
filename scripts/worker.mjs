// A new Next build invalidates the shell, including all fonts and guide assets.
// This worker never handles API traffic, session requests, photos or journal data.
import { readdir, readFile, writeFile } from 'node:fs/promises'
const build = (await readFile('.next/BUILD_ID', 'utf8')).trim()
const base = process.env.NEXT_PUBLIC_PAGES_PATH || ''
const paths = (await readdir('.next/static', { recursive: true }))
  .filter((f) => /\.(js|css|woff2)$/.test(f))
  .map((f) => '/_next/static/' + f)
const files = (await readdir('public', { recursive: true }))
  .filter((f) => /\.(webp|svg|png|jpg|jpeg|avif|webmanifest)$/.test(f))
  .map((f) => '/' + f)

await writeFile(
  base ? 'out/sw.js' : 'public/sw.js',
  `
const name = ${JSON.stringify('hadaq-' + build)}
const files = ${JSON.stringify(['/', ...paths, ...files].map((path) => base + path))}
const home = files[0]
const assets = new Set(files.slice(1))
self.addEventListener('install', event => {
  event.waitUntil(caches.open(name).then(cache => cache.addAll(files.map(url=>new Request(url,{cache:'reload'})))))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hadaq-')&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  const req=event.request
  const url=new URL(req.url)
  if (req.method!=='GET'||url.origin!==self.location.origin) return
  if (url.pathname===home&&req.mode==='navigate') {
    event.respondWith(fetch(req).then(async r=> r.ok || r.status<500 ? r : (await caches.match(home,{cacheName:name}))||r)
      .catch(()=>caches.match(home,{cacheName:name})))
  } else if (assets.has(url.pathname)) {
    event.respondWith(caches.match(url.pathname,{cacheName:name}).then(hit=>hit||fetch(req)))
  }
})
`,
)
console.log('Offline shell includes', paths.length, 'static chunks and', files.length, 'public assets.')
