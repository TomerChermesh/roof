import { useState } from 'react'
import { TbBell, TbCheck, TbPlus } from 'react-icons/tb'
import type { Reminder } from '../../shared/types'
import { ReminderForm } from '../components/forms'
import { Sheet } from '../components/Sheet'
import { SwipeRow } from '../components/Swipe'
import { Amount, Button, Card, Empty, ErrorState, IconButton, PageHeader, Spinner, StatusPill } from '../components/ui'
import { api, invalidate, useQuery } from '../lib/api'
import { localToday, shortDate } from '../lib/format'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'
import { BackLink } from './BackLink'

export function Reminders() {
  const { t, lang } = useI18n()
  const { data, error, loading, refresh } = useQuery<Reminder[]>('/reminders')
  const [editing, setEditing] = useState<Reminder | null>(null)
  const [adding, setAdding] = useState(false)
  const today = localToday()

  const done = async (r: Reminder) => {
    await api(`/reminders/${r.id}/done`, { method: 'POST' })
    invalidate('/reminders', '/dashboard')
  }

  const active = (data ?? []).filter((r) => r.active)
  const inactive = (data ?? []).filter((r) => !r.active)

  return (
    <div>
      <BackLink />
      <PageHeader
        title={t('rem.title')}
        action={
          <Button variant="ghost" onClick={() => setAdding(true)} className="px-2">
            <TbPlus size={18} aria-hidden="true" />
            {t('common.add')}
          </Button>
        }
      />
      {loading && <Spinner label={t('common.loading')} />}
      {error ? <ErrorState onRetry={refresh} /> : null}
      {data?.length === 0 && <Empty icon={TbBell}>{t('rem.empty')}</Empty>}
      {[active, inactive].map((list, i) =>
        list.length ? (
          <section key={i} className="mb-4">
            {i === 1 && <h2 className="mb-2 text-sm font-medium text-muted">{t('rem.inactive')}</h2>}
            <Card as="div" className="p-0">
              <ul className="divide-y divide-line">
                {list.map((r) => {
                  const overdue = r.active && r.nextDue < today
                  return (
                    <li key={r.id}>
                      <SwipeRow onSwipe={() => r.active && void done(r)} label={t('rem.done')}>
                      <div className={cn('flex min-h-16 items-center gap-3 px-4 py-2', !r.active && 'opacity-60')}>
                      <button type="button" onClick={() => setEditing(r)} className="min-w-0 flex-1 text-start">
                        <p className="truncate text-[15px] font-medium">{r.title}</p>
                        <p className="flex items-center gap-2 text-xs text-muted">
                          <span className={cn(overdue && 'text-danger')}>{t('rem.next', { date: shortDate(r.nextDue, lang, t) })}</span>
                          <span>· {t(`tasks.rec.${r.recurrence}`)}</span>
                        </p>
                      </button>
                      {r.amount ? <Amount value={r.amount} className="text-[15px] font-semibold" /> : null}
                      {overdue && <StatusPill tone="danger">{t('due.overdue')}</StatusPill>}
                      {r.active && (
                        <IconButton label={t('rem.done')} onClick={() => void done(r)} className="text-success">
                          <TbCheck size={22} />
                        </IconButton>
                      )}
                      </div>
                      </SwipeRow>
                    </li>
                  )
                })}
              </ul>
            </Card>
          </section>
        ) : null,
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title={t('rem.new')}>
        {adding && <ReminderForm onDone={() => setAdding(false)} />}
      </Sheet>
      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} title={t('rem.edit')}>
        {editing && <ReminderForm key={editing.id} initial={editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  )
}
