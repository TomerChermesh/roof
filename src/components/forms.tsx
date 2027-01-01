import { ask } from '../lib/confirm'
import { useState, type FormEvent, type ReactNode } from 'react'
import { CATEGORIES, DEFAULT_FREQUENCY, type Category, type Frequency } from '../../shared/categories'
import type { Bill, BillStatus, CalendarEvent, FixedExpense, Income, Recurrence, Reminder, Task, TaskKind } from '../../shared/types'
import { api, invalidate } from '../lib/api'
import { agorotToInput, localDateOf, localToday, shekelsToAgorot } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { useMe } from '../lib/me'
import { cn } from '../lib/cn'
import { TASK_KIND_ART, TASK_KINDS } from '../lib/taskKinds'
import { Button, Field, Input, Segmented, Select, Textarea, Toggle } from './ui'

interface FormProps<T> {
  initial?: T
  onDone: () => void
}

function FormShell({ onSubmit, children, pending, onDelete, error }: { onSubmit: () => Promise<void>; children: ReactNode; pending: boolean; onDelete?: () => Promise<void>; error?: string }) {
  const { t } = useI18n()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void onSubmit()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 pb-4" noValidate>
      {children}
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2 pt-1">
        <Button type="submit" disabled={pending} className="flex-1">
          {t('common.save')}
        </Button>
        {onDelete && (
          <Button
            variant="danger"
            disabled={pending}
            onClick={() => {
              void ask({ title: t('confirm.delete.title'), body: t('confirm.delete.body'), confirmLabel: t('common.delete') }).then((ok) => {
                if (ok) void onDelete()
              })
            }}
          >
            {t('common.delete')}
          </Button>
        )}
      </div>
    </form>
  )
}

function useSubmit(keys: string[], onDone: () => void) {
  const { t } = useI18n()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const run = async (fn: () => Promise<unknown>) => {
    setPending(true)
    setError(undefined)
    try {
      await fn()
      invalidate(...keys, '/dashboard')
      onDone()
    } catch {
      setError(t('common.error'))
    } finally {
      setPending(false)
    }
  }
  return { pending, error, run }
}

function CategorySelect({ value, onChange, id }: { value: Category; onChange: (c: Category) => void; id: string }) {
  const { cat } = useI18n()
  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value as Category)}>
      {CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {cat(c)}
        </option>
      ))}
    </Select>
  )
}

function MemberSelect({ value, onChange, id, emptyLabel }: { value: string; onChange: (v: string) => void; id: string; emptyLabel: string }) {
  const { data: me } = useMe()
  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{emptyLabel}</option>
      {me?.members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </Select>
  )
}

// ---------- Bill ----------

export function BillForm({ initial, onDone }: FormProps<Bill>) {
  const { t } = useI18n()
  const [category, setCategory] = useState<Category>(initial?.category ?? 'electricity')
  const [provider, setProvider] = useState(initial?.provider ?? '')
  const [amount, setAmount] = useState(agorotToInput(initial?.amount))
  const [issueDate, setIssueDate] = useState(initial?.issueDate ?? localToday())
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '')
  const [status, setStatus] = useState<BillStatus>(initial?.status ?? 'open')
  const [note, setNote] = useState(initial?.note ?? '')
  const [tried, setTried] = useState(false)
  const { pending, error, run } = useSubmit(['/bills', '/fixed', '/stats'], onDone)
  const agorot = shekelsToAgorot(amount)
  const valid = provider.trim() && agorot !== null && amount !== ''

  return (
    <FormShell
      pending={pending}
      error={error}
      onSubmit={async () => {
        setTried(true)
        if (!valid) return
        const body = { category, provider, amount: agorot, issueDate, dueDate: dueDate || null, status, note: note || null, amountStatus: 'ok' }
        await run(() => (initial ? api(`/bills/${initial.id}`, { method: 'PATCH', body }) : api('/bills', { method: 'POST', body })))
      }}
      onDelete={initial ? () => run(() => api(`/bills/${initial.id}`, { method: 'DELETE' })) : undefined}
    >
      <Field label={t('f.category')} htmlFor="b-cat">
        <CategorySelect id="b-cat" value={category} onChange={setCategory} />
      </Field>
      <Field label={t('f.provider')} htmlFor="b-prov" error={tried && !provider.trim() ? t('f.required') : undefined}>
        <Input id="b-prov" value={provider} onChange={(e) => setProvider(e.target.value)} autoComplete="off" />
      </Field>
      <Field label={t('f.amount')} htmlFor="b-amt" error={tried && !valid && provider.trim() ? t('f.required') : undefined}>
        <Input id="b-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} dir="ltr" className="tabular text-start" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('f.issueDate')} htmlFor="b-issue">
          <Input id="b-issue" type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
        </Field>
        <Field label={t('f.dueDate')} htmlFor="b-due">
          <Input id="b-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </Field>
      </div>
      <Field label={t('f.status')}>
        <Segmented
          label={t('f.status')}
          value={status}
          onChange={setStatus}
          options={[
            { value: 'open', label: t('bills.status.open') },
            { value: 'paid', label: t('bills.status.paid') },
            { value: 'autopay', label: t('bills.status.autopay') },
          ]}
        />
      </Field>
      <Field label={`${t('f.note')} · ${t('common.optional')}`} htmlFor="b-note">
        <Textarea id="b-note" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </FormShell>
  )
}

// ---------- Fixed expense ----------

export function FixedForm({ initial, onDone }: FormProps<FixedExpense>) {
  const { t } = useI18n()
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState<Category>(initial?.category ?? 'rent')
  const [amount, setAmount] = useState(agorotToInput(initial?.amount))
  const [frequency, setFrequency] = useState<Frequency>(initial?.frequency ?? 'monthly')
  const [day, setDay] = useState(initial?.dayOfMonth ? String(initial.dayOfMonth) : '')
  const [startMonth, setStartMonth] = useState(initial?.startMonth ?? localToday().slice(0, 7))
  const [endMonth, setEndMonth] = useState(initial?.endMonth ?? '')
  const [active, setActive] = useState(initial?.active ?? true)
  const [tried, setTried] = useState(false)
  const { pending, error, run } = useSubmit(['/fixed', '/stats'], onDone)
  const agorot = shekelsToAgorot(amount)
  const valid = name.trim() && agorot !== null && amount !== ''

  return (
    <FormShell
      pending={pending}
      error={error}
      onSubmit={async () => {
        setTried(true)
        if (!valid) return
        const d = Number(day)
        const body = { name, category, amount: agorot, frequency, dayOfMonth: d >= 1 && d <= 31 ? d : null, startMonth, endMonth: endMonth || null, active }
        await run(() => (initial ? api(`/fixed/${initial.id}`, { method: 'PATCH', body }) : api('/fixed', { method: 'POST', body })))
      }}
      onDelete={initial ? () => run(() => api(`/fixed/${initial.id}`, { method: 'DELETE' })) : undefined}
    >
      <Field label={t('f.name')} htmlFor="fx-name" error={tried && !name.trim() ? t('f.required') : undefined}>
        <Input id="fx-name" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t('f.category')} htmlFor="fx-cat">
        <CategorySelect
          id="fx-cat"
          value={category}
          onChange={(c) => {
            setCategory(c)
            if (!initial) setFrequency(DEFAULT_FREQUENCY[c])
          }}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('f.amount')} htmlFor="fx-amt" error={tried && agorot === null ? t('f.required') : undefined}>
          <Input id="fx-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} dir="ltr" className="tabular text-start" />
        </Field>
        <Field label={`${t('f.day')} · ${t('common.optional')}`} htmlFor="fx-day">
          <Input id="fx-day" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value.replace(/\D/g, '').slice(0, 2))} dir="ltr" className="text-start" />
        </Field>
      </div>
      <Field label={t('f.frequency')} htmlFor="fx-freq">
        <Select id="fx-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
          <option value="monthly">{t('fixed.freq.monthly')}</option>
          <option value="bimonthly">{t('fixed.freq.bimonthly')}</option>
          <option value="yearly">{t('fixed.freq.yearly')}</option>
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('f.startMonth')} htmlFor="fx-start">
          <Input id="fx-start" type="month" value={startMonth} onChange={(e) => setStartMonth(e.target.value)} />
        </Field>
        <Field label={t('f.endMonth')} htmlFor="fx-end" hint={endMonth ? undefined : t('f.endless')}>
          <Input id="fx-end" type="month" value={endMonth} min={startMonth} onChange={(e) => setEndMonth(e.target.value)} />
        </Field>
      </div>
      {initial && (
        <div className="flex items-center justify-between">
          <span className="text-[15px]">{t('f.active')}</span>
          <Toggle checked={active} onChange={setActive} label={t('f.active')} />
        </div>
      )}
    </FormShell>
  )
}

// ---------- Income ----------

export function IncomeForm({ initial, onDone }: FormProps<Income>) {
  const { t } = useI18n()
  const [name, setName] = useState(initial?.name ?? '')
  const [memberId, setMemberId] = useState(initial?.memberId ?? '')
  const [amount, setAmount] = useState(agorotToInput(initial?.amount))
  const [frequency, setFrequency] = useState<'monthly' | 'once'>(initial?.frequency ?? 'monthly')
  const [day, setDay] = useState(initial?.dayOfMonth ? String(initial.dayOfMonth) : '')
  const [startMonth, setStartMonth] = useState(initial?.startMonth ?? localToday().slice(0, 7))
  const [limited, setLimited] = useState(Boolean(initial?.endMonth))
  const [endMonth, setEndMonth] = useState(initial?.endMonth ?? '')
  const [tried, setTried] = useState(false)
  const { pending, error, run } = useSubmit(['/incomes'], onDone)
  const agorot = shekelsToAgorot(amount)
  const valid = name.trim() && agorot !== null && amount !== '' && (!limited || frequency === 'once' || endMonth >= startMonth)

  return (
    <FormShell
      pending={pending}
      error={error}
      onSubmit={async () => {
        setTried(true)
        if (!valid) return
        const d = Number(day)
        const body = {
          name, memberId: memberId || null, amount: agorot, frequency, dayOfMonth: d >= 1 && d <= 31 ? d : null, startMonth,
          endMonth: frequency === 'monthly' && limited && endMonth ? endMonth : null,
        }
        await run(() => (initial ? api(`/incomes/${initial.id}`, { method: 'PATCH', body }) : api('/incomes', { method: 'POST', body })))
      }}
      onDelete={initial ? () => run(() => api(`/incomes/${initial.id}`, { method: 'DELETE' })) : undefined}
    >
      <Field label={t('f.name')} htmlFor="in-name" error={tried && !name.trim() ? t('f.required') : undefined}>
        <Input id="in-name" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t('f.incomeType')}>
        <Segmented label={t('f.incomeType')} value={frequency} onChange={setFrequency} options={[{ value: 'monthly', label: t('f.monthlyIncome') }, { value: 'once', label: t('f.onceIncome') }]} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('f.amount')} htmlFor="in-amt" error={tried && agorot === null ? t('f.required') : undefined}>
          <Input id="in-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} dir="ltr" className="tabular text-start" />
        </Field>
        <Field label={`${t('f.day')} · ${t('common.optional')}`} htmlFor="in-day">
          <Input id="in-day" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value.replace(/\D/g, '').slice(0, 2))} dir="ltr" className="text-start" />
        </Field>
      </div>
      <Field label={`${t('f.member')} · ${t('common.optional')}`} htmlFor="in-mem">
        <MemberSelect id="in-mem" value={memberId} onChange={setMemberId} emptyLabel={t('common.everyone')} />
      </Field>
      <Field label={frequency === 'once' ? t('f.date') : t('f.startMonth')} htmlFor="in-start">
        <Input id="in-start" type="month" value={startMonth} onChange={(e) => setStartMonth(e.target.value)} />
      </Field>
      {frequency === 'monthly' && (
        <>
          <div className="flex items-center justify-between">
            <span className="text-[15px]">{t('f.endless')}</span>
            <Toggle checked={!limited} onChange={(v) => setLimited(!v)} label={t('f.endless')} />
          </div>
          {limited && (
            <Field label={t('f.endMonth')} htmlFor="in-end" error={tried && !(endMonth >= startMonth) ? t('f.required') : undefined}>
              <Input id="in-end" type="month" value={endMonth} min={startMonth} onChange={(e) => setEndMonth(e.target.value)} />
            </Field>
          )}
        </>
      )}
    </FormShell>
  )
}

// ---------- Task ----------

export function TaskForm({ initial, onDone }: FormProps<Task>) {
  const { t } = useI18n()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [assigneeId, setAssigneeId] = useState(initial?.assigneeId ?? '')
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '')
  const [recurrence, setRecurrence] = useState<Recurrence>(initial?.recurrence ?? 'none')
  const [kind, setKind] = useState<TaskKind>(initial?.kind ?? 'regular')
  const [remindDays, setRemindDays] = useState<number>(initial?.remindDays ?? 30)
  const [tried, setTried] = useState(false)
  const { pending, error, run } = useSubmit(['/tasks'], onDone)

  return (
    <FormShell
      pending={pending}
      error={error}
      onSubmit={async () => {
        setTried(true)
        if (!title.trim()) return
        const body = { title, notes: notes || null, assigneeId: assigneeId || null, dueDate: dueDate || null, recurrence, kind, remindDays: kind === 'renewal' ? remindDays : null }
        await run(() => (initial ? api(`/tasks/${initial.id}`, { method: 'PATCH', body }) : api('/tasks', { method: 'POST', body })))
      }}
      onDelete={initial ? () => run(() => api(`/tasks/${initial.id}`, { method: 'DELETE' })) : undefined}
    >
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('tasks.kind')}>
        {TASK_KINDS.map((k) => {
          const Art = TASK_KIND_ART[k]
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => {
                setKind(k)
                if (k === 'maintenance' && recurrence === 'none') setRecurrence('semiannual')
              }}
              className={cn('flex flex-col items-center gap-1 rounded-[18px] py-2.5 text-sm', kind === k ? 'bg-pine-tint font-semibold text-pine' : 'bg-sunken')}
            >
              <Art size={28} />
              {t(`tasks.kind.${k}`)}
            </button>
          )
        })}
      </div>
      <Field label={t('f.title')} htmlFor="t-title" hint={kind === 'maintenance' ? t('tasks.maintHint') : kind === 'renewal' ? t('tasks.renewHint') : undefined} error={tried && !title.trim() ? t('f.required') : undefined}>
        <Input id="t-title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('f.assignee')} htmlFor="t-who">
          <MemberSelect id="t-who" value={assigneeId} onChange={setAssigneeId} emptyLabel={t('common.unassigned')} />
        </Field>
        <Field label={t('f.date')} htmlFor="t-date">
          <Input id="t-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </Field>
      </div>
      <Field label={t('f.repeat')} htmlFor="t-rep" hint={recurrence !== 'none' && !dueDate ? t('f.date') + ' · ' + t('f.required') : undefined}>
        <Select id="t-rep" value={recurrence} onChange={(e) => setRecurrence(e.target.value as Recurrence)}>
          {(['none', 'daily', 'weekly', 'monthly', 'quarterly', 'semiannual', 'yearly'] as const).map((r) => (
            <option key={r} value={r}>
              {t(`tasks.rec.${r}`)}
            </option>
          ))}
        </Select>
      </Field>
      {kind === 'renewal' && (
        <Field label={t('tasks.remind')} htmlFor="t-remind">
          <Select id="t-remind" value={remindDays} onChange={(e) => setRemindDays(Number(e.target.value))}>
            {[7, 14, 30, 60, 90].map((n) => (
              <option key={n} value={n}>
                {t('tasks.remindDays', { n })}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label={`${t('f.notes')} · ${t('common.optional')}`} htmlFor="t-notes">
        <Textarea id="t-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
    </FormShell>
  )
}

// ---------- Event ----------

function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function EventForm({ initial, onDone, date }: FormProps<CalendarEvent> & { date?: string }) {
  const { t } = useI18n()
  const day = date ?? localToday()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [allDay, setAllDay] = useState(initial?.allDay ?? false)
  const [start, setStart] = useState(initial ? (initial.allDay ? initial.startsAt.slice(0, 10) : toLocalInput(initial.startsAt)) : `${day}T18:00`)
  const [end, setEnd] = useState(initial ? (initial.allDay ? localDateOf(initial.endsAt) : toLocalInput(initial.endsAt)) : `${day}T19:00`)
  const [location, setLocation] = useState(initial?.location ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [tried, setTried] = useState(false)
  const { pending, error, run } = useSubmit(['/events'], onDone)

  return (
    <FormShell
      pending={pending}
      error={error}
      onSubmit={async () => {
        setTried(true)
        if (!title.trim() || !start) return
        const s = allDay ? start.slice(0, 10) : new Date(start).toISOString()
        let e = allDay ? (end || start).slice(0, 10) : new Date(end || start).toISOString()
        if (e < s) e = s
        const body = { title, allDay, startsAt: s, endsAt: e, location: location || null, notes: notes || null }
        await run(() => (initial ? api(`/events/${initial.id}`, { method: 'PATCH', body }) : api('/events', { method: 'POST', body })))
      }}
      onDelete={initial ? () => run(() => api(`/events/${initial.id}`, { method: 'DELETE' })) : undefined}
    >
      <Field label={t('f.title')} htmlFor="e-title" error={tried && !title.trim() ? t('f.required') : undefined}>
        <Input id="e-title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="flex items-center justify-between">
        <span className="text-[15px]">{t('f.allDay')}</span>
        <Toggle
          checked={allDay}
          onChange={(v) => {
            setAllDay(v)
            setStart(v ? start.slice(0, 10) : `${start.slice(0, 10)}T18:00`)
            setEnd(v ? end.slice(0, 10) : `${end.slice(0, 10)}T19:00`)
          }}
          label={t('f.allDay')}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <Field label={t('f.start')} htmlFor="e-start">
          <Input id="e-start" type={allDay ? 'date' : 'datetime-local'} value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label={t('f.end')} htmlFor="e-end">
          <Input id="e-end" type={allDay ? 'date' : 'datetime-local'} value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </div>
      <Field label={`${t('f.location')} · ${t('common.optional')}`} htmlFor="e-loc">
        <Input id="e-loc" value={location} onChange={(e) => setLocation(e.target.value)} />
      </Field>
      <Field label={`${t('f.notes')} · ${t('common.optional')}`} htmlFor="e-notes">
        <Textarea id="e-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
    </FormShell>
  )
}

// ---------- Reminder ----------

export function ReminderForm({ initial, onDone }: FormProps<Reminder>) {
  const { t } = useI18n()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [kind, setKind] = useState<Reminder['kind']>(initial?.kind ?? 'payment')
  const [amount, setAmount] = useState(agorotToInput(initial?.amount))
  const [nextDue, setNextDue] = useState(initial?.nextDue ?? localToday())
  const [recurrence, setRecurrence] = useState<Recurrence>(initial?.recurrence ?? 'monthly')
  const [active, setActive] = useState(initial?.active ?? true)
  const [tried, setTried] = useState(false)
  const { pending, error, run } = useSubmit(['/reminders', '/tasks'], onDone)
  // A reminder that isn't a payment is a task: it's saved in the tasks, where it can be assigned and ticked off
  const asTask = kind === 'other'

  return (
    <FormShell
      pending={pending}
      error={error}
      onSubmit={async () => {
        setTried(true)
        if (!title.trim() || !nextDue) return
        if (asTask) {
          await run(async () => {
            await api('/tasks', { method: 'POST', body: { title, dueDate: nextDue, recurrence, kind: 'regular' } })
            if (initial) await api(`/reminders/${initial.id}`, { method: 'DELETE' })
          })
          return
        }
        const body = { title, kind, amount: amount ? shekelsToAgorot(amount) : null, nextDue, recurrence, active }
        await run(() => (initial ? api(`/reminders/${initial.id}`, { method: 'PATCH', body }) : api('/reminders', { method: 'POST', body })))
      }}
      onDelete={initial ? () => run(() => api(`/reminders/${initial.id}`, { method: 'DELETE' })) : undefined}
    >
      <Field label={t('f.title')} htmlFor="r-title" error={tried && !title.trim() ? t('f.required') : undefined}>
        <Input id="r-title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label={t('f.kind')}>
        <Segmented
          label={t('f.kind')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'rent', label: t('rem.kind.rent') },
            { value: 'payment', label: t('rem.kind.payment') },
            { value: 'other', label: t('rem.kind.other') },
          ]}
        />
      </Field>
      {asTask && <p className="-mt-2 rounded-[14px] bg-pine-tint px-3 py-2 text-sm text-pine">{t('rem.asTask')}</p>}
      <div className={cn('grid gap-3', !asTask && 'grid-cols-2')}>
        <Field label={t('f.date')} htmlFor="r-date">
          <Input id="r-date" type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} />
        </Field>
        {!asTask && (
          <Field label={`${t('f.amount')} · ${t('common.optional')}`} htmlFor="r-amt">
            <Input id="r-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} dir="ltr" className="tabular text-start" />
          </Field>
        )}
      </div>
      <Field label={t('f.repeat')} htmlFor="r-rep">
        <Select id="r-rep" value={recurrence} onChange={(e) => setRecurrence(e.target.value as Recurrence)}>
          {(['none', 'weekly', 'monthly', 'yearly'] as const).map((r) => (
            <option key={r} value={r}>
              {t(`tasks.rec.${r}`)}
            </option>
          ))}
        </Select>
      </Field>
      {initial && !asTask && (
        <div className="flex items-center justify-between">
          <span className="text-[15px]">{t('f.active')}</span>
          <Toggle checked={active} onChange={setActive} label={t('f.active')} />
        </div>
      )}
    </FormShell>
  )
}
