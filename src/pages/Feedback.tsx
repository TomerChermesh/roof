import { useState } from 'react'
import { TbMoodHappy, TbMoodSad, TbMoodSmile, TbMoodEmpty, TbMoodCrazyHappy } from 'react-icons/tb'
import { Footer } from '../components/Footer'
import { Button, Card, Field, PageHeader, Textarea } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'
import { BackLink } from './BackLink'

const FACES = [TbMoodSad, TbMoodEmpty, TbMoodSmile, TbMoodHappy, TbMoodCrazyHappy]

export function Feedback() {
  const { t, lang } = useI18n()
  const [rating, setRating] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error' | 'limit'>('idle')
  const [tried, setTried] = useState(false)
  const empty = !rating && !message.trim()

  const send = async () => {
    setTried(true)
    if (empty) return
    setState('sending')
    try {
      await api('/feedback', { method: 'POST', body: { rating, message, page: document.referrer ? new URL(document.referrer).pathname : null, lang } })
      setState('sent')
    } catch (e) {
      setState(e instanceof ApiError && e.status === 429 ? 'limit' : 'error')
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 pt-4 pb-10">
      <BackLink to="/more" />
      <PageHeader title={t('fb.title')} />
      {state === 'sent' ? (
        <Card className="bg-pine-tint text-[15px] text-pine" as="div">
          <p role="status">{t('fb.thanks')}</p>
        </Card>
      ) : (
        <Card className="flex flex-col gap-4">
          <p className="text-[15px] leading-relaxed text-muted">{t('fb.lead')}</p>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-muted">{t('fb.rating')}</legend>
            <div className="flex justify-between gap-1">
              {FACES.map((Face, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={String(i + 1)}
                  aria-pressed={rating === i + 1}
                  onClick={() => setRating(rating === i + 1 ? null : i + 1)}
                  className={cn('inline-flex size-12 items-center justify-center rounded-full transition-colors', rating === i + 1 ? 'bg-apricot text-on-apricot' : 'bg-sunken text-muted')}
                >
                  <Face size={28} strokeWidth={1.5} />
                </button>
              ))}
            </div>
          </fieldset>
          <Field label={t('fb.message')} htmlFor="fb-msg" error={tried && empty ? t('f.required') : undefined}>
            <Textarea id="fb-msg" rows={5} value={message} maxLength={2000} onChange={(e) => setMessage(e.target.value)} />
          </Field>
          {state === 'error' && <p className="text-sm text-danger" role="alert">{t('common.error')}</p>}
          {state === 'limit' && <p className="text-sm text-danger" role="alert">{t('fb.limit')}</p>}
          <Button onClick={() => void send()} disabled={state === 'sending'}>
            {t('fb.send')}
          </Button>
          <p className="text-xs text-muted">{t('fb.anon')}</p>
        </Card>
      )}
      <Footer />
    </div>
  )
}
