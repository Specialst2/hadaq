import { useState } from 'react'
import { area, line, curveMonotoneX } from 'd3-shape'
import {
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Waves,
  Wind,
  ChartSpline,
  ExternalLink,
} from 'lucide-react'
import { translate, clock, numberText, minutes, chartBounds, type Language } from '@/format'
import { sampleTide, type ForecastDay, type TideEvent, type Hour } from '@/marine'

type Metric = 'tide' | 'wave' | 'wind' | 'seaLevel'
type Datum = { hour: number; value: number | null }
type ChartProps = { day: ForecastDay; next?: ForecastDay; now: string; lang: Language }
export const metLink = 'https://www.met.gov.kw/forecasts/marine.php'

export function Chart({ day, next, now, lang, metric }: { metric: Metric } & ChartProps) {
  const t = translate(lang)
  const [cursor, setCursor] = useState<number | null>(null)
  const hours = next?.hours[0] ? [...day.hours, next.hours[0]] : day.hours
  const defaultIndex = day.date === now.slice(0, 10) ? Math.floor(minutes(now) / 60) : 12
  const index = Math.min(cursor ?? defaultIndex, hours.length - 1)
  const selection = hours[index]
  const maxHour = hours.length - 1
  const wind = metric === 'wind'
  const unit = wind ? t('km/h', 'كم/س') : t('m', 'م')
  const places = wind ? 0 : 2
  const readings: Datum[] = hours.map((h, i) => ({ hour: i, value: h[metric] }))
  const currentTide = metric === 'tide' && cursor === null ? sampleTide(day, now) : null
  if (metric === 'tide') {
    if (
      currentTide &&
      minutes(currentTide.tideTime) % 60 !== 0 &&
      !day.tides.some((e) => e.time === currentTide.tideTime)
    ) {
      readings.push({ hour: minutes(currentTide.tideTime) / 60, value: currentTide.tide })
    }
    for (const event of day.tides) {
      const hour = minutes(event.time) / 60
      if (event.height != null && !Number.isInteger(hour) && hour <= maxHour)
        readings.push({ hour, value: event.height })
    }
    readings.sort((a, b) => a.hour - b.hour)
  }
  const values = readings.flatMap((d) => (d.value == null ? [] : [d.value]))
  if (!values.length || !selection || !maxHour)
    return (
      <div className="noChart">
        {metric === 'tide' ? (
          <>
            <span>
              {t(
                'Astronomical tides unavailable for this area.',
                'توقعات المد والجزر الفلكية غير متوفرة لهذه المنطقة.',
              )}
            </span>
            <a href={metLink} target="_blank" rel="noreferrer" className="link">
              {t('Kuwait Met port tables', 'جداول الأرصاد للموانئ')}
              <ExternalLink size={15} />
            </a>
          </>
        ) : (
          t('No forecast for this measurement.', 'لا تتوفر توقعات لهذا القياس.')
        )}
      </div>
    )
  const { min, max, ticks } = chartBounds(values, wind)
  const x = (d: Datum) => (d.hour * 1000) / maxHour
  const y = (d: Datum) => ((max - (d.value ?? 0)) / (max - min)) * 160
  const position = ((currentTide ? minutes(currentTide.tideTime) / 60 : index) / maxHour) * 100
  const defined = (d: Datum) => d.value != null
  const stroke = line<Datum>().defined(defined).x(x).y(y).curve(curveMonotoneX)
  const fill = area<Datum>().defined(defined).x(x).y0(160).y1(y).curve(curveMonotoneX)
  const selected = currentTide?.tide ?? selection[metric]
  const top = selected == null ? 45 : y({ hour: index, value: selected }) / 1.6
  const label =
    clock(currentTide?.tideTime ?? selection.time, lang) + ' · ' + numberText(selected, places) + ' ' + unit
  const time =
    cursor == null && day.date === now.slice(0, 10) ? t('Now', 'الآن') : clock(selection.time, lang, true)
  return (
    <div className="plot" dir="ltr">
      {ticks.map((tick, i) => (
        <div className="gridline" key={tick} style={{ top: i * 25 + '%' }}>
          <span>{numberText(tick, 3)}</span>
        </div>
      ))}
      <svg preserveAspectRatio="none" aria-hidden="true" viewBox="0 0 1000 160">
        <defs>
          <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart)" stopOpacity=".34" />
            <stop offset="100%" stopColor="var(--chart)" stopOpacity=".025" />
          </linearGradient>
        </defs>
        <path d={fill(readings) ?? ''} fill="url(#water)" />
        <path
          d={stroke(readings) ?? ''}
          stroke="var(--chart)"
          vectorEffect="non-scaling-stroke"
          fill="none"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
      {readings.map((d, i) =>
        d.value != null && readings[i - 1]?.value == null && readings[i + 1]?.value == null ? (
          <i className="dot" key={i} style={{ top: y(d) / 1.6 + '%', left: x(d) / 10 + '%' }} />
        ) : null,
      )}
      <div className="cursor" style={{ left: position + '%' }}>
        {selected != null && <i className="dot" style={{ top: top + '%' }} />}
      </div>
      <span
        className="tooltip"
        style={{ left: 'clamp(35px, ' + position + '%, 100% - 35px)', top: top + '%' }}
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
      >
        {time} · <bdi>{numberText(selected, places)}</bdi> {selected != null && unit}
      </span>
      {hours.map(({ time }, i) =>
        i === maxHour || (i % 4 === 0 && i <= maxHour - 2) ? (
          <span
            className={'xtick ' + (i % 6 === 0 || i === maxHour ? 'smallTick' : '')}
            key={time}
            style={{ left: (i / maxHour) * 100 + '%' }}
          >
            {clock(time, lang, true)}
          </span>
        ) : i % 6 === 0 && i <= maxHour - 2 ? (
          <span key={time} className="xtick onlySmall" style={{ left: (i / maxHour) * 100 + '%' }}>
            {clock(time, lang, true)}
          </span>
        ) : null,
      )}
      <input
        type="range"
        className="scrub"
        min={0}
        max={maxHour}
        value={index}
        aria-label={t('Explore hourly forecast', 'استعرض التوقعات بالساعة')}
        aria-valuetext={label}
        onChange={(e) => setCursor(+e.target.value)}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse') {
            const box = e.currentTarget.getBoundingClientRect()
            setCursor(
              Math.min(maxHour, Math.max(0, Math.round(((e.clientX - box.left) * maxHour) / box.width))),
            )
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setCursor(null)
        }}
        onBlur={() => setCursor(null)}
      />
    </div>
  )
}

function TideSummary({ events, lang, day }: { events: TideEvent[]; lang: Language; day: string }) {
  const t = translate(lang)
  return (
    <>
      {events.map((event) => {
        const high = event.type === 'high'
        const Icon = high ? ArrowUpRight : ArrowDownRight
        return (
          <div className={'highLow ' + (high ? 'up' : 'down')} key={event.time}>
            <i>
              <Icon size={18} strokeWidth={2.5} />
            </i>
            <div>
              <span>
                {high ? t('High tide', 'مد') : t('Low tide', 'جزر')}
                {event.time.slice(0, 10) !== day && t(' tomorrow', ' غداً')}
              </span>
              <strong>
                {clock(event.time, lang)}{' '}
                {event.height != null && (
                  <small>
                    <bdi>{numberText(event.height, 2)}</bdi> {t('m', 'م')}
                  </small>
                )}
              </strong>
            </div>
          </div>
        )
      })}
    </>
  )
}

function MinMax({ metric, hours, lang }: { metric: Metric; hours: Hour[]; lang: Language }) {
  const values = hours.filter((h) => h[metric] != null).sort((a, b) => a[metric]! - b[metric]!)
  const t = translate(lang)
  if (!values.length) return <span className="caption">{t('Data unavailable', 'البيانات غير متوفرة')}</span>
  return (
    <>
      {[values[0], values[values.length - 1]].map((item, i) => (
        <div className="highLow" key={i}>
          <div>
            <span>{i ? t('Maximum', 'الأعلى') : t('Minimum', 'الأدنى')}</span>
            <strong>
              {numberText(item[metric], metric === 'wind' ? 0 : 2)}{' '}
              {metric === 'wind' ? t('km/h', 'كم/س') : t('m', 'م')} <small>{clock(item.time, lang)}</small>
            </strong>
          </div>
        </div>
      ))}
    </>
  )
}

export function Outlook({ day, next, now, lang, home }: ChartProps & { home: boolean }) {
  const t = translate(lang)
  const [metric, setMetric] = useState<Metric>(() =>
    day.hours.some((h) => h.tide != null) ? 'tide' : 'wave',
  )
  const today = day.date === now.slice(0, 10)
  const upcoming =
    today && home
      ? [...day.tides, ...(next?.tides ?? [])].filter((e) => e.time >= now).slice(0, 2)
      : day.tides
  const titles = {
    tide: t('Tide forecast', 'المد والجزر'),
    wave: t('Wave height', 'ارتفاع الموج'),
    wind: t('Wind speed', 'سرعة الرياح'),
    seaLevel: t('Sea level', 'مستوى البحر'),
  }
  const names = {
    tide: t('Tides', 'المد والجزر'),
    wave: t('Waves', 'الموج'),
    wind: t('Wind', 'الرياح'),
    seaLevel: t('Sea level', 'مستوى البحر'),
  }
  const Icon = metric === 'wind' ? Wind : metric === 'wave' ? Waves : ChartSpline
  return (
    <section className="panel outlook">
      <div className="panelHead">
        <h2>
          <Icon />
          {titles[metric]}
        </h2>
        <div className="switcher">
          {(Object.keys(names) as Metric[])
            .filter((k) => !home || k !== 'seaLevel')
            .map((k) => (
              <button key={k} aria-pressed={metric === k} onClick={() => setMetric(k)}>
                {names[k]}
              </button>
            ))}
        </div>
      </div>
      <Chart key={metric + day.date} day={day} next={next} now={now} lang={lang} metric={metric} />
      <div className="rangeRow">
        {metric === 'tide' ? (
          upcoming.length ? (
            <TideSummary events={upcoming} lang={lang} day={day.date} />
          ) : (
            <span className="caption">{t('Tide times unavailable', 'أوقات المد والجزر غير متوفرة')}</span>
          )
        ) : (
          <MinMax lang={lang} hours={day.hours} metric={metric} />
        )}
        {home && (
          <a className="link" href="#forecast">
            {t('Full forecast', 'كل التوقعات')} <ArrowRight size={17} />
          </a>
        )}
      </div>
      {!home && (
        <p className="caption datum">
          {metric === 'tide'
            ? t(
                'Heights show the tide above or below mean sea level. Never use them for navigation.',
                'ارتفاع المد والجزر محسوب من متوسط سطح البحر. لا تستخدمه لتحديد عمق المياه.',
              )
            : metric === 'seaLevel'
              ? t(
                  'Sea level includes weather effects and uses the global mean as zero. Select Tides for astronomical predictions.',
                  'يشمل مستوى البحر تأثير الطقس. الصفر هو المتوسط العالمي لسطح البحر. للتوقعات الفلكية اختر المد والجزر.',
                )
              : metric === 'wave'
                ? t(
                    'Individual waves can exceed the significant wave height shown here.',
                    'قد تتجاوز بعض الأمواج ارتفاع الموج الدال في الرسم.',
                  )
                : t(
                    'Wind speeds apply 10 meters above the sea. The hourly table lists gusts.',
                    'سرعة الرياح على ارتفاع 10 أمتار فوق البحر. تجد الهبّات في الجدول بالساعة.',
                  )}
        </p>
      )}
    </section>
  )
}
