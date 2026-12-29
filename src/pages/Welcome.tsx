import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { RoofGlyph } from '../components/Logo'
import { Button, Card, Field, Input } from '../components/ui'
import { api, invalidate } from '../lib/api'
import { useI18n } from '../lib/i18n'
import type { StringKey } from '../lib/strings'

export function Welcome() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState(false)
  const error = params.get('error')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!name.trim()) return
    setBusy(true)
    try {
      await api('/households', { method: 'POST', body: { name: name.trim() } })
      invalidate('/me')
      navigate('/', { replace: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-8">
      <RoofGlyph size={56} />
      <div>
        <h1 className="font-display text-[30px] leading-tight font-semibold">{t('welcome.title')}</h1>
        <p className="mt-2 text-[16px] leading-relaxed text-muted">{t('welcome.lead')}</p>
      </div>
      {error && (
        <p className="rounded-[12px] bg-danger-tint px-4 py-3 text-sm text-danger" role="alert">
          {t(['invite_invalid', 'invite_used', 'already_member', 'household_full'].includes(error) ? (`welcome.error.${error}` as StringKey) : 'common.error')}
        </p>
      )}
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label={t('welcome.name')} htmlFor="hh" error={tried && !name.trim() ? t('f.required') : undefined}>
            <Input id="hh" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('welcome.placeholder')} maxLength={60} autoFocus />
          </Field>
          <Button type="submit" disabled={busy}>
            {t('welcome.create')}
          </Button>
        </form>
      </Card>
      <p className="text-sm text-muted">{t('welcome.invited')}</p>
    </div>
  )
}
