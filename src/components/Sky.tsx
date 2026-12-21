import { Sunrise, Sunset, SunMoon, Sun } from 'lucide-react'
import type { ForecastDay } from '@/marine'
import { clock, minutes, translate, percentOfDay, type Language } from '@/format'

function LunarDisk({ phase }: { phase: number }) {
  const lit = phase <= 4
  const width = Math.abs(Math.cos((phase * Math.PI) / 4)) * 24
  return (
    <svg className="lunarDisk" aria-hidden="true" viewBox="0 0 52 52">
      <defs>
        <radialGradient id="lunar" cx="60%" cy="36%" r="68%">
          <stop stopColor="#fffcea" />
          <stop offset=".68" stopColor="#f3eecf" />
          <stop offset="1" stopColor="#abb5c6" />
        </radialGradient>
        <radialGradient id="shadow" cx="70%" cy="30%" r="76%">
          <stop stopColor="#51637a" />
          <stop offset="1" stopColor="#152b43" />
        </radialGradient>
      </defs>
      <circle cx="26" cy="26" r="24" fill="url(#shadow)" />
      {phase !== 0 && (
        <path
          fill="url(#lunar)"
          d={
            'M26 2A24 24 0 0 ' +
            (lit ? 1 : 0) +
            ' 26 50A' +
            width +
            ' 24 0 0 ' +
            ([1, 2, 5, 6].includes(phase) ? 0 : 1) +
            ' 26 2Z'
          }
        />
      )}
      <g fill="#526481" opacity=".17">
        <circle cx="18" cy="14" r="6" />
        <circle cx="12" cy="22" r="4" />
        <circle cx="33" cy="17" r="3" />
        <circle cx="39" cy="34" r="5" />
        <circle cx="24" cy="38" r="3" />
        <circle cx="30" cy="42" r="2" />
        <circle cx="18" cy="30" r="2" />
      </g>
    </svg>
  )
}

export function Sky({ lang, now, day }: { lang: Language; now: string; day: ForecastDay }) {
  const t = translate(lang)
  const { sunrise, sunset, moon } = day
  const phase = t(
    'New moon|Waxing crescent|First quarter|Waxing gibbous|Full moon|Waning gibbous|Last quarter|Waning crescent',
    'محاق|هلال متزايد|التربيع الأول|أحدب متزايد|بدر|أحدب متناقص|التربيع الأخير|هلال متناقص',
  ).split('|')[moon]
  const light = sunrise && sunset ? minutes(sunset) - minutes(sunrise) : 0
  const today = day.date === now.slice(0, 10)
  const fraction = today && sunrise && sunset ? percentOfDay(sunrise, sunset, now) : 0
  // Quadratic arc from (0,82) to (300,82) with a control point at (150,-50).
  const y = 82 - 264 * fraction * (1 - fraction)
  return (
    <section className="panel sky">
      <div className="panelHead">
        <h2>
          <SunMoon />
          {t('Sun and moon', 'الشمس والقمر')}
        </h2>
        {light > 0 && (
          <span className="caption">
            {Math.floor(light / 60)}
            {t('h ', 'س ')}
            {light % 60}
            {t('m daylight', 'د نهاراً')}
          </span>
        )}
      </div>
      {light > 0 ? (
        <div className="sunPath" aria-hidden="true">
          <svg viewBox="0 0 300 84" preserveAspectRatio="none">
            <defs>
              <linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#ffc45d" stopOpacity=".35" />
                <stop offset="1" stopColor="#ffd686" stopOpacity=".04" />
              </linearGradient>
            </defs>
            <path fill="url(#dawn)" d="M0 82Q150 -50 300 82Z" />
            <path
              d="M0 82Q150 -50 300 82"
              fill="none"
              stroke="#eba347"
              strokeWidth="2"
              strokeDasharray="4 5"
            />
            {fraction > 0 && (
              <path
                d={'M0 82Q' + 150 * fraction + ' ' + (82 - 132 * fraction) + ' ' + 300 * fraction + ' ' + y}
                stroke="#f5a12e"
                fill="none"
                strokeWidth="2.4"
              />
            )}
            <path d="M-16 82H316" stroke="#e4b986" />
            <circle cx="0" cy="82" r="3" fill="#f5a12e" />
            <circle cx="300" cy="82" r="3" fill="#f5a12e" />
          </svg>
          {fraction > 0 && fraction < 1 && (
            <Sun
              size={33}
              fill="#ffbf43"
              color="#f5a31f"
              strokeWidth={1.8}
              style={{ insetInlineStart: fraction * 100 + '%', top: (y / 84) * 100 + '%' }}
            />
          )}
        </div>
      ) : (
        <div className="noSky">{t('Daylight times unavailable', 'أوقات الشروق والغروب غير متوفرة')}</div>
      )}
      <div className="sunTimes">
        <div>
          <Sunrise />
          <span>
            {t('Sunrise', 'الشروق')}
            <strong>{clock(sunrise, lang)}</strong>
          </span>
        </div>
        <div>
          <Sunset />
          <span>
            {t('Sunset', 'الغروب')}
            <strong>{clock(sunset, lang)}</strong>
          </span>
        </div>
      </div>
      <div className="moonTime">
        <LunarDisk phase={moon} />
        <div>
          <span>{t('Moon phase', 'طور القمر')}</span>
          <strong>{phase}</strong>
        </div>
      </div>
    </section>
  )
}
