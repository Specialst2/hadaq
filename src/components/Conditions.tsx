import { useEffect, useState } from 'react'
import {
  CircleAlert,
  Info,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  Wind,
  Waves,
  WavesArrowUp,
  WavesArrowDown,
  ArrowUpRight,
} from 'lucide-react'
import { getForecast, isExpired, kuwaitTime, sampleTide, type Forecast, type Hour } from '@/marine'
import { translate, calendar, clock, numberText, compass, seaState, type Language } from '@/format'
import { AreaSelect } from './Navigation'
import { Modal } from './Modal'
import { Sky } from './Sky'
import { Outlook, metLink } from './Outlook'
import { ForecastTable, DayTabs } from './ForecastTable'

export function MarineNotes({ lang }: { lang: Language }) {
  const t = translate(lang)
  return (
    <div className="marineNotes">
      <ShieldAlert size={19} />
      <div>
        <p>
          {t(
            'Forecasts cannot guarantee safe boating. Before you leave, check ',
            'التوقعات وحدها ما تضمن سلامة الإبحار. قبل الطلعة راجع ',
          )}
          <a target="_blank" href={metLink} rel="noreferrer">
            {t('Kuwait Met warnings', 'تحذيرات الأرصاد الكويتية')}
          </a>
          {t(' and local ', ' و')}
          <a href="https://www.alanba.com.kw/1169066/" target="_blank" rel="noreferrer">
            {t('fishing restrictions', 'ضوابط الصيد')}
          </a>
          {t(', especially in Kuwait Bay and near shore.', '، خصوصاً في جون الكويت وقرب الساحل.')}
        </p>
        <p>
          {t('Hourly forecasts from', 'توقعات كل ساعة من')}{' '}
          <a href="https://open-meteo.com/en/docs/marine-weather-api" target="_blank" rel="noreferrer">
            Open-Meteo
          </a>{' '}
          · ECMWF · Météo-France / Copernicus Marine · {t('Tides', 'المد والجزر')}{' '}
          <a href="https://doi.org/10.17882/79489" target="_blank" rel="noreferrer">
            EOT20, Hart-Davis et al.
          </a>{' '}
          ·{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
        </p>
      </div>
    </div>
  )
}

function Metrics({ hour, lang }: { hour?: Hour; lang: Language }) {
  const t = translate(lang)
  const rising = hour?.tideDirection === 'rising'
  const trend = rising ? t('Rising', 'مد') : hour?.tideDirection === 'falling' ? t('Falling', 'جزر') : ''
  const metrics = [
    { Icon: Waves, label: t('Waves', 'الموج'), value: numberText(hour?.wave, 2), unit: t('m', 'م') },
    {
      Icon: Wind,
      label: t('Wind', 'الرياح'),
      value: numberText(hour?.wind, 0),
      unit: t('km/h', 'كم/س'),
      detail: compass(hour?.windDir, lang),
    },
    { Icon: Thermometer, label: t('Sea temp', 'حرارة البحر'), value: numberText(hour?.sst), unit: '°C' },
    {
      Icon: !trend ? Waves : rising ? WavesArrowUp : WavesArrowDown,
      label: t('Tide', 'المد والجزر'),
      value: numberText(hour?.tide, 2),
      unit: t('m', 'م'),
      detail: trend,
    },
  ]
  return (
    <div className="metrics">
      {metrics.map(({ Icon, label, value, unit, detail }) => (
        <div key={label}>
          <span>
            <Icon />
            {label}
            {detail && <small> · {detail}</small>}
          </span>
          <strong>
            <bdi>{value}</bdi>{' '}
            {value !== '—' && (
              <small>
                <bdi>{unit}</bdi>
              </small>
            )}
          </strong>
        </div>
      ))}
    </div>
  )
}

interface Props {
  lang: Language
  now: string
  area: string
  home: boolean
  online: boolean
  setArea: (id: string) => void
}
export function Conditions({ lang, now, area, home, online, setArea }: Props) {
  const t = translate(lang)
  const [forecast, setForecast] = useState<Forecast>()
  const [pending, setPending] = useState(true)
  const [failed, setFailed] = useState(false)
  const [more, setMore] = useState(false)
  const [date, setDate] = useState('')
  const [refresh, setRefresh] = useState(0)
  const today = now.slice(0, 10)
  const expired = forecast ? isExpired(forecast) : false
  useEffect(() => {
    let current = true
    async function load(background = false) {
      if (!background) setPending(true)
      try {
        const data = await getForecast(area, !background && refresh > 0)
        if (current) {
          setForecast(data)
          setFailed(false)
        }
      } catch {
        if (current) setFailed(true)
      } finally {
        if (current) setPending(false)
      }
    }
    void load()
    // Recheck the local cache once a minute. Only expired/missing data uses the network.
    const timer = online ? setInterval(() => void load(true), 60_000) : undefined
    return () => {
      current = false
      clearInterval(timer)
    }
  }, [area, today, online, refresh])
  const days = forecast?.days.filter((d) => d.date >= today) ?? []
  const day = (home ? undefined : days.find((d) => d.date === date)) ?? days[0]
  const next = day && days[days.indexOf(day) + 1]
  const currentDay = days.find((d) => d.date === today)
  const base = currentDay?.hours.find((h) => h.time.slice(0, 13) === now.slice(0, 13))
  const hour = base && currentDay ? { ...base, ...sampleTide(currentDay, now) } : undefined
  const updated = forecast ? kuwaitTime(new Date(forecast.updatedAt)) : null
  const outdated = forecast && (expired || failed || !day)
  const unavailable = !pending && !day
  const refreshButton = (
    <button
      type="button"
      className="update"
      disabled={pending}
      title={t('Refresh forecast', 'تحديث التوقعات')}
      onClick={() => setRefresh((n) => n + 1)}
    >
      <span className="assistive">{t('Refresh forecast', 'تحديث التوقعات')}</span>
      <RefreshCw className={pending ? 'rotating' : ''} size={14} />
      {pending ? (
        t('Updating…', 'جارٍ التحديث…')
      ) : updated ? (
        <span>
          {outdated ? t('Saved', 'حُفظت') : t('Updated', 'آخر تحديث')}{' '}
          {updated.slice(0, 10) !== today &&
            calendar(updated, lang, { month: 'short', day: 'numeric' }) + ' '}
          <bdi className="stamp">{clock(updated, lang)}</bdi>
        </span>
      ) : (
        t('Retry', 'أعد المحاولة')
      )}
    </button>
  )
  const areaButton = <AreaSelect lang={lang} locationId={area} onChange={setArea} />
  return (
    <>
      {home ? (
        <section className="hero">
          <div className="scene" />
          <div className="heroContent">
            <h1>{areaButton}</h1>
            <div className="today">
              {calendar(today, lang)} <b>·</b> {clock(now, lang)}
            </div>
            <button
              type="button"
              className={'state ' + ((hour?.wave ?? 0) >= 2.5 ? 'warning' : '')}
              onClick={() => setMore(true)}
            >
              {hour?.wave != null && <i />}
              {pending && !hour ? t('Loading forecast…', 'جارٍ تحميل التوقعات…') : seaState(hour?.wave, lang)}
              <Info size={14} />
            </button>
            <Metrics hour={hour} lang={lang} />
            {hour && (
              <div className="mobileTrend">
                {hour.windDir != null && (
                  <bdi>
                    {compass(hour.windDir, lang)}
                    {t(' wind', '')}
                  </bdi>
                )}
                {hour.tideDirection && (
                  <span>
                    {hour.tideDirection === 'rising' ? t('Rising tide', 'مدّ') : t('Falling tide', 'جزر')}
                  </span>
                )}
              </div>
            )}
          </div>
          {refreshButton}
        </section>
      ) : (
        <div className="viewTitle">
          <div>
            <h1>{t('7-day forecast', 'توقعات سبعة أيام')}</h1>
            {areaButton}
          </div>
          {refreshButton}
        </div>
      )}
      {unavailable ? (
        <div className="notice" role="alert">
          <CircleAlert />
          {t(
            'No forecast available. Check your connection and try again.',
            'التوقعات غير متوفرة. تحقق من اتصالك وحاول مرة أخرى.',
          )}
          <button onClick={() => setRefresh((n) => n + 1)}>{t('Retry', 'أعد المحاولة')}</button>
        </div>
      ) : outdated || forecast?.partial ? (
        <div role="status" className="notice">
          <CircleAlert size={18} />
          {outdated
            ? t('This forecast is outdated. Refresh it before you go.', 'التوقعات قديمة. حدّثها قبل الطلعة.')
            : t('A dash marks each unavailable reading.', 'الشرطة تعني أن القياس غير متوفر.')}
        </div>
      ) : null}
      {day ? (
        <div className="forecastBody">
          {!home && <DayTabs today={today} selected={day.date} onChange={setDate} days={days} lang={lang} />}
          <div className="marineGrid">
            <Outlook
              key={home ? 'home' : 'forecast'}
              lang={lang}
              home={home}
              day={day}
              now={now}
              next={next}
            />
            <Sky lang={lang} now={now} day={day} />
          </div>
          <div className="disclosure">
            <button type="button" onClick={() => setMore(true)}>
              <Info size={15} />
              {t('Hourly forecast', 'توقعات بالساعة')} ·{' '}
              {forecast?.tideSource
                ? t(
                    'Heights use mean sea level. Tide times may differ from port tables by over an hour.',
                    'ارتفاع المد والجزر محسوب من متوسط سطح البحر. قد تختلف الأوقات عن جداول الموانئ بأكثر من ساعة.',
                  )
                : t('Astronomical tides unavailable.', 'المد والجزر الفلكي غير متوفر.')}
            </button>
            <a target="_blank" href={metLink + '#M_TIDAL'} rel="noreferrer">
              {t('Port tables', 'جداول الموانئ')} <ArrowUpRight size={14} />
            </a>
          </div>
          {!home && <ForecastTable lang={lang} day={day} now={now} />}
        </div>
      ) : pending ? (
        <div className="skeleton" aria-busy="true" />
      ) : null}
      {more && (
        <Modal
          lang={lang}
          label={t('About these forecasts', 'عن التوقعات')}
          onClose={() => setMore(false)}
          kind="sources"
        >
          <h2>{t('About these forecasts', 'عن التوقعات')}</h2>
          <p>
            {t(
              'Wind, waves and temperature are model estimates for the start of each hour in Kuwait. Hadaq calculates tides every five minutes. The update time shows when Hadaq fetched the forecast.',
              'تقديرات الرياح والموج والحرارة لبداية كل ساعة بتوقيت الكويت. يحسب حداق المد والجزر كل خمس دقائق. وقت التحديث هو وقت جلب التوقعات.',
            )}
          </p>
          <p>
            {t(
              'Coastal conditions can vary within one grid cell. Sea state reflects significant wave height alone.',
              'قد تختلف أحوال الساحل ضمن الخلية نفسها في النموذج. يعتمد وصف حالة البحر على ارتفاع الموج الدال وحده.',
            )}{' '}
            <a
              href="https://weather.metoffice.gov.uk/guides/coast-and-sea/glossary"
              target="_blank"
              rel="noreferrer"
            >
              {t('Wave scale', 'مقياس الموج')}
            </a>
          </p>
          {forecast?.grid && (
            <p>
              {t('Wave grid point', 'نقطة نموذج الموج')}{' '}
              <bdi dir="ltr">
                {forecast.grid.lat.toFixed(3)}° N, {forecast.grid.lon.toFixed(3)}° E
              </bdi>
            </p>
          )}
          <p>
            {t(
              'Hadaq uses local EOT20 constants to predict tides. Times may differ from port tables by over an hour. Heights show the tide above or below mean sea level. Never use them as water depths. Weather also affects water levels.',
              'يحسب حداق المد والجزر من الثوابت التوافقية المحلية لنموذج EOT20. قد تختلف الأوقات عن جداول الموانئ بأكثر من ساعة. تبيّن الارتفاعات منسوب الماء فوق متوسط سطح البحر أو تحته. لا تستخدمها لتحديد العمق. يؤثر الطقس أيضاً في منسوب الماء.',
            )}
          </p>
          <MarineNotes lang={lang} />
          <button className="finish" onClick={() => setMore(false)}>
            {t('Done', 'تم')}
          </button>
        </Modal>
      )}
    </>
  )
}
