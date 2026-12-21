export type Language = 'en' | 'ar'
export type Translator = (en: string, ar: string) => string
export function translate(lang: Language): Translator {
  return (en, ar) => (lang === 'ar' ? ar : en)
}

export function locale(lang: Language) {
  return lang === 'ar' ? 'ar-KW-u-nu-latn' : 'en-US'
}

// Input to these functions is a wall-clock time at the forecast location.
export function clock(value: string | null, lang: Language, compact = false) {
  if (!value) return '—'
  const [h, mins] = value.slice(11, 16).split(':')
  const n = Number(h)
  const label = lang === 'ar' ? (n < 12 ? 'ص' : 'م') : n < 12 ? 'AM' : 'PM'
  return (n % 12 || 12) + (compact && mins === '00' ? '' : ':' + mins) + ' ' + label
}
export function calendar(
  day: string,
  lang: Language,
  opts: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' },
) {
  return new Intl.DateTimeFormat(locale(lang), { ...opts, timeZone: 'Asia/Kuwait' }).format(
    new Date(day.slice(0, 10) + 'T12:00:00+03:00'),
  )
}
export function monthName(month: number, lang: Language, short = false) {
  return calendar('2026-' + String(month).padStart(2, '0') + '-01', lang, { month: short ? 'short' : 'long' })
}

export function minutes(time: string) {
  return Number(time.slice(11, 13)) * 60 + Number(time.slice(14, 16))
}

export function compass(value: number | null | undefined, lang: Language) {
  if (value == null || !Number.isFinite(value)) return ''
  return (
    lang === 'en'
      ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
      : ['شمالي', 'شمالي شرقي', 'شرقي', 'جنوبي شرقي', 'جنوبي', 'جنوبي غربي', 'غربي', 'شمالي غربي']
  )[Math.round(value / 45) % 8]
}

// Met Office definitions use significant wave height, not wind speeds or safety.
export function seaState(wave: number | null | undefined, lang: Language) {
  if (wave == null) return translate(lang)('Sea state unavailable', 'حالة البحر غير متوفرة')
  const index = [0.5, 1.25, 2.5, 4, 6, 9, 14, Infinity].findIndex((cut) => wave < cut)
  return (
    lang === 'en'
      ? [
          'Smooth seas',
          'Slight seas',
          'Moderate seas',
          'Rough seas',
          'Very rough seas',
          'High seas',
          'Very high seas',
          'Extreme seas',
        ]
      : [
          'بحر هادئ',
          'موج خفيف',
          'موج معتدل',
          'موج عالٍ',
          'موج عالٍ جداً',
          'بحر هائج',
          'بحر شديد الهيجان',
          'موج استثنائي',
        ]
  )[index]
}
export function numberText(value: number | null | undefined, places = 1) {
  return value == null || !Number.isFinite(value) ? '—' : String(+value.toFixed(places))
}
export function percentOfDay(start: string, end: string, current: string) {
  const a = minutes(start),
    b = minutes(end),
    x = minutes(current)
  return Math.max(0, Math.min(1, (x - a) / (b - a)))
}

export function chartBounds(values: number[], wind = false) {
  const lo = Math.min(...values),
    hi = Math.max(...values)
  const rawStep = Math.max((hi - lo) / 3, wind ? 1 : 0.05)
  const scale = 10 ** Math.floor(Math.log10(rawStep))
  const step = ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * scale >= rawStep) ?? 10) * scale
  const min = Math.floor(lo / step) * step
  const max = min + step * 4
  return { min, max, ticks: Array.from({ length: 5 }, (_, i) => +(max - i * step).toFixed(3)) }
}
