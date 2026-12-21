
const name = "hadaq-WvlR_LxAMXj9FmJ5bG3mw"
const files = ["/hadaq/","/hadaq/_next/static/WvlR_LxAMXj9FmJ5bG3mw/_buildManifest.js","/hadaq/_next/static/WvlR_LxAMXj9FmJ5bG3mw/_clientMiddlewareManifest.js","/hadaq/_next/static/WvlR_LxAMXj9FmJ5bG3mw/_ssgManifest.js","/hadaq/_next/static/chunks/0bol6g7xn-qvi.js","/hadaq/_next/static/chunks/0cz1d0mv5g_q7.js","/hadaq/_next/static/chunks/0qm5txk4st1dv.css","/hadaq/_next/static/chunks/12g4414_g8sw9.js","/hadaq/_next/static/chunks/12zzghlqdi8c5.js","/hadaq/_next/static/chunks/15rrjqindc03r.js","/hadaq/_next/static/chunks/18bemdeo-wqh-.css","/hadaq/_next/static/chunks/19za-blw8hzgt.js","/hadaq/_next/static/chunks/1_cvaq8001ftc.js","/hadaq/_next/static/chunks/1im6nb3m12ukd.js","/hadaq/_next/static/chunks/2zp8vfaik6-vz.js","/hadaq/_next/static/chunks/3138aupv72d3u.js","/hadaq/_next/static/chunks/3fj4impyszguu.js","/hadaq/_next/static/chunks/3rznz2kgzi7ix.js","/hadaq/_next/static/chunks/turbopack-1kzbbideu_t_m.js","/hadaq/_next/static/media/dm-sans-latin-ext-wght-normal.0hiocdn10l05a.woff2","/hadaq/_next/static/media/dm-sans-latin-wght-normal.0tm8u-h63rec8.woff2","/hadaq/_next/static/media/ibm-plex-sans-arabic-arabic-400-normal.0a8jtlzovcn2x.woff2","/hadaq/_next/static/media/ibm-plex-sans-arabic-arabic-500-normal.2nmq8_7j2wt1h.woff2","/hadaq/_next/static/media/ibm-plex-sans-arabic-arabic-700-normal.0ej1b3dc64qt2.woff2","/hadaq/apple-touch-icon.png","/hadaq/bay.webp","/hadaq/icon-192.png","/hadaq/icon-512.png","/hadaq/manifest.webmanifest","/hadaq/mark.svg","/hadaq/maskable.png","/hadaq/fish/faskar.webp","/hadaq/fish/hamour.webp","/hadaq/fish/kanaad.webp","/hadaq/fish/maid.webp","/hadaq/fish/nagroor.webp","/hadaq/fish/nuwaibi.webp","/hadaq/fish/shaam.webp","/hadaq/fish/shaari.webp","/hadaq/fish/sheim.webp","/hadaq/fish/sikin.webp","/hadaq/fish/subaiti.webp","/hadaq/fish/zubaidi.webp"]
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
