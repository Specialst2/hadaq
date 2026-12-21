import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { LockKeyhole } from 'lucide-react'
import type { JournalStore } from './storage'
import { translate, type Language } from '../format'

type Access = {
  id: string
  email: string
  store: JournalStore
  logout: () => Promise<boolean>
}

type AuthState = { db: SupabaseClient; access: Access | null }

export function Account({
  url,
  apiKey,
  lang,
  children,
}: {
  url: string
  apiKey: string
  lang: Language
  children: (access: Access) => ReactNode
}) {
  const t = translate(lang)
  const [state, setState] = useState<AuthState>()
  const [failed, setFailed] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [expired, setExpired] = useState(false)
  useEffect(() => {
    let dead = false
    let unsubscribe: (() => void) | undefined
    void import('./cloud')
      .then(({ connect, cloudStore }) => {
        if (dead) return
        const params = new URLSearchParams(location.search)
        const redirect = params.get('journal')
        const hash = new URLSearchParams(location.hash.slice(1))
        const isAuth = redirect || hash.has('access_token') || hash.has('error')
        const db = connect(url, apiKey)
        const { data } = db.auth.onAuthStateChange((event, session) => {
          if (dead) return
          if (event === 'INITIAL_SESSION' && isAuth) {
            history.replaceState(history.state, '', location.pathname + '#log')
            if (!session || hash.has('error')) setExpired(true)
          }
          if (
            event === 'PASSWORD_RECOVERY' ||
            (event === 'INITIAL_SESSION' &&
              redirect === 'recovery' &&
              params.has('code') &&
              !hash.has('error') &&
              session)
          ) {
            setRecovering(true)
          }
          if (!session) setRecovering(false)
          const user = session?.user
          setState((current) => {
            if (!user) return { db, access: null }
            if (current?.access?.id === user.id) return current
            return {
              db,
              access: {
                id: user.id,
                email: user.email ?? '',
                store: cloudStore(db, user.id),
                async logout() {
                  return !(await db.auth.signOut({ scope: 'local' })).error
                },
              },
            }
          })
        })
        unsubscribe = () => data.subscription.unsubscribe()
      })
      .catch(() => {
        if (!dead) setFailed(true)
      })
    return () => {
      dead = true
      unsubscribe?.()
    }
  }, [url, apiKey])
  if (failed)
    return (
      <div className="j-empty">
        <p role="alert">{t('Unable to connect to your account.', 'تعذّر الاتصال بحسابك.')}</p>
        <button className="j-btn" onClick={() => location.reload()}>
          {t('Retry', 'حاول مرة أخرى')}
        </button>
      </div>
    )
  if (!state) return <p role="status">{t('Opening your log…', 'جارٍ فتح سجلك…')}</p>
  if (state.access && !recovering) return children(state.access)

  return (
    <SignIn
      key={recovering ? 'change' : 'signin'}
      lang={lang}
      db={state.db}
      recovery={recovering}
      done={() => setRecovering(false)}
      expired={expired}
    />
  )
}

function SignIn({
  db,
  lang,
  recovery,
  done,
  expired,
}: {
  db: SupabaseClient
  lang: Language
  recovery: boolean
  done: () => void
  expired: boolean
}) {
  const t = translate(lang)
  const [mode, setMode] = useState<'login' | 'signup' | 'reset' | 'change'>(recovery ? 'change' : 'login')
  const [message, setMessage] = useState<'check' | 'expired' | 'failed' | 'limited' | null>(
    expired ? 'expired' : null,
  )
  const [working, setWorking] = useState(false)
  const labels = {
    login: t('Sign in', 'تسجيل الدخول'),
    signup: t('Create account', 'إنشاء حساب'),
    reset: t('Send reset link', 'إرسال رابط التغيير'),
    change: t('Save new password', 'حفظ كلمة المرور الجديدة'),
  }
  const messages = {
    check: t(
      'Open the link in your email using this browser.',
      'افتح الرابط اللي وصلك بالإيميل في هذا المتصفح.',
    ),
    expired: t(
      'This link has expired or is invalid. Request a new link.',
      'انتهت صلاحية الرابط أو أنه غير صالح. اطلب رابطاً جديداً.',
    ),
    failed: t(
      'Check your details and internet connection, then try again.',
      'تأكد من بياناتك واتصالك بالإنترنت ثم حاول مرة أخرى.',
    ),
    limited: t(
      'Too many attempts. Wait a few minutes and try again.',
      'محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى.',
    ),
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (working) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    const redirect = location.origin + location.pathname + '?journal='
    setWorking(true)
    setMessage(null)
    try {
      const result =
        mode === 'signup'
          ? await db.auth.signUp({ email, password, options: { emailRedirectTo: redirect + 'confirmed' } })
          : mode === 'reset'
            ? await db.auth.resetPasswordForEmail(email, { redirectTo: redirect + 'recovery' })
            : mode === 'change'
              ? await db.auth.updateUser({ password })
              : await db.auth.signInWithPassword({ email, password })
      if (result.error) setMessage(result.error.status === 429 ? 'limited' : 'failed')
      else if (mode === 'change') done()
      else if (mode === 'reset' || mode === 'signup') setMessage('check')
    } catch {
      setMessage('failed')
    } finally {
      setWorking(false)
    }
  }
  return (
    <div className="j-login j-box">
      <LockKeyhole size={26} color="var(--accent)" />
      <h1>{t('My log', 'سجلي')}</h1>
      <p>{t('Sign in to view your private fishing log.', 'سجّل دخولك عشان تفتح سجل صيدك الخاص.')}</p>
      <form onSubmit={submit}>
        {mode !== 'change' && (
          <label>
            {t('Email', 'البريد الإلكتروني')}
            <input name="email" type="email" autoComplete="email" dir="ltr" required maxLength={254} />
          </label>
        )}
        {mode !== 'reset' && (
          <label>
            {mode === 'login'
              ? t('Password', 'كلمة المرور')
              : t('New password · 8+ characters', 'كلمة مرور جديدة من ٨ أحرف على الأقل')}
            <input
              name="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              dir="ltr"
              required
              minLength={mode === 'login' ? 1 : 8}
              maxLength={128}
            />
          </label>
        )}
        {message && (
          <p role="status" className={message === 'check' ? 'j-notice' : 'j-error'}>
            {messages[message]}
          </p>
        )}
        <button className="j-btn j-primary" disabled={working}>
          {working ? t('Working…', 'جارٍ التنفيذ…') : labels[mode]}
        </button>
      </form>
      {mode !== 'change' && (
        <button
          className="j-link"
          disabled={working}
          onClick={() => {
            setMode(mode === 'login' ? 'signup' : 'login')
            setMessage(null)
          }}
        >
          {labels[mode === 'login' ? 'signup' : 'login']}
        </button>
      )}
      {mode === 'login' && (
        <button
          className="j-link"
          disabled={working}
          onClick={() => {
            setMode('reset')
            setMessage(null)
          }}
        >
          {t('Forgot your password?', 'نسيت كلمة المرور؟')}
        </button>
      )}
    </div>
  )
}
