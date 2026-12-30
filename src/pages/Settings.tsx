import { ask } from '../lib/confirm'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { TbMail, TbCalendar, TbTrash } from 'react-icons/tb'
import { CATEGORIES, type Category } from '../../shared/categories'
import type { SenderRule } from '../../shared/types'
import { Button, Card, Field, IconButton, Input, PageHeader, SectionTitle, Segmented, Select, StatusPill, Toggle } from '../components/ui'
import { api, clearCache, invalidate, useQuery } from '../lib/api'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'
import { useMe } from '../lib/me'
import { useSync } from '../lib/sync'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import { BackLink } from './BackLink'

interface GCal {
  id: string
  name: string
  color: string | null
  primary: boolean
}

export function Settings() {
  const { t, lang, setLang, cat } = useI18n()
  const { data: me } = useMe()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [theme, setThemeState] = useState<Theme>(getTheme())
  const { data: calendars } = useQuery<GCal[]>(me?.google.calendar ? '/google/calendars' : null, 300_000)
  const { data: rules } = useQuery<SenderRule[]>(me?.household ? '/rules' : null)
  const [ruleMatch, setRuleMatch] = useState('')
  const [ruleCat, setRuleCat] = useState<Category>('other')
  const { syncNow } = useSync(false)
  const justConnected = params.get('connected') === '1'

  // Right after connecting Google, pull the mailbox and calendar without waiting
  useEffect(() => {
    if (justConnected) void syncNow()
  }, [justConnected, syncNow])

  if (!me) return null
  const g = me.google

  const disconnect = async (what: 'gmail' | 'calendar') => {
    await api('/google/disconnect', { method: 'POST', body: { what } })
    invalidate('/me', '/events', '/dashboard')
  }
  const toggleCalendar = async (id: string, on: boolean) => {
    const ids = on ? [...new Set([...g.calendarIds, id])].slice(0, 4) : g.calendarIds.filter((x) => x !== id)
    await api('/prefs', { method: 'PATCH', body: { calendarIds: ids } })
    invalidate('/me')
  }
  const addRule = async () => {
    if (ruleMatch.trim().length < 2) return
    await api('/rules', { method: 'POST', body: { match: ruleMatch.trim(), category: ruleCat } })
    setRuleMatch('')
    invalidate('/rules')
  }

  const services = [
    { key: 'gmail' as const, icon: TbMail, label: t('set.gmail'), on: g.gmail },
    { key: 'calendar' as const, icon: TbCalendar, label: t('set.calendar'), on: g.calendar },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div>
        <BackLink />
        <PageHeader title={t('set.title')} />
      </div>

      {params.get('connected') === '1' && (
        <p className="rounded-[12px] bg-pine-tint px-4 py-3 text-sm text-pine" role="status">
          {t('set.connectedOk')}
        </p>
      )}
      {params.get('error') === 'account' && (
        <p className="rounded-[12px] bg-danger-tint px-4 py-3 text-sm text-danger" role="alert">
          {t('set.connectError')}
        </p>
      )}

      <Card>
        <SectionTitle>{t('set.google')}</SectionTitle>
        <p className="mb-3 text-sm leading-relaxed text-muted">{t('set.googleLead')}</p>
        {g.lastError === 'google_reconnect' && <p className="mb-3 text-sm text-danger">{t('set.reconnect')}</p>}
        <ul className="divide-y divide-line">
          {services.map(({ key, icon: Icon, label, on }) => (
            <li key={key} className="flex min-h-14 items-center gap-3 py-2">
              <Icon size={22} className="text-pine" aria-hidden="true" />
              <div className="flex-1">
                <p className="text-[15px]">{label}</p>
                <StatusPill tone={on ? 'success' : 'muted'}>{on ? t('set.connected') : t('set.notConnected')}</StatusPill>
              </div>
              {on ? (
                <Button variant="secondary" onClick={() => void disconnect(key)}>
                  {t('set.disconnect')}
                </Button>
              ) : (
                <a href={`/api/auth/connect?what=${key}`} className="inline-flex min-h-11 items-center rounded-[12px] bg-pine px-4 text-[15px] font-medium text-on-pine">
                  {t('set.connect')}
                </a>
              )}
            </li>
          ))}
        </ul>

        {g.calendar && calendars && calendars.length > 0 && (
          <div className="mt-4 border-t border-line pt-4">
            <h3 className="mb-2 text-sm font-medium text-muted">{t('set.calendars')}</h3>
            <ul className="flex flex-col gap-1">
              {calendars.map((c) => {
                const on = g.calendarIds.includes(c.id)
                return (
                  <li key={c.id} className="flex min-h-12 items-center gap-3">
                    <span className="size-3 shrink-0 rounded-full" style={{ background: c.color ?? 'var(--pine)' }} aria-hidden="true" />
                    <span className="flex-1 truncate text-[15px]">{c.name}</span>
                    <Toggle checked={on} onChange={(v) => void toggleCalendar(c.id, v)} label={c.name} />
                  </li>
                )
              })}
            </ul>
            <div className="mt-3 flex items-start gap-3">
              <div className="flex-1">
                <p className="text-[15px]">{t('set.details')}</p>
                <p className="text-xs text-muted">{t('set.detailsHint')}</p>
              </div>
              <Toggle
                checked={g.calendarDetails}
                onChange={async (v) => {
                  await api('/prefs', { method: 'PATCH', body: { calendarDetails: v } })
                  invalidate('/me')
                }}
                label={t('set.details')}
              />
            </div>
          </div>
        )}
      </Card>

      {me.household && (
        <Card>
          <SectionTitle>{t('set.sync')}</SectionTitle>
          <Field label={t('set.syncHour')} htmlFor="sync-hour" hint={t('set.syncHint')}>
            <Select
              id="sync-hour"
              value={me.household.syncHour}
              onChange={async (e) => {
                await api('/household', { method: 'PATCH', body: { syncHour: Number(e.target.value) } })
                invalidate('/me')
              }}
              dir="ltr"
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </Select>
          </Field>
        </Card>
      )}

      {me.household && (
        <Card>
          <SectionTitle>{t('set.rules')}</SectionTitle>
          <p className="mb-3 text-sm leading-relaxed text-muted">{t('set.rulesLead')}</p>
          {rules && rules.length > 0 && (
            <ul className="mb-3 divide-y divide-line">
              {rules.map((r) => (
                <li key={r.id} className="flex min-h-12 items-center gap-2">
                  <span className="flex-1 truncate text-[15px]" dir="ltr">
                    {r.match}
                  </span>
                  <span className="text-sm text-muted">{cat(r.category)}</span>
                  <IconButton
                    label={t('common.delete')}
                    onClick={async () => {
                      await api(`/rules/${r.id}`, { method: 'DELETE' })
                      invalidate('/rules')
                    }}
                  >
                    <TbTrash size={18} />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-2">
            <Input value={ruleMatch} onChange={(e) => setRuleMatch(e.target.value)} placeholder={t('set.rulePlaceholder')} dir="ltr" aria-label={t('set.rules')} />
            <div className="flex gap-2">
              <Select value={ruleCat} onChange={(e) => setRuleCat(e.target.value as Category)} aria-label={t('f.category')}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {cat(c)}
                  </option>
                ))}
              </Select>
              <Button onClick={() => void addRule()} disabled={ruleMatch.trim().length < 2} className="shrink-0">
                {t('common.add')}
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card className="flex flex-col gap-4">
        <Field label={t('set.lang')}>
          <Segmented label={t('set.lang')} value={lang} onChange={setLang} options={[{ value: 'he', label: 'עברית' }, { value: 'en', label: 'English' }]} />
        </Field>
        <Field label={t('set.theme')}>
          <Segmented
            label={t('set.theme')}
            value={theme}
            onChange={(v) => {
              setTheme(v)
              setThemeState(v)
            }}
            options={[
              { value: 'system', label: t('set.theme.system') },
              { value: 'light', label: t('set.theme.light') },
              { value: 'dark', label: t('set.theme.dark') },
            ]}
          />
        </Field>
      </Card>

      <Card className={cn('border-danger/30')}>
        <SectionTitle>{t('set.danger')}</SectionTitle>
        <p className="mb-3 text-sm leading-relaxed text-muted">{t('set.deleteLead')}</p>
        <Button
          variant="danger"
          onClick={async () => {
            if (!(await ask({ title: t('confirm.account.title'), body: t('confirm.account.body'), confirmLabel: t('confirm.account.cta') }))) return
            await api('/account', { method: 'DELETE' })
            clearCache()
            navigate('/login', { replace: true })
          }}
        >
          {t('set.delete')}
        </Button>
      </Card>
    </div>
  )
}
