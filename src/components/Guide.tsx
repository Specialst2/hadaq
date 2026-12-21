import Image from 'next/image'
import { useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FishSymbol,
  FishingHook,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  Waves,
  X,
} from 'lucide-react'
import { fish, type Fish } from '@/fish'
import { translate, monthName, type Language } from '@/format'
import { Modal } from './Modal'

type Common = { lang: Language; month: number }
type Props = Common & { inspect: (item: Fish) => void }
function Photo({ item, lang }: { item: Fish; lang: Language }) {
  // Optimized WebP assets retain stable URLs for offline reading.
  return (
    <Image
      unoptimized
      fill
      src={(process.env.NEXT_PUBLIC_PAGES_PATH || '') + item.photo}
      alt={item.name[lang] + ' · ' + item.english}
      sizes="(max-width: 600px) 50vw, 300px"
    />
  )
}

function Cards({
  items,
  lang,
  month,
  inspect,
  compact = false,
}: Props & { items: Fish[]; compact?: boolean }) {
  const t = translate(lang)
  return (
    <div className={'fishGrid' + (compact ? ' compact' : '')}>
      {items.map((item) => (
        <button type="button" className="species" key={item.id} onClick={() => inspect(item)}>
          <div className="fishPhoto">
            <Photo item={item} lang={lang} />
          </div>
          <div className="fishCaption">
            <h3>
              {item.name[lang]}
              <span lang={lang === 'ar' ? 'en' : 'ar'}>{item.name[lang === 'ar' ? 'en' : 'ar']}</span>
            </h3>
            <p>{lang === 'ar' ? <i dir="ltr">{item.scientific}</i> : item.english}</p>
            {compact && <ChevronRight size={18} />}
            {!compact && (
              <span className={'availability ' + (item.months.includes(month) ? 'in' : '')}>
                {item.months.length === 0
                  ? t('Season unconfirmed', 'الموسم غير مؤكد')
                  : item.months.includes(month)
                    ? t('In season', 'في الموسم')
                    : t('Outside reported season', 'خارج الموسم المُسجّل')}
              </span>
            )}
          </div>
        </button>
      ))}
    </div>
  )
}

export function Seasonal(props: Props) {
  const { lang, month } = props
  const t = translate(lang)
  const now = fish.filter((item) => item.months.includes(month))
  return (
    <section className="seasonal">
      <div className="sectionHead">
        <h2>{t('In season now', 'موسمها الحين')}</h2>
        <a href="#guide" className="link">
          {t('View fish guide', 'دليل الأسماك')}
          <ArrowRight size={17} />
        </a>
      </div>
      {now.length ? (
        <Cards items={now.slice(0, 4)} {...props} compact />
      ) : (
        <p className="caption">
          {t('No confirmed season reports for this month.', 'لا توجد مواسم مؤكدة لهذا الشهر.')}
        </p>
      )}
      {!!now.length && (
        <p className="caption">
          {t('Anglers in Al-Anba reported these fish in ', 'بحسب لقاءات الأنباء، هالأسماك من صيد شهر ')}
          {monthName(month, lang)}
          {t('. Check for closures before fishing.', '. تأكد من فترات الحظر قبل الصيد.')}
        </p>
      )}
    </section>
  )
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0640\s-]/g, '')
    .replace(/ة/g, 'ه')
}

export function Guide({ lang, month, inspect }: Props) {
  const t = translate(lang)
  const [search, setSearch] = useState('')
  const [pick, setPick] = useState(0)
  const [season, setSeason] = useState('all')
  const selected = pick || month
  const matches = fish.filter((item) => {
    const names = [item.name.en, item.name.ar, item.english, item.scientific, ...item.aliases]
    if (!names.some((name) => normalize(name).includes(normalize(search)))) return false
    if (season === 'unknown') return item.months.length === 0
    if (season === 'out') return !!item.months.length && !item.months.includes(selected)
    return season === 'all' || item.months.includes(selected)
  })
  const clear = () => {
    setSearch('')
    setPick(0)
    setSeason('all')
  }
  return (
    <section className="guide">
      <div className="viewTitle">
        <div>
          <h1>{t('Fish guide', 'دليل الأسماك')}</h1>
          <p>
            {t(
              'Find each fish by its Kuwaiti name, then check its season and bait.',
              'دوّر على السمكة باسمها الكويتي وشوف موسمها والييم المناسب لها.',
            )}
          </p>
        </div>
      </div>
      <div className="filters">
        <div className="searchBox">
          <Search size={19} />
          <input
            type="text"
            value={search}
            aria-label={t('Search species', 'ابحث عن سمكة')}
            placeholder={t(
              'Search by local, English or scientific name',
              'ابحث بالاسم المحلي أو الإنجليزي أو العلمي',
            )}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              className="round"
              type="button"
              aria-label={t('Clear search', 'مسح البحث')}
              onClick={() => setSearch('')}
            >
              <X size={17} />
            </button>
          )}
        </div>
        <label>
          <CalendarDays size={18} />
          <select
            value={pick}
            aria-label={t('Month', 'الشهر')}
            onChange={(e) => {
              setPick(+e.target.value)
              if (season === 'all' || season === 'unknown') setSeason('in')
            }}
          >
            <option value="0">{t('This month', 'هذا الشهر')}</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 1}>
                {monthName(i + 1, lang)}
              </option>
            ))}
          </select>
          <ChevronDown size={16} />
        </label>
        <label>
          <FishSymbol size={19} />
          <select
            value={season}
            aria-label={t('Season', 'الموسم')}
            onChange={(e) => setSeason(e.target.value)}
          >
            <option value="all">{t('All species', 'كل الأسماك')}</option>
            <option value="in">{t('In season', 'في الموسم')}</option>
            <option value="out">{t('Out of season', 'خارج الموسم')}</option>
            <option value="unknown">{t('Unconfirmed', 'غير مؤكد')}</option>
          </select>
          <ChevronDown size={16} />
        </label>
      </div>
      <div className="sectionHead results">
        <h2 aria-live="polite">
          {season === 'all' || season === 'unknown' ? t('Species', 'الأسماك') : monthName(selected, lang)}{' '}
          <span>({matches.length})</span>
        </h2>
        {pick || search || season !== 'all' ? (
          <button type="button" className="link" onClick={clear}>
            {t('Clear filters', 'إلغاء التصفية')}
          </button>
        ) : null}
      </div>
      {matches.length ? (
        <Cards items={matches} lang={lang} month={selected} inspect={inspect} />
      ) : (
        <div className="panel noChart">
          {t('No fish match these filters.', 'لا توجد أسماك مطابقة لهذه الخيارات.')}
          <button className="link" onClick={clear}>
            {t('Show all fish', 'عرض كل الأسماك')}
          </button>
        </div>
      )}
      <div className="marineNotes">
        <ShieldAlert size={20} />
        <p>
          {t(
            'Al-Anba reports can cover just part of a month. Check local closures, gear rules and size limits before fishing.',
            'قد يشمل الموسم جزءاً من الشهر حسب لقاءات الأنباء. قبل الطلعة تأكد من فترات الحظر والأدوات والأحجام المسموحة.',
          )}
        </p>
      </div>
    </section>
  )
}

export function SpeciesDetails({
  lang,
  item,
  month,
  onClose,
  onLog,
}: Common & { item: Fish; onClose: () => void; onLog: () => void }) {
  const t = translate(lang)
  const info = [
    { Icon: FishingHook, title: t('Bait', 'الييم'), text: item.bait[lang] },
    { Icon: MapPin, title: t('Habitat', 'أماكن تواجدها'), text: item.habitat[lang] },
    { Icon: Waves, title: t('Technique', 'طريقة الصيد'), text: item.technique[lang] },
    {
      Icon: ShieldAlert,
      title: t('Kuwait restrictions', 'ضوابط الصيد في الكويت'),
      text: item.restriction[lang],
    },
  ]
  return (
    <Modal lang={lang} label={item.name[lang]} onClose={onClose} kind="speciesDetail">
      <div className="fullPhoto">
        <Photo item={item} lang={lang} />
      </div>
      <div className="detailsContent">
        <div className="sectionHead">
          <h2>
            {item.name[lang]} <span>{item.name[lang === 'ar' ? 'en' : 'ar']}</span>
          </h2>
          <button type="button" className="primary" onClick={onLog}>
            <Plus size={17} />
            {t('Log catch', 'سجل صيدك')}
          </button>
        </div>
        <p className="caption" dir="ltr">
          {item.english} · <i>{item.scientific}</i>
        </p>
        <p>{item.description[lang]}</p>
        <h3>
          <CalendarDays />
          {item.months.length
            ? t('Season reports in Al-Anba', 'الموسم حسب لقاءات الأنباء')
            : t('Season unconfirmed', 'الموسم غير مؤكد')}
        </h3>
        <div className="months">
          {Array.from({ length: 12 }, (_, i) => {
            const active = item.months.includes(i + 1)
            return (
              <span
                key={i}
                className={active ? 'active' : ''}
                aria-current={i + 1 === month ? 'date' : undefined}
                title={monthName(i + 1, lang)}
              >
                {monthName(i + 1, lang, true)}
                <span className="assistive">
                  {active ? t(' in season', ' في الموسم') : t(' unconfirmed', ' غير مؤكد')}
                </span>
              </span>
            )
          })}
        </div>
        <p>{item.season[lang]}</p>
        <p className="caption">
          {t(
            'Check local rules even when this fish is in season.',
            'حتى لو كان موسمها، تأكد إن صيدها مسموح في منطقتك.',
          )}
        </p>
        {info.map(({ Icon, title, text }) => (
          <div key={title}>
            <h3>
              <Icon />
              {title}
            </h3>
            <p>{text}</p>
          </div>
        ))}
        <details>
          <summary>{t('Sources and photo credit', 'المصادر وحقوق الصورة')}</summary>
          <ul>
            {item.sources.map(({ title, url }, i) => (
              <li key={i}>
                <a dir="auto" href={url} target="_blank" rel="noreferrer">
                  {title} <ExternalLink size={12} />
                </a>
              </li>
            ))}
          </ul>
          <p className="caption">
            <a href={item.photoSource} target="_blank" rel="noreferrer">
              {item.credit}
            </a>{' '}
            ·{' '}
            <a href={item.licenseUrl} target="_blank" rel="noreferrer">
              {item.license}
            </a>{' '}
            · {t('Resized WebP', 'نسخة WebP مصغّرة')}
          </p>
        </details>
        <button type="button" className="finish" onClick={onClose}>
          {t('Back to fish', 'العودة للأسماك')}
        </button>
      </div>
    </Modal>
  )
}
