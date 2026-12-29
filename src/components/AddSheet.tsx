import { useState } from 'react'
import type { IconType } from 'react-icons'
import { TbBell, TbCalendarPlus, TbCash, TbChecklist, TbReceipt, TbRepeat } from 'react-icons/tb'
import { useI18n } from '../lib/i18n'
import type { StringKey } from '../lib/strings'
import { BillForm, EventForm, FixedForm, IncomeForm, ReminderForm, TaskForm } from './forms'
import { Sheet } from './Sheet'

type Kind = 'bill' | 'fixed' | 'income' | 'task' | 'event' | 'reminder'

const KINDS: { kind: Kind; icon: IconType; label: StringKey; title: StringKey }[] = [
  { kind: 'task', icon: TbChecklist, label: 'add.task', title: 'tasks.new' },
  { kind: 'bill', icon: TbReceipt, label: 'add.bill', title: 'bills.new' },
  { kind: 'event', icon: TbCalendarPlus, label: 'add.event', title: 'cal.new' },
  { kind: 'reminder', icon: TbBell, label: 'add.reminder', title: 'rem.new' },
  { kind: 'fixed', icon: TbRepeat, label: 'add.fixed', title: 'fixed.new' },
  { kind: 'income', icon: TbCash, label: 'add.income', title: 'income.new' },
]

export function AddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const [kind, setKind] = useState<Kind | null>(null)
  const close = () => {
    setKind(null)
    onClose()
  }
  const current = KINDS.find((k) => k.kind === kind)

  return (
    <Sheet open={open} onClose={close} title={current ? t(current.title) : t('add.title')}>
      {!kind && (
        <div className="grid grid-cols-3 gap-3 pb-6">
          {KINDS.map(({ kind: k, icon: Icon, label }) => (
            <button key={k} type="button" onClick={() => setKind(k)} className="flex aspect-square flex-col items-center justify-center gap-2 rounded-[16px] bg-sunken text-sm font-medium active:bg-pine-tint">
              <Icon size={26} strokeWidth={1.75} className="text-pine" aria-hidden="true" />
              {t(label)}
            </button>
          ))}
        </div>
      )}
      {kind === 'bill' && <BillForm onDone={close} />}
      {kind === 'fixed' && <FixedForm onDone={close} />}
      {kind === 'income' && <IncomeForm onDone={close} />}
      {kind === 'task' && <TaskForm onDone={close} />}
      {kind === 'event' && <EventForm onDone={close} />}
      {kind === 'reminder' && <ReminderForm onDone={close} />}
    </Sheet>
  )
}
