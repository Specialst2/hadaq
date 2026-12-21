import { useState, useEffect } from 'react'
import {
  House,
  Waves,
  Fish,
  BookOpen,
  Plus,
  Moon,
  Sun,
  Check,
  MapPin,
  ChevronDown,
  Globe2,
  Download,
} from 'lucide-react'
import { locations } from '@/marine'
import { translate, type Language } from '@/format'
import { Modal } from './Modal'

export type Route = 'home' | 'forecast' | 'guide' | 'log'
type InstallEvent = Event & { prompt: () => Promise<void> }

export function MainHeader({
  lang,
  route,
  dark,
  onLang,
  onTheme,
  quickLog,
}: {
  lang: Language
  route: Route
  dark: boolean
  onLang: () => void
  onTheme: () => void
  quickLog: () => void
}) {
  const t = translate(lang)
  const tabs = [
    { id: 'home', label: t('Home', 'الرئيسية'), Icon: House },
    { id: 'forecast', label: t('Forecast', 'التوقعات'), Icon: Waves },
    { id: 'guide', label: t('Fish guide', 'دليل الأسماك'), Icon: Fish },
    { id: 'log', label: t('My log', 'سجلي'), Icon: BookOpen },
  ]
  return (
    <header className="mainHeader">
      <div className="wrap topRow">
        <a href="#home" className="brand">
          <span className="mark" aria-hidden="true" />
          {t('Hadaq', 'حداق')}
        </a>
        <nav className="mainNav" aria-label={t('Main', 'التنقل الرئيسي')}>
          {tabs.map(({ id, Icon, label }) => (
            <a key={id} href={'#' + id} aria-current={route === id ? 'page' : undefined}>
              <Icon size={20} />
              {label}
            </a>
          ))}
        </nav>
        <div className="actions">
          <button type="button" className="lang" onClick={onLang} lang={lang === 'en' ? 'ar' : 'en'}>
            <Globe2 size={18} />
            {t('العربية', 'English')}
          </button>
          <button
            type="button"
            className="round theme"
            onClick={onTheme}
            aria-label={dark ? t('Light mode', 'الوضع الفاتح') : t('Dark mode', 'الوضع الداكن')}
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button
            className="primary quickCatch"
            onClick={quickLog}
            type="button"
            aria-label={t('Log catch', 'سجل صيدك')}
          >
            <Plus size={20} />
            <span>{t('Log catch', 'سجل صيدك')}</span>
          </button>
        </div>
      </div>
    </header>
  )
}

export function AreaSelect({
  lang,
  locationId,
  onChange,
}: {
  lang: Language
  locationId: string
  onChange: (id: string) => void
}) {
  const t = translate(lang)
  const [show, setShow] = useState(false)
  const label = t('Fishing area', 'منطقة الحداق')
  const area = locations.find((l) => l.id === locationId) ?? locations[0]
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setShow(true)} className="location">
        <MapPin />
        <span>{area[lang]}</span>
        <ChevronDown />
      </button>
      {show && (
        <Modal lang={lang} label={label} onClose={() => setShow(false)} kind="locationPicker">
          <h2>{label}</h2>
          <p className="caption">
            {t(
              'These are forecast points. Check fishing closures and Coast Guard notices before you go.',
              'هالمواقع للتوقعات فقط. تأكد من مناطق حظر الصيد وتعليمات خفر السواحل قبل الطلعة.',
            )}
          </p>
          <div className="areaList">
            {locations.map((l) => (
              <button
                type="button"
                aria-pressed={l.id === locationId}
                key={l.id}
                onClick={() => {
                  onChange(l.id)
                  setShow(false)
                }}
              >
                <MapPin size={18} />
                <span>{l[lang]}</span>
                <small dir="ltr">
                  {l.lat.toFixed(3)}° N, {l.lon.toFixed(3)}° E
                </small>
                {l.id === locationId && <Check size={18} />}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  )
}

export function Installation({ lang }: { lang: Language }) {
  const [offer, setOffer] = useState<InstallEvent | null>(null)
  useEffect(() => {
    const listener = (event: Event) => {
      event.preventDefault()
      setOffer(event as InstallEvent)
    }
    window.addEventListener('beforeinstallprompt', listener)
    return () => window.removeEventListener('beforeinstallprompt', listener)
  }, [])
  if (!offer) return null
  return (
    <button
      className="link"
      onClick={() => {
        void offer.prompt()
        setOffer(null)
      }}
    >
      <Download size={16} />
      {translate(lang)('Install Hadaq', 'تثبيت حداق')}
    </button>
  )
}
