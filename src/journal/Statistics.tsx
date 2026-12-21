import { useState } from 'react'
import {
  CalendarDays,
  FishSymbol,
  Ruler,
  Trophy,
  Weight,
  Wind,
  Waves,
  Thermometer,
  ArrowUpDown,
  Sailboat,
} from 'lucide-react'
import { monthName, translate } from '../format'
import { kuwaitTime } from '../marine/model'
import {
  conditionsBy,
  formattedTime,
  monthCounts,
  type Catch,
  type Lang,
  type LogData,
  type summarize,
} from './domain'
import { areaName, speciesName } from './Details'

type Stats = ReturnType<typeof summarize>

export function Totals({ stats, lang }: { stats: Stats; lang: Lang }) {
  const t = translate(lang)
  return (
    <dl className="j-totals j-box">
      {[
        { Icon: FishSymbol, title: t('Total catches', 'إجمالي الصيد'), number: stats.catches },
        { Icon: Sailboat, title: t('Fishing trips', 'رحلات الحداق'), number: stats.trips },
        {
          Icon: Trophy,
          title: t('Heaviest catch', 'أثقل سمكة'),
          number: stats.heaviest?.weight_kg ?? '—',
          unit: stats.heaviest && t('kg', 'كجم'),
        },
        { Icon: Waves, title: t('Species caught', 'أنواع الأسماك'), number: stats.frequency },
      ].map(({ Icon, title, number, unit }) => (
        <div key={title}>
          <dt>
            <Icon size={18} />
            {title}
          </dt>
          <dd>
            {number} {unit && <span>{unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function History({ lang, catches }: { lang: Lang; catches: Catch[] }) {
  const t = translate(lang)
  const years = [...new Set(catches.map((item) => item.happened_at.slice(0, 4)))].sort().reverse()
  const [year, setYear] = useState(years[0] ?? kuwaitTime().slice(0, 4))
  const monthly = monthCounts(catches, year)
  const peak = Math.max(1, ...monthly)
  return (
    <section className="j-stats-wide">
      <div className="j-heading">
        <h3>
          <CalendarDays size={19} />
          {t('Monthly catches', 'الصيد حسب الشهر')}
        </h3>
        <select value={year} aria-label={t('Year', 'السنة')} onChange={(e) => setYear(e.target.value)}>
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      <ol className="j-history">
        {monthly.map((count, i) => (
          <li
            key={i}
            title={monthName(i + 1, lang) + ' · ' + count}
            aria-label={monthName(i + 1, lang) + ' · ' + count}
          >
            <span className="j-count">{count}</span>
            <span className="j-bar" style={{ height: (count / peak) * 100 + 'px' }} />
            <span className="j-month">{monthName(i + 1, lang, true)}</span>
            <span className="j-index">{i + 1}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Conditions({ lang, catches }: { lang: Lang; catches: Catch[] }) {
  const t = translate(lang)
  const metrics = [
    { id: 'tideDirection', title: t('Tide', 'المد والجزر'), Icon: ArrowUpDown, unit: '' },
    { id: 'wind', title: t('Wind', 'الرياح'), Icon: Wind, unit: t('km/h', 'كم/س') },
    { id: 'wave', title: t('Waves', 'ارتفاع الموج'), Icon: Waves, unit: t('m', 'م') },
    { id: 'sst', title: t('Sea temperature', 'حرارة البحر'), Icon: Thermometer, unit: '°C' },
  ] as const
  return (
    <section className="j-stats-wide">
      <h3>{t('Catches by conditions', 'الصيد حسب حالة البحر')}</h3>
      <p className="j-caption">
        {t(
          'Each chart needs five estimates across at least two groups. Catch counts cannot predict your chances.',
          'يحتاج كل رسم إلى خمسة تقديرات موزعة على فئتين على الأقل. أعداد الصيد المسجّل ما تتنبأ بفرص الصيد.',
        )}
      </p>
      <div className="j-metrics">
        {metrics.map(({ id, title, Icon, unit }) => {
          const { groups, size, total } = conditionsBy(catches, id)
          return (
            <div key={id}>
              <h4>
                <Icon size={17} />
                {title}
              </h4>
              {groups.length ? (
                groups.map(({ name, count }) => (
                  <div className="j-band" key={name}>
                    <span>
                      {name === 'rising' ? (
                        t('Rising', 'مدّ')
                      ) : name === 'falling' ? (
                        t('Falling', 'جزر')
                      ) : (
                        <>
                          <bdi dir="ltr">
                            {name} – &lt;{Number(name) + size}
                          </bdi>{' '}
                          {unit}
                        </>
                      )}
                    </span>
                    <strong>{count}</strong>
                    <span className="j-track">
                      <span style={{ width: (count / total) * 100 + '%' }} />
                    </span>
                  </div>
                ))
              ) : (
                <span className="j-caption">
                  {!total
                    ? t('No estimates yet', 'لا توجد تقديرات بعد')
                    : t('More data needed', 'يلزم المزيد من البيانات') + ' · ' + total}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function Statistics({
  lang,
  data,
  stats,
  see,
}: {
  lang: Lang
  data: LogData
  stats: Stats
  see: (item: Catch) => void
}) {
  const t = translate(lang)
  if (!data.catches.length)
    return (
      <div className="j-empty">
        <Trophy size={34} />
        <h2>{t('Personal records', 'أرقامك الشخصية')}</h2>
        <p>
          {t(
            'Log a weight or length to see your records here.',
            'سجّل وزن السمكة أو طولها عشان تشوف أرقامك هنا.',
          )}
        </p>
      </div>
    )
  return (
    <div className="j-stats">
      <h2 className="assistive">{t('Catch statistics', 'إحصائيات الصيد')}</h2>
      <section>
        <h3>{t('Personal records', 'أرقامك الشخصية')}</h3>
        {[
          {
            item: stats.heaviest,
            label: t('Heaviest', 'الأثقل'),
            Icon: Weight,
            value: stats.heaviest?.weight_kg,
            unit: t('kg', 'كجم'),
          },
          {
            item: stats.longest,
            label: t('Longest', 'الأطول'),
            Icon: Ruler,
            value: stats.longest?.length_cm,
            unit: t('cm', 'سم'),
          },
        ].map(({ item, label, Icon, value, unit }) =>
          item ? (
            <button key={label} className="j-record" onClick={() => see(item)}>
              <Icon size={18} />
              <span>
                {label} · <bdi>{speciesName(item.species, lang)}</bdi>
                <small>{formattedTime(item.happened_at, lang)}</small>
              </span>
              <strong>
                {value} {unit}
              </strong>
            </button>
          ) : (
            <p key={label} className="j-caption">
              {label} · {t('No measurement', 'لا يوجد قياس')}
            </p>
          ),
        )}
      </section>
      <section>
        <h3>{t('Most frequent entries', 'الأكثر تكراراً في صيدك')}</h3>
        {[
          {
            label: t('Species', 'نوع السمكة'),
            rows: stats.species,
            render: (name: string) => speciesName(name, lang),
          },
          { label: t('Bait', 'الييم'), rows: stats.bait, render: (name: string) => name },
          {
            label: t('Area', 'المنطقة'),
            rows: stats.location,
            render: (name: string) => areaName(name, lang),
          },
        ].map(({ label, rows, render }) => (
          <div key={label} className="j-leader">
            <span>{label}</span>
            {rows.length ? (
              <strong>
                {rows.map(({ name, count }) => (
                  <span key={name}>
                    <bdi>{render(name)}</bdi> · {count}
                  </span>
                ))}
              </strong>
            ) : (
              <span>—</span>
            )}
          </div>
        ))}
        <p className="j-caption">
          {t(
            'Each category needs at least three entries. Two or more must match.',
            'تظهر النتيجة بعد تسجيل ثلاث قيم على الأقل في الفئة نفسها وتكرار إحداها.',
          )}
        </p>
      </section>
      <History lang={lang} catches={data.catches} />
      <Conditions lang={lang} catches={data.catches} />
    </div>
  )
}
