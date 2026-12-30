import { ask } from '../lib/confirm'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { TbCopy, TbShare, TbUserPlus } from 'react-icons/tb'
import { Avatar, Button, Card, Field, Input, PageHeader, SectionTitle, StatusPill } from '../components/ui'
import { api, clearCache, invalidate } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { useMe } from '../lib/me'
import { BackLink } from './BackLink'

export function Household() {
  const { t } = useI18n()
  const { data: me } = useMe()
  const navigate = useNavigate()
  const [name, setName] = useState<string | null>(null)
  const [invite, setInvite] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!me?.household) return null
  const isOwner = me.members.find((m) => m.id === me.user.id)?.role === 'owner'

  const saveName = async () => {
    if (!name?.trim()) return
    await api('/household', { method: 'PATCH', body: { name: name.trim() } })
    setName(null)
    invalidate('/me')
  }

  const createInvite = async () => {
    setBusy(true)
    try {
      const r = await api<{ url: string }>('/household/invite', { method: 'POST' })
      setInvite(r.url)
    } finally {
      setBusy(false)
    }
  }

  const share = async () => {
    if (!invite) return
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Roof', text: t('hh.inviteText'), url: invite })
      } catch {
        /* dismissed */
      }
    } else await copy()
  }
  const copy = async () => {
    if (!invite) return
    await navigator.clipboard.writeText(invite)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <BackLink />
        <PageHeader title={t('hh.title')} />
      </div>
      <Card>
        <Field label={t('hh.name')} htmlFor="hh-name">
          <div className="flex gap-2">
            <Input id="hh-name" value={name ?? me.household.name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            {name !== null && name !== me.household.name && (
              <Button onClick={() => void saveName()} className="shrink-0">
                {t('common.save')}
              </Button>
            )}
          </div>
        </Field>
      </Card>

      <Card className="px-0">
        <div className="px-4">
          <SectionTitle>{t('hh.members')}</SectionTitle>
        </div>
        <ul className="divide-y divide-line">
          {me.members.map((m) => (
            <li key={m.id} className="flex min-h-16 items-center gap-3 px-4 py-2">
              <Avatar member={m} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">
                  {m.name} {m.id === me.user.id && <span className="text-muted">({t('hh.you')})</span>}
                </p>
                <p className="truncate text-xs text-muted">{m.email}</p>
              </div>
              {m.role === 'owner' && <StatusPill tone="pine">{t('hh.owner')}</StatusPill>}
              {isOwner && m.id !== me.user.id && (
                <Button
                  variant="ghost"
                  className="px-2 text-danger"
                  onClick={async () => {
                    if (!(await ask({ title: t('confirm.remove.title', { name: m.name }), body: t('confirm.remove.body'), confirmLabel: t('confirm.remove.cta') }))) return
                    await api(`/household/members/${m.id}`, { method: 'DELETE' })
                    invalidate('/me', '/events')
                  }}
                >
                  {t('hh.remove')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <SectionTitle>{t('hh.invite')}</SectionTitle>
        <p className="mb-3 text-sm leading-relaxed text-muted">{t('hh.inviteLead')}</p>
        {invite ? (
          <div className="flex flex-col gap-2">
            <Input readOnly value={invite} dir="ltr" onFocus={(e) => e.currentTarget.select()} aria-label={t('hh.invite')} />
            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => void share()}>
                <TbShare size={18} aria-hidden="true" />
                {t('hh.share')}
              </Button>
              <Button variant="secondary" onClick={() => void copy()} aria-live="polite">
                <TbCopy size={18} aria-hidden="true" />
                {copied ? t('common.copied') : t('hh.copy')}
              </Button>
            </div>
          </div>
        ) : (
          <Button onClick={() => void createInvite()} disabled={busy}>
            <TbUserPlus size={18} aria-hidden="true" />
            {t('hh.inviteCreate')}
          </Button>
        )}
      </Card>

      <Button
        variant="danger"
        onClick={async () => {
          if (!(await ask({ title: t('confirm.leave.title'), body: t('confirm.leave.body'), confirmLabel: t('confirm.leave.cta') }))) return
          await api('/household/leave', { method: 'POST' })
          clearCache()
          navigate('/welcome', { replace: true })
        }}
      >
        {t('hh.leave')}
      </Button>
    </div>
  )
}
