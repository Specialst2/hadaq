import { Clock3, ArrowDown, Waves } from 'lucide-react'
import { calendar, clock, compass, numberText, translate, type Language } from '@/format'
import type { ForecastDay } from '@/marine'

export function DayTabs({
  lang,
  days,
  selected,
  onChange,
  today,
}: {
  lang: Language
  days: ForecastDay[]
  selected: string
  onChange: (date: string) => void
  today: string
}) {
  const t = translate(lang)
  return (
    <div className="week">
      {days.map((day) => {
        const waves = day.hours.flatMap((h) => (h.wave == null ? [] : [h.wave]))
        return (
          <button
            type="button"
            key={day.date}
            aria-pressed={day.date === selected}
            onClick={() => onChange(day.date)}
          >
            <strong>
              {day.date === today ? t('Today', 'اليوم') : calendar(day.date, lang, { weekday: 'short' })}
            </strong>
            <span>{calendar(day.date, lang, { day: 'numeric', month: 'short' })}</span>
            <small>
              {waves.length ? (
                <>
                  <Waves size={13} />
                  <span className="assistive">{t('Maximum waves', 'أقصى موج')}</span>
                  <bdi>{numberText(Math.max(...waves), 2)}</bdi> {t('m', 'م')}
                </>
              ) : (
                '—'
              )}
            </small>
          </button>
        )
      })}
    </div>
  )
}

export function ForecastTable({ lang, day, now }: { lang: Language; day: ForecastDay; now: string }) {
  const t = translate(lang)
  const meter = t('m', 'م')
  const kph = t('km/h', 'كم/س')
  const columns = [
    [t('Time', 'الوقت'), t('Kuwait', 'الكويت')],
    [t('Waves', 'الموج'), meter],
    [t('Wind', 'الرياح'), kph],
    [t('Gusts', 'الهبّات'), kph],
    [t('Sea temp', 'حرارة البحر'), '°C'],
    [t('Tide', 'المد والجزر'), meter],
    [t('Sea level', 'مستوى البحر'), meter],
  ]
  function direction(dir: number | null) {
    if (dir == null) return null
    return (
      <span className="bearing" title={dir + '°'}>
        <ArrowDown size={14} style={{ transform: 'rotate(' + dir + 'deg)' }} />
        {compass(dir, lang)}
        <small>{Math.round(dir)}°</small>
      </span>
    )
  }
  return (
    <section className="panel hourly">
      <h2>
        <Clock3 />
        {t('Hourly forecast', 'التوقعات بالساعة')}
      </h2>
      <p className="caption">
        {t(
          'Bearings show where wind and waves come from. Arrows show where they travel.',
          'تبيّن الدرجات جهة قدوم الرياح والأمواج. تبيّن الأسهم اتجاه حركتها.',
        )}
      </p>
      <div
        className="scrollTable"
        tabIndex={0}
        role="region"
        aria-label={t('Hourly measurements', 'القياسات كل ساعة')}
      >
        <table>
          <thead>
            <tr>
              {columns.map(([title, unit]) => (
                <th key={title} scope="col">
                  {title}{' '}
                  <small>
                    <bdi>{unit}</bdi>
                  </small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {day.hours.map((h) => (
              <tr key={h.time} className={h.time.slice(0, 13) === now.slice(0, 13) ? 'present' : ''}>
                <th scope="row">{clock(h.time, lang)}</th>
                <td>
                  {numberText(h.wave, 2)} {direction(h.waveDir)}
                </td>
                <td>
                  {numberText(h.wind, 0)} {direction(h.windDir)}
                </td>
                <td>{numberText(h.gust, 0)}</td>
                <td>{numberText(h.sst)}</td>
                <td>
                  <bdi>{numberText(h.tide, 2)}</bdi>{' '}
                  <small>
                    {h.tideDirection === 'rising'
                      ? t('Rising', 'مد')
                      : h.tideDirection === 'falling'
                        ? t('Falling', 'جزر')
                        : ''}
                  </small>
                </td>
                <td>
                  <bdi>{numberText(h.seaLevel, 2)}</bdi>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="caption">
        {t(
          'A dash marks missing data. Sea level includes weather effects. Tides use mean sea level as zero.',
          'الشرطة تعني أن القياس غير متوفر. يشمل مستوى البحر تأثير الطقس. الصفر في عمود المد والجزر هو متوسط سطح البحر.',
        )}
      </p>
    </section>
  )
}
