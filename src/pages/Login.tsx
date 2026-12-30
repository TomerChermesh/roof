import { useParams, useSearchParams } from 'react-router'
import { TbLock } from 'react-icons/tb'
import type { Category } from '../../shared/categories'
import { Footer } from '../components/Footer'
import { Wordmark } from '../components/Logo'
import { Amount, CategoryIcon } from '../components/ui'
import { useI18n } from '../lib/i18n'
import type { StringKey } from '../lib/strings'

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

// A sample of what Roof shows, labelled as such
const SAMPLE: { category: Category; provider: StringKey; when: StringKey; amount: number }[] = [
  { category: 'electricity', provider: 'login.sample.iec', when: 'login.sample.due', amount: 43199 },
  { category: 'arnona', provider: 'login.sample.arnona', when: 'login.sample.due2', amount: 130110 },
  { category: 'internet', provider: 'login.sample.net', when: 'login.sample.auto', amount: 9990 },
]

export function Login({ invite }: { invite?: boolean }) {
  const { t, lang, setLang } = useI18n()
  const { token } = useParams()
  const [params] = useSearchParams()
  const error = params.get('error')
  const href = `/api/auth/login${invite && token ? `?invite=${encodeURIComponent(token)}` : ''}`

  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-md flex-col px-5">
      <header className="flex h-20 items-end justify-between pb-2">
        <Wordmark size={28} />
        <button type="button" onClick={() => setLang(lang === 'he' ? 'en' : 'he')} className="min-h-10 rounded-full px-3 text-sm font-medium text-muted">
          {lang === 'he' ? 'English' : 'עברית'}
        </button>
      </header>

      <main className="flex flex-1 flex-col gap-6 pt-6 pb-4">
        <div>
          <h1 className="font-display text-[34px] leading-[40px] font-semibold">{invite ? t('join.title') : t('login.title')}</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-muted">{invite ? t('join.lead') : t('login.lead')}</p>
        </div>

        {error && (
          <p className="rounded-[14px] bg-danger-tint px-4 py-3 text-sm text-danger" role="alert">
            {t(['denied', 'state', 'email'].includes(error) ? (`login.error.${error}` as StringKey) : 'common.error')}
          </p>
        )}

        <div className="flex flex-col gap-3">
          <a href={href} className="inline-flex min-h-[52px] items-center justify-center gap-3 rounded-[16px] bg-pine px-4 text-[16px] font-semibold text-on-pine active:opacity-85">
            <span className="inline-flex size-8 items-center justify-center rounded-full bg-white">
              <GoogleG />
            </span>
            {t('login.google')}
          </a>
          {import.meta.env.DEV && (
            <a href="/api/auth/dev" className="text-center text-sm text-muted underline">
              {t('login.dev')}
            </a>
          )}
          <p className="flex items-start gap-2 text-sm text-muted">
            <TbLock size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {t('login.private')}
          </p>
        </div>

        {!invite && (
          <figure className="card mt-2 overflow-hidden">
            <figcaption className="flex items-center justify-between px-4 pt-3 pb-1 text-xs text-muted">
              <span>{t('login.sample.title')}</span>
              <span>{t('login.sample.label')}</span>
            </figcaption>
            <ul className="divide-y divide-line">
              {SAMPLE.map((s) => (
                <li key={s.provider} className="flex items-center gap-3 px-4 py-3">
                  <CategoryIcon category={s.category} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{t(s.provider)}</p>
                    <p className="text-xs text-muted">{t(s.when)}</p>
                  </div>
                  <Amount value={s.amount} className="text-[16px] font-semibold" />
                </li>
              ))}
            </ul>
          </figure>
        )}
        {!invite && (
          <section className="mt-2 text-sm leading-relaxed text-muted" aria-labelledby="google-data">
            <h2 id="google-data" className="mb-1 text-[15px] font-semibold text-ink">
              {t('login.data.title')}
            </h2>
            <p>
              {t('login.data.body')}{' '}
              <a href="/privacy" className="font-medium text-pine underline">
                {t('more.privacy')}
              </a>
            </p>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
