import { useEffect, useRef, useState } from 'react'
import { CameraOff, ChevronRight, FishSymbol, MapPin, Pencil, Sailboat, Trash2 } from 'lucide-react'
import Image from 'next/image'
import { fish } from '../fish'
import { translate, compass, numberText, clock } from '../format'
import { locations, type Conditions } from '../marine/model'
import { formattedTime, type Catch, type Lang, type LogData, type RecordItem, type Trip } from './domain'
import type { JournalStore } from './storage'
import { incomplete } from './snapshot'

export function speciesName(id: string, lang: Lang) {
  return fish.find((f) => f.id === id)?.name[lang] ?? id
}

export function areaName(id: string, lang: Lang) {
  return locations.find((l) => l.id === id)?.[lang] ?? id
}

export function entryName(item: RecordItem, lang: Lang) {
  return 'name' in item ? item.name : speciesName(item.species, lang)
}

export function Photo({
  store,
  id,
  blob,
  lang,
}: {
  store: JournalStore
  id?: string
  blob?: Blob
  lang: Lang
}) {
  const t = translate(lang)
  const ref = useRef<HTMLSpanElement>(null)
  const [url, setUrl] = useState<string>()
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    let src: string | undefined
    async function display() {
      try {
        const photo = blob ?? (await store.photo(id!))
        if (!active) return
        src = URL.createObjectURL(photo)
        setUrl(src)
      } catch {
        if (active) setError(true)
      }
    }
    let observer: IntersectionObserver | undefined
    if (blob || ref.current?.closest('dialog') || typeof IntersectionObserver === 'undefined') void display()
    else {
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return
          observer?.disconnect()
          void display()
        },
        { rootMargin: '120px' },
      )
      observer.observe(ref.current!)
    }
    return () => {
      observer?.disconnect()
      active = false
      if (src) URL.revokeObjectURL(src)
    }
  }, [store, id, blob])
  return (
    <span ref={ref} className="j-photo">
      {error ? (
        <CameraOff role="img" aria-label={t('Photo unavailable', 'الصورة غير متوفرة')} />
      ) : (
        url && (
          <Image
            unoptimized
            src={url}
            alt={t('Catch photo', 'صورة الصيد')}
            width={700}
            height={400}
            onError={() => setError(true)}
          />
        )
      )}
    </span>
  )
}

export function measurements(item: Catch, lang: Lang) {
  const t = translate(lang)
  return [
    item.weight_kg && item.weight_kg + t(' kg', ' كجم'),
    item.length_cm && item.length_cm + t(' cm', ' سم'),
  ]
    .filter(Boolean)
    .join(' · ')
}

function tripCatches(item: Trip, data: LogData) {
  return data.catches.filter((c) => c.trip_id === item.id)
}

export function Row({
  item,
  data,
  store,
  lang,
  see,
}: {
  item: RecordItem
  data: LogData
  store: JournalStore
  lang: Lang
  see: (entry: RecordItem) => void
}) {
  const t = translate(lang)
  const count = 'name' in item ? tripCatches(item, data).length : 0
  const fields =
    'species' in item
      ? measurements(item, lang)
      : t(count + (count === 1 ? ' catch' : ' catches'), 'عدد الأسماك ' + count)
  return (
    <button className="j-row" onClick={() => see(item)}>
      <span className="j-thumb">
        {'name' in item ? (
          <Sailboat />
        ) : item.photo ? (
          <Photo key={item.photo} id={item.photo} store={store} lang={lang} />
        ) : (
          <FishSymbol />
        )}
      </span>
      <span className="j-row-info">
        <strong>
          <bdi>{entryName(item, lang)}</bdi>
        </strong>
        <span>
          <MapPin size={14} />
          {areaName(item.location, lang)}
        </span>
      </span>
      <span className="j-row-time">{formattedTime(item.happened_at, lang)}</span>
      <span className="j-row-size">{fields}</span>
      <ChevronRight className="j-arrow" size={19} />
    </button>
  )
}

function Attached({ snapshot, lang }: { snapshot: Conditions | null; lang: Lang }) {
  const t = translate(lang)
  if (!snapshot)
    return (
      <p className="j-caption">
        {t(
          'Marine data was unavailable for this time and area. Connect to the internet and save again to retry.',
          'ما توفرت بيانات البحر لهالوقت والمنطقة. اتصل بالإنترنت واحفظ مرة ثانية.',
        )}
      </p>
    )
  const { time, wind, windDir, wave, waveDir, gust, sst, tide, tideDirection, historical, stale, source } =
    snapshot
  const meters = t(' m', ' م')
  const speed = t(' km/h', ' كم/س')
  const missing = t('Unavailable', 'غير متوفر')
  const direction =
    tideDirection === 'rising' ? t('Rising', 'مدّ') : tideDirection === 'falling' ? t('Falling', 'جزر') : ''
  const tideParts = [
    tide == null ? '' : numberText(tide, 2) + meters,
    direction,
    snapshot.tideTime ? clock(snapshot.tideTime, lang) : '',
  ].filter(Boolean)
  return (
    <>
      <p className="j-caption">
        {historical ? t('Historical model', 'نموذج سابق') : t('Forecast model', 'توقعات النموذج')} ·{' '}
        {formattedTime(time, lang)}
        {stale && <strong> · {t('Outdated estimate', 'بيانات قديمة')}</strong>}
      </p>
      <dl className="j-values">
        <div>
          <dt>{t('Wind', 'الرياح')}</dt>
          <dd>{wind == null ? missing : numberText(wind) + speed + ' ' + compass(windDir, lang)}</dd>
        </div>
        <div>
          <dt>{t('Waves', 'الموج')}</dt>
          <dd>{wave == null ? missing : numberText(wave, 2) + meters + ' ' + compass(waveDir, lang)}</dd>
        </div>
        <div>
          <dt>{t('Sea temperature', 'حرارة البحر')}</dt>
          <dd>{sst == null ? missing : numberText(sst) + ' °C'}</dd>
        </div>
        <div>
          <dt>{t('Tide estimate', 'تقدير المد والجزر')}</dt>
          <dd>{tideParts.join(' · ') || missing}</dd>
        </div>
        {gust != null && (
          <div>
            <dt>{t('Gusts', 'هبّات الرياح')}</dt>
            <dd>{numberText(gust) + speed}</dd>
          </div>
        )}
      </dl>
      {tide != null && (
        <p className="j-caption">
          {t(
            'Tide heights use mean sea level. Local tide times may vary.',
            'نقيس ارتفاع المد والجزر من متوسط سطح البحر. قد تختلف الأوقات محلياً.',
          )}
        </p>
      )}
      {incomplete(snapshot) && (
        <p className="j-caption">
          {t(
            'Save again while online to update missing or outdated estimates.',
            'احفظ مرة ثانية وأنت متصل بالإنترنت لتحديث التقديرات الناقصة أو القديمة.',
          )}
        </p>
      )}
      <p className="j-caption">
        {t('Source', 'المصدر')} · <bdi>{source}</bdi>
      </p>
    </>
  )
}

export function Details({
  item,
  lang,
  data,
  store,
  see,
  add,
  edit,
  remove,
}: {
  item: RecordItem
  lang: Lang
  data: LogData
  store: JournalStore
  see: (record: RecordItem) => void
  add: (trip: Trip) => void
  edit: () => void
  remove: () => void
}) {
  const t = translate(lang)
  const trip = 'species' in item ? data.trips.find((v) => v.id === item.trip_id) : null
  return (
    <>
      <h2>
        <bdi>{entryName(item, lang)}</bdi>
      </h2>
      <p className="j-caption">
        {formattedTime(item.happened_at, lang)} · {t('Kuwait time', 'توقيت الكويت')}
      </p>
      {'species' in item && item.photo && (
        <div className="j-large">
          <Photo store={store} lang={lang} id={item.photo} />
        </div>
      )}
      <dl className="j-values">
        <div>
          <dt>{t('Fishing area', 'منطقة الحداق')}</dt>
          <dd>{areaName(item.location, lang)}</dd>
        </div>
        {item.spot && (
          <div>
            <dt>{t('Private spot', 'مكانك الخاص')}</dt>
            <dd>
              <bdi>{item.spot}</bdi>
            </dd>
          </div>
        )}
        {'species' in item && (
          <>
            {item.weight_kg != null && (
              <div>
                <dt>{t('Weight', 'الوزن')}</dt>
                <dd>{item.weight_kg + t(' kg', ' كجم')}</dd>
              </div>
            )}
            {item.length_cm != null && (
              <div>
                <dt>{t('Length', 'الطول')}</dt>
                <dd>{item.length_cm + t(' cm', ' سم')}</dd>
              </div>
            )}
            {item.bait && (
              <div>
                <dt>{t('Bait', 'الييم')}</dt>
                <dd>
                  <bdi>{item.bait}</bdi>
                </dd>
              </div>
            )}
            {item.method && (
              <div>
                <dt>{t('Method', 'طريقة الصيد')}</dt>
                <dd>
                  <bdi>{item.method}</bdi>
                </dd>
              </div>
            )}
            {trip && (
              <div>
                <dt>{t('Trip', 'الرحلة')}</dt>
                <dd>
                  <button className="j-link" onClick={() => see(trip)}>
                    <bdi>{trip.name}</bdi>
                  </button>
                </dd>
              </div>
            )}
          </>
        )}
        {item.notes && (
          <div className="j-wide">
            <dt>{t('Notes', 'ملاحظات')}</dt>
            <dd className="j-notes" dir="auto">
              {item.notes}
            </dd>
          </div>
        )}
      </dl>
      <div className="j-section">
        {'species' in item ? (
          <>
            <h3>{t('Conditions at catch time', 'حالة البحر وقت الصيد')}</h3>
            <Attached snapshot={item.conditions} lang={lang} />
          </>
        ) : (
          <>
            <h3>{t('Trip catches', 'صيد الرحلة')}</h3>
            {tripCatches(item, data).map((c) => (
              <Row key={c.id} item={c} lang={lang} data={data} store={store} see={see} />
            ))}
            <button type="button" className="j-link" onClick={() => add(item)}>
              + {t('Add a catch to this trip', 'سجّل صيداً في هذه الرحلة')}
            </button>
          </>
        )}
      </div>
      <div className="j-actions">
        <button className="j-btn j-danger" onClick={remove}>
          <Trash2 size={17} />
          {t('Delete', 'حذف')}
        </button>
        <button className="j-btn j-primary" onClick={edit}>
          <Pencil size={17} />
          {t('Edit', 'تعديل')}
        </button>
      </div>
    </>
  )
}
