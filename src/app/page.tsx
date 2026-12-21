'use client'

import dynamic from 'next/dynamic'
import { useState, useEffect, useCallback } from 'react'
import { WifiOff } from 'lucide-react'
import { kuwaitTime, locations } from '@/marine'
import { translate, type Language } from '@/format'
import { Installation, MainHeader, type Route } from '@/components/Navigation'
import { Conditions, MarineNotes } from '@/components/Conditions'
import { Guide, Seasonal, SpeciesDetails } from '@/components/Guide'
import type { Fish } from '@/fish'

const Journal = dynamic(() => import('@/journal/Journal'), {
  loading: () => <div className="skeleton" aria-busy="true" />,
})
function save(name: string, value: string) {
  try {
    localStorage.setItem('hadaq.' + name, value)
  } catch {
    /* Changes still work for the current session. */
  }
}

export default function Home() {
  const [ready, setReady] = useState(false)
  const [lang, setLang] = useState<Language>('en')
  const [dark, setDark] = useState(false)
  const [area, setArea] = useState<string>(locations[0].id)
  const [route, setRoute] = useState<Route>('home')
  const [now, setNow] = useState('')
  const [online, setOnline] = useState(true)
  const [detail, setDetail] = useState<Fish | null>(null)
  const [quick, setQuick] = useState<{ speciesId?: string } | null>(null)
  const t = translate(lang)
  useEffect(() => {
    function navigate() {
      const hash = window.location.hash.slice(1)
      const callback = new URLSearchParams(window.location.search).get('journal')
      const authReturn =
        (!hash && ['recovery', 'confirmed'].includes(callback || '')) ||
        /^(access_token|error|code)=/.test(hash)
      const page = authReturn ? 'log' : ['forecast', 'guide', 'log'].includes(hash) ? (hash as Route) : 'home'
      setRoute(page)
      if (page !== 'log') setQuick(null)
      setDetail(null)
      window.scrollTo(0, 0)
    }
    function tick() {
      setNow(kuwaitTime())
      setOnline(navigator.onLine)
    }
    function init() {
      try {
        const saved = localStorage.getItem('hadaq.area')
        if (saved && locations.some((l) => l.id === saved)) setArea(saved)
        setLang(localStorage.getItem('hadaq.lang') === 'ar' ? 'ar' : 'en')
        setDark(localStorage.getItem('hadaq.theme') === 'dark')
      } catch {}
      navigate()
      tick()
      setReady(true)
    }
    init()
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register((process.env.NEXT_PUBLIC_PAGES_PATH || '') + '/sw.js').catch(() => {
        /* iOS private browsing can disallow workers. */
      })
    }
    const timer = window.setInterval(tick, 15000)
    window.addEventListener('hashchange', navigate)
    window.addEventListener('focus', tick)
    window.addEventListener('online', tick)
    window.addEventListener('offline', tick)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('focus', tick)
      window.removeEventListener('online', tick)
      window.removeEventListener('offline', tick)
    }
  }, [])
  useEffect(() => {
    if (!ready) return
    const html = document.documentElement
    html.lang = lang
    html.dir = lang === 'ar' ? 'rtl' : 'ltr'
    html.dataset.theme = dark ? 'dark' : 'light'
    save('lang', lang)
    save('theme', html.dataset.theme)
    save('area', area)
  }, [ready, lang, dark, area])
  const logCatch = (speciesId?: string) => {
    setDetail(null)
    setQuick({ speciesId })
    window.location.hash = 'log'
  }
  const consume = useCallback(() => setQuick(null), [])
  const month = Number(now.slice(5, 7))
  return (
    <>
      <MainHeader
        lang={lang}
        route={route}
        dark={dark}
        quickLog={() => logCatch()}
        onLang={() => setLang(lang === 'en' ? 'ar' : 'en')}
        onTheme={() => setDark(!dark)}
      />
      <main className="wrap content">
        {!online && (
          <div className="notice" role="status">
            <WifiOff size={18} />
            {t(
              'Offline. Saved forecasts may be outdated.',
              'لا يوجد اتصال. قد تكون التوقعات المحفوظة قديمة.',
            )}
          </div>
        )}
        {!ready ? (
          <div className="skeleton" aria-busy="true" />
        ) : (
          <>
            {(route === 'home' || route === 'forecast') && (
              <Conditions
                key={area}
                lang={lang}
                area={area}
                setArea={setArea}
                now={now}
                home={route === 'home'}
                online={online}
              />
            )}
            {route === 'home' && <Seasonal lang={lang} month={month} inspect={setDetail} />}
            {(route === 'home' || route === 'forecast') && <MarineNotes lang={lang} />}
            {route === 'guide' && <Guide lang={lang} month={month} inspect={setDetail} />}
            {route === 'log' && (
              <Journal
                lang={lang}
                locationId={area}
                quickCatch={!!quick}
                speciesId={quick?.speciesId}
                onConsumed={consume}
              />
            )}
            {detail && (
              <SpeciesDetails
                lang={lang}
                item={detail}
                onClose={() => setDetail(null)}
                onLog={() => logCatch(detail.id)}
                month={month}
              />
            )}
          </>
        )}
      </main>
      <footer className="wrap bottom">
        <span>{t('Hadaq · Kuwait', 'حداق · الكويت')}</span>
        <Installation lang={lang} />
        <span>{t('Kuwait time (UTC+3)', 'توقيت الكويت (UTC+3)')}</span>
      </footer>
    </>
  )
}
