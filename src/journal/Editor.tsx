import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Camera, CloudSun, X } from 'lucide-react'
import { fish } from '../fish'
import { translate } from '../format'
import { kuwaitTime, locations } from '../marine/model'
import { snapshotFor } from './snapshot'
import { getConditions } from '../marine'
import { Photo } from './Details'
import { validEntry, type Catch, type Lang, type RecordItem, type Trip } from './domain'
import { preparePhoto } from './photos'
import type { JournalStore } from './storage'

export type EditRequest =
  | {
      kind: 'catch'
      original?: Catch
      trip?: Trip
      speciesId?: string
    }
  | {
      kind: 'trip'
      original?: Trip
    }

export function Editor({
  request,
  lang,
  trips,
  locationId,
  store,
  busy,
  setBusy,
  error,
  save,
  close,
}: {
  request: EditRequest
  lang: Lang
  trips: Trip[]
  locationId: string
  store: JournalStore
  busy: boolean
  setBusy: (busy: boolean) => void
  error: string
  save: (entry: RecordItem, upload?: Blob) => Promise<void>
  close: () => void
}) {
  const t = translate(lang)
  const { original } = request
  const isCatch = request.kind === 'catch'
  const previous = isCatch ? request.original : undefined
  const linked = isCatch ? request.trip : undefined
  const known = previous && fish.some((f) => f.id === previous.species)
  const [species, setSpecies] = useState(
    previous ? (known ? previous.species : 'other') : isCatch ? (request.speciesId ?? '') : '',
  )
  const [when, setWhen] = useState(() => {
    const now = kuwaitTime()
    const older = linked && linked.happened_at.slice(0, 10) < now.slice(0, 10)
    return original?.happened_at ?? (older ? linked.happened_at : now)
  })
  const [area, setArea] = useState(original?.location ?? linked?.location ?? locationId)
  const [spot, setSpot] = useState(original?.spot ?? linked?.spot ?? '')
  const [photo, setPhoto] = useState(previous?.photo ?? null)
  const [image, setImage] = useState<Blob>()
  const [processing, setProcessing] = useState(false)
  const [alert, setAlert] = useState('')
  const now = kuwaitTime()
  const optional = t('Optional', 'اختياري')
  const editing = original != null

  function chooseTrip(id: string) {
    const trip = trips.find((v) => v.id === id)
    if (!trip || editing) return
    setArea(trip.location)
    setSpot(trip.spot)
    if (trip.happened_at.slice(0, 10) !== when.slice(0, 10)) setWhen(trip.happened_at)
  }

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''
    setAlert('')
    setProcessing(true)
    try {
      const next = await preparePhoto(file)
      setPhoto(crypto.randomUUID())
      setImage(next)
    } catch {
      setAlert(
        t(
          'This photo could not be read. Try a JPG, PNG or WebP under 20 MB.',
          'تعذّر فتح الصورة. جرّب صورة JPG أو PNG أو WebP بحجم أقل من ٢٠ ميغابايت.',
        ),
      )
    } finally {
      setProcessing(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || processing) return
    const fields = new FormData(event.currentTarget)
    const read = (key: string) => String(fields.get(key) || '').trim()
    const number = (key: string) => (read(key) ? Number(read(key)) : null)
    const common = {
      id: original?.id ?? crypto.randomUUID(),
      revision: original?.revision ?? 0,
      happened_at: when,
      location: area,
      spot: spot.trim(),
      notes: read('notes'),
    }
    const item: RecordItem = isCatch
      ? {
          ...common,
          species: species === 'other' ? read('custom') : species,
          weight_kg: number('weight'),
          length_cm: number('length'),
          trip_id: read('trip') || null,
          method: read('method'),
          bait: read('bait'),
          photo,
          conditions: null,
        }
      : { ...common, name: read('name') }
    if (
      !validEntry(
        item,
        kuwaitTime(),
        locations.map((l) => l.id),
      )
    ) {
      setAlert(
        t(
          'Check the name and measurements. The date and time cannot be in the future.',
          'راجع الاسم والقياسات. تأكد إن التاريخ والوقت مو في المستقبل.',
        ),
      )
      return
    }
    setAlert('')
    setBusy(true)
    if ('species' in item) item.conditions = await snapshotFor(item, previous, getConditions)
    await save(item, image)
  }

  return (
    <form className="j-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        {isCatch ? (
          <>
            <label className="j-wide">
              {t('Species', 'نوع السمكة')}
              <select
                name="species"
                value={species}
                onChange={(event) => setSpecies(event.target.value)}
                required
              >
                <option value="">{t('Select a fish', 'اختر نوع السمكة')}</option>
                {fish.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name[lang]} · {lang === 'ar' ? f.name.en : f.english}
                  </option>
                ))}
                <option value="other">{t('Other species', 'نوع آخر')}</option>
              </select>
            </label>
            {species === 'other' && (
              <label className="j-wide">
                {t('Fish name', 'اسم السمكة')}
                <input
                  name="custom"
                  required
                  maxLength={100}
                  dir="auto"
                  defaultValue={known ? '' : previous?.species}
                />
              </label>
            )}
            <div className="j-wide j-photo-field">
              {photo && (
                <span className="j-thumb">
                  <Photo key={photo} id={photo} blob={image} store={store} lang={lang} />
                </span>
              )}
              <label className="j-btn">
                <Camera size={18} />
                {processing
                  ? t('Processing…', 'جارٍ التجهيز…')
                  : photo
                    ? t('Change photo', 'تغيير الصورة')
                    : t('Add photo', 'إضافة صورة')}
                <input
                  type="file"
                  name="photo"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
                  aria-label={t('Photo', 'الصورة')}
                  disabled={processing}
                  onChange={selectPhoto}
                />
              </label>
              {photo && (
                <button
                  type="button"
                  className="j-btn j-danger"
                  aria-label={t('Remove photo', 'حذف الصورة')}
                  disabled={processing}
                  onClick={() => {
                    setPhoto(null)
                    setImage(undefined)
                  }}
                >
                  <X size={18} />
                </button>
              )}
            </div>
            <label>
              {t('Weight (kg)', 'الوزن (كجم)')}
              <input
                name="weight"
                inputMode="decimal"
                type="number"
                min={0.001}
                max={10000}
                step={0.001}
                placeholder={optional}
                defaultValue={previous?.weight_kg ?? ''}
              />
            </label>
            <label>
              {t('Length (cm)', 'الطول (سم)')}
              <input
                name="length"
                inputMode="decimal"
                type="number"
                min={0.1}
                max={5000}
                step={0.1}
                placeholder={optional}
                defaultValue={previous?.length_cm ?? ''}
              />
            </label>
            {trips.length > 0 && (
              <label className="j-wide">
                {t('Trip', 'الرحلة')}
                <select
                  name="trip"
                  defaultValue={previous?.trip_id ?? linked?.id ?? ''}
                  onChange={(e) => chooseTrip(e.target.value)}
                >
                  <option value="">{t('No linked trip', 'بدون ربط برحلة')}</option>
                  {trips.map((trip) => (
                    <option key={trip.id} value={trip.id}>
                      {trip.name} · {trip.happened_at.slice(0, 10)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        ) : (
          <label className="j-wide">
            {t('Trip name', 'اسم الرحلة')}
            <input name="name" required maxLength={100} defaultValue={request.original?.name} dir="auto" />
          </label>
        )}
        <label className="j-wide">
          {t('Date and time in Kuwait', 'التاريخ والوقت بتوقيت الكويت')}
          <input
            name="time"
            type="datetime-local"
            min="1900-01-01T00:00"
            max={now}
            required
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
        </label>
        <label>
          {t('Fishing area', 'منطقة الحداق')}
          <select name="location" value={area} required onChange={(e) => setArea(e.target.value)}>
            {locations.map((l) => (
              <option value={l.id} key={l.id}>
                {l[lang]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Private spot', 'مكانك الخاص')}
          <input
            name="spot"
            maxLength={120}
            value={spot}
            onChange={(e) => setSpot(e.target.value)}
            dir="auto"
            placeholder={optional}
          />
        </label>
        {isCatch && (
          <>
            <label>
              {t('Bait', 'الييم')}
              <input
                name="bait"
                maxLength={100}
                defaultValue={previous?.bait}
                dir="auto"
                placeholder={optional}
              />
            </label>
            <label>
              {t('Method', 'طريقة الصيد')}
              <input
                name="method"
                maxLength={100}
                defaultValue={previous?.method}
                dir="auto"
                placeholder={optional}
              />
            </label>
          </>
        )}
        <label className="j-wide">
          {t('Notes', 'ملاحظات')}
          <textarea
            name="notes"
            maxLength={3000}
            rows={2}
            defaultValue={original?.notes}
            dir="auto"
            placeholder={optional}
          />
        </label>
      </fieldset>
      {isCatch && (
        <p className="j-caption j-model">
          <CloudSun size={19} />
          {t(
            'Hadaq saves available sea conditions with your catch.',
            'يضيف حداق تقديرات حالة البحر وقت الصيد إذا توفرت.',
          )}
        </p>
      )}
      {(alert || error) && (
        <p className="j-error" role="alert">
          {alert || error}
        </p>
      )}
      <div className="j-actions">
        <button className="j-btn" type="button" disabled={busy} onClick={close}>
          {t('Cancel', 'إلغاء')}
        </button>
        <button className="j-btn j-primary" type="submit" disabled={busy || processing}>
          {busy
            ? t('Saving…', 'جارٍ الحفظ…')
            : isCatch
              ? t('Save catch', 'حفظ الصيد')
              : t('Save trip', 'حفظ الرحلة')}
        </button>
      </div>
    </form>
  )
}
