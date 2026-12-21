'use client'

import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Download, LockKeyhole, LogOut, Plus, Sailboat, Trash2, Check } from 'lucide-react'
import { Modal } from '../components/Modal'
import { translate } from '../format'
import { kuwaitTime } from '../marine/model'
import { Account } from './Account'
import { Editor, type EditRequest } from './Editor'
import { Details, entryName, Row } from './Details'
import { Statistics, Totals } from './Statistics'
import { byNewest, summarize, type Lang, type LogData, type RecordItem } from './domain'
import { deviceStore, StaleEntry, type JournalStore } from './storage'
import { exportFile } from './photos'
import './journal.css'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
type Props = {
  lang: Lang
  locationId: string
  quickCatch: boolean
  onConsumed: () => void
  speciesId?: string
}
type Overlay = { kind: 'show' | 'remove'; item: RecordItem } | { kind: 'edit'; form: EditRequest }
type Page = 'catches' | 'trips' | 'stats'

export default function Journal(props: Props) {
  if (!url || !key) return <Log {...props} store={deviceStore} />
  return (
    <Account url={url} apiKey={key} lang={props.lang}>
      {({ id, store, logout, email }) => (
        <Log {...props} key={id} store={store} logout={logout} email={email} />
      )}
    </Account>
  )
}

function Log({
  lang,
  locationId,
  quickCatch,
  speciesId,
  onConsumed,
  store,
  email,
  logout,
}: Props & {
  store: JournalStore
  logout?: () => Promise<boolean>
  email?: string
}) {
  const t = translate(lang)
  const [data, setData] = useState<LogData | null>(null)
  const [failed, setFailed] = useState(false)
  const [page, setPage] = useState<Page>('catches')
  const [panel, setPanel] = useState<Overlay | null>(null)
  const [busy, setBusy] = useState(false)
  const notices = {
    removed: t('Entry deleted.', 'تم الحذف.'),
    saved: t('Catch saved with marine estimates.', 'حُفظ الصيد مع تقديرات حالة البحر.'),
    unavailable: t(
      'Catch saved. No marine data was available for that time.',
      'حفظنا صيدك. ما توفرت بيانات البحر لهالوقت.',
    ),
    trip: t('Trip saved.', 'تم حفظ الرحلة.'),
    exported: t(
      'Keep your export private. It includes your photos and locations.',
      'احتفظ بالملف في مكان آمن. فيه صورك ومواقعك.',
    ),
  }
  const errors = {
    photo: t(
      'The old photo may still be in your private storage.',
      'قد تظل الصورة القديمة في مساحة التخزين الخاصة بك.',
    ),
    stale: t(
      'This entry changed elsewhere. Reopen it to see the latest version.',
      'تغيّر السجل في مكان آخر. افتحه من جديد عشان تشوف آخر تعديل.',
    ),
    write: t(
      'Hadaq could not save this entry. Check browser storage space and site permissions.',
      'تعذّر الحفظ في المتصفح. تأكد من المساحة المتاحة وأذونات الموقع.',
    ),
    cloud: t(
      'Hadaq could not confirm the change. Check your connection and reload before trying again.',
      'تعذّر تأكيد التعديل. تأكد من اتصالك وأعد تحميل الصفحة قبل المحاولة مرة ثانية.',
    ),
    download: t(
      'Could not export all entries and photos. Check your connection and retry.',
      'تعذّر تصدير جميع السجلات والصور. تحقق من الاتصال وحاول مجدداً.',
    ),
    logout: t(
      'Unable to sign out. Check your connection and retry.',
      'تعذّر تسجيل الخروج. تحقق من الاتصال وحاول مرة أخرى.',
    ),
  }
  const [status, setMessage] = useState<keyof typeof notices | ''>('')
  const [problem, setError] = useState<keyof typeof errors | ''>('')
  const message = status ? notices[status] : ''
  const error = problem ? errors[problem] : ''
  const [count, setCount] = useState(30)
  const [request, setRequest] = useState(0)
  const refresh = () => setRequest((n) => n + 1)
  useEffect(() => {
    let current = true
    store
      .load()
      .then((items) => {
        if (!current) return
        setData({ catches: items.catches.sort(byNewest), trips: items.trips.sort(byNewest) })
        setFailed(false)
      })
      .catch(() => {
        if (current) setFailed(true)
      })
    return () => {
      current = false
    }
  }, [store, request])

  const active: Overlay | null = quickCatch ? { kind: 'edit', form: { kind: 'catch', speciesId } } : panel
  const stats = useMemo(() => data && summarize(data), [data])
  const isLocal = store === deviceStore
  function open(next: Overlay | null) {
    if (quickCatch) onConsumed()
    setPanel(next)
    setError('')
    setMessage('')
  }
  function see(item: RecordItem) {
    open({ kind: 'show', item })
  }
  function changePage(value: Page) {
    setPage(value)
    setCount(30)
    setMessage('')
    setError('')
  }
  async function change(entry: RecordItem, action: 'save' | 'delete', upload?: Blob) {
    setBusy(true)
    setError('')
    try {
      const removed = await store.change(entry, action, upload)
      refresh()
      open(null)
      if (action === 'save') {
        changePage('species' in entry ? 'catches' : 'trips')
        if (isLocal && navigator.storage?.persist) {
          void navigator.storage.persist().catch(() => false)
        }
      }
      setMessage(
        action === 'delete'
          ? 'removed'
          : 'name' in entry
            ? 'trip'
            : entry.conditions
              ? 'saved'
              : 'unavailable',
      )
      if (!removed) setError('photo')
    } catch (cause) {
      if (cause instanceof StaleEntry) {
        refresh()
        setError('stale')
      } else setError(isLocal ? 'write' : 'cloud')
    } finally {
      setBusy(false)
    }
  }
  async function download() {
    if (!data) return
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await exportFile(data, store, kuwaitTime())
      setMessage('exported')
    } catch {
      setError('download')
    } finally {
      setBusy(false)
    }
  }
  async function signOut() {
    if (!logout) return
    setBusy(true)
    try {
      if (!(await logout())) throw new Error()
    } catch {
      setError('logout')
    } finally {
      setBusy(false)
    }
  }
  const tabs = {
    catches: t('Catches', 'الصيد'),
    trips: t('Trips', 'الرحلات'),
    stats: t('Stats', 'الإحصائيات'),
  }
  const catches = page === 'catches'
  const items = data && page !== 'stats' ? data[page] : []
  const record = active && active.kind !== 'edit' ? active.item : null
  const modalTitle =
    active?.kind === 'edit'
      ? active.form.kind === 'catch'
        ? active.form.original
          ? t('Edit catch', 'تعديل الصيد')
          : t('Log catch', 'سجل صيدك')
        : active.form.original
          ? t('Edit trip', 'تعديل الرحلة')
          : t('Add trip', 'إضافة رحلة')
      : active?.kind === 'remove'
        ? 'name' in active.item
          ? t('Delete trip?', 'حذف الرحلة؟')
          : t('Delete catch?', 'حذف الصيد؟')
        : record
          ? entryName(record, lang)
          : ''
  const close = () => {
    if (!busy) open(null)
  }
  return (
    <div className="j-root">
      <div className="j-heading j-top">
        <div>
          <h1>{t('My log', 'سجلي')}</h1>
          <p className="j-caption j-privacy">
            <LockKeyhole size={14} />
            {isLocal ? t('Saved only in this browser', 'محفوظ في هذا المتصفح فقط') : <bdi>{email}</bdi>}
          </p>
        </div>
        <div className="j-tools">
          {logout && (
            <button className="j-btn" disabled={busy} onClick={signOut}>
              <LogOut size={17} />
              {t('Sign out', 'تسجيل الخروج')}
            </button>
          )}
          <button className="j-btn" disabled={busy || !data} onClick={download}>
            <Download size={17} />
            {t('Export', 'تصدير')}
          </button>
          <button
            className="j-btn"
            disabled={busy || !data}
            onClick={() => open({ kind: 'edit', form: { kind: 'trip' } })}
          >
            <Plus size={18} />
            {t('Add trip', 'إضافة رحلة')}
          </button>
        </div>
      </div>
      {failed && (
        <div className="j-error" role="alert">
          {isLocal
            ? t(
                'Your log could not be opened. Enable browser storage and try again.',
                'تعذّر فتح السجل. فعّل التخزين في المتصفح وأعد المحاولة.',
              )
            : t(
                'Your log could not be loaded. Check your connection and account.',
                'تعذّر تحميل السجل. تحقق من اتصالك وحسابك.',
              )}
          <button className="j-link" onClick={refresh}>
            {t('Retry', 'إعادة المحاولة')}
          </button>
        </div>
      )}
      {!failed && !data && <p role="status">{t('Opening your log…', 'جارٍ فتح سجلك…')}</p>}
      {!active && error && (
        <p className="j-error" role="alert">
          {error}
        </p>
      )}
      {message && !active && (
        <div className="j-notice" role="status">
          <Check size={17} />
          {message}
        </div>
      )}
      {data && stats && (
        <>
          <Totals stats={stats} lang={lang} />
          <div className="j-box">
            <div className="j-tabs" role="group" aria-label={t('Journal view', 'عرض السجل')}>
              {(Object.keys(tabs) as Page[]).map((id) => (
                <button key={id} aria-pressed={id === page} onClick={() => changePage(id)}>
                  {tabs[id]}
                </button>
              ))}
            </div>
            {page === 'stats' ? (
              <Statistics lang={lang} stats={stats} data={data} see={see} />
            ) : !items.length ? (
              <div className="j-empty">
                {catches ? <BookOpen size={36} /> : <Sailboat size={36} />}
                <h2>
                  {catches ? t('No catches yet', 'ما سجّلت صيد بعد') : t('No trips yet', 'ما سجّلت رحلات بعد')}
                </h2>
                <p>
                  {catches
                    ? t('Add a photo and record the bait you used.', 'أضف صورة وسجّل الييم اللي استخدمته.')
                    : t(
                        'Group catches by trip. You can also log a trip with no catches.',
                        'اجمع صيدك حسب الرحلة. تقدر تسجّل طلعتك حتى لو ما صدت.',
                      )}
                </p>
                <button
                  className="j-btn j-primary"
                  onClick={() => open({ kind: 'edit', form: { kind: catches ? 'catch' : 'trip' } })}
                >
                  <Plus size={18} />
                  {catches
                    ? t('Add your first catch', 'سجّل أول صيدة')
                    : t('Add your first trip', 'سجّل أول رحلة')}
                </button>
              </div>
            ) : (
              <div className="j-list">
                {items.slice(0, count).map((item) => (
                  <Row key={item.id} item={item} data={data} store={store} lang={lang} see={see} />
                ))}
                {items.length > count && (
                  <button className="j-link" onClick={() => setCount(count + 30)}>
                    {t('Show more', 'عرض المزيد')}
                  </button>
                )}
              </div>
            )}
          </div>
          {isLocal && (
            <p className="j-caption j-backup">
              {t(
                'Anyone using this browser profile can read your log. Export it before clearing site data.',
                'أي شخص يستخدم نفس الملف الشخصي في المتصفح يقدر يقرأ سجلك. صدّر نسخة قبل ما تمسح بيانات الموقع.',
              )}
            </p>
          )}
          {active && (
            <Modal
              key={active.kind + (record?.id ?? '')}
              lang={lang}
              label={modalTitle}
              onClose={close}
              kind="j-modal"
            >
              {active.kind === 'edit' ? (
                <>
                  <h2>{modalTitle}</h2>
                  <Editor
                    request={active.form}
                    locationId={locationId}
                    lang={lang}
                    trips={data.trips}
                    store={store}
                    error={error}
                    busy={busy}
                    setBusy={setBusy}
                    save={(entry, upload) => change(entry, 'save', upload)}
                    close={close}
                  />
                </>
              ) : active.kind === 'remove' ? (
                <>
                  <h2>{modalTitle}</h2>
                  <p className="j-caption">
                    <strong>
                      <bdi>{entryName(active.item, lang)}</bdi>
                    </strong>{' '}
                    ·{' '}
                    {'name' in active.item
                      ? t(
                          'This permanently deletes the trip. You keep all its catches.',
                          'تنحذف الرحلة نهائياً ويبقى صيدك في السجل.',
                        )
                      : t(
                          'This permanently deletes the catch and its photo.',
                          'تنحذف الصيدة وصورتها نهائياً.',
                        )}
                  </p>
                  {error && (
                    <p className="j-error" role="alert">
                      {error}
                    </p>
                  )}
                  <div className="j-actions">
                    <button className="j-btn" disabled={busy} onClick={close}>
                      {t('Cancel', 'إلغاء')}
                    </button>
                    <button
                      className="j-btn j-remove"
                      disabled={busy}
                      onClick={() => change(active.item, 'delete')}
                    >
                      <Trash2 size={17} />
                      {busy ? t('Deleting…', 'جارٍ الحذف…') : t('Delete', 'حذف')}
                    </button>
                  </div>
                </>
              ) : (
                <Details
                  item={active.item}
                  lang={lang}
                  data={data}
                  store={store}
                  see={see}
                  add={(trip) => open({ kind: 'edit', form: { kind: 'catch', trip } })}
                  edit={() =>
                    open({
                      kind: 'edit',
                      form:
                        'name' in active.item
                          ? { kind: 'trip', original: active.item }
                          : { kind: 'catch', original: active.item },
                    })
                  }
                  remove={() => open({ kind: 'remove', item: active.item })}
                />
              )}
            </Modal>
          )}
        </>
      )}
    </div>
  )
}
