import { useNavigate } from 'react-router'
import type { ReactElement } from 'react'
import { useState } from 'react'
import { BagArt, BellArt, CalendarPlusArt, ChecklistArt, CoinsArt, ReceiptArt, RepeatArt } from './ListIcons'
import { useI18n } from '../lib/i18n'
import type { StringKey } from '../lib/strings'
import { BillForm, EventForm, FixedForm, IncomeForm, ReminderForm, TaskForm } from './forms'
import { Sheet } from './Sheet'

type Kind = 'bill' | 'fixed' | 'income' | 'task' | 'event' | 'reminder' | 'shopping'

const KINDS: { kind: Kind; icon: (p: { size?: number }) => ReactElement; label: StringKey; title: StringKey }[] = [
  { kind: 'task', icon: ChecklistArt, label: 'add.task', title: 'tasks.new' },
  { kind: 'shopping', icon: BagArt, label: 'add.shopping', title: 'todo.shopping' },
  { kind: 'bill', icon: ReceiptArt, label: 'add.bill', title: 'bills.new' },
  { kind: 'event', icon: CalendarPlusArt, label: 'add.event', title: 'cal.new' },
  { kind: 'reminder', icon: BellArt, label: 'add.reminder', title: 'rem.new' },
  { kind: 'fixed', icon: RepeatArt, label: 'add.fixed', title: 'fixed.new' },
  { kind: 'income', icon: CoinsArt, label: 'add.income', title: 'income.new' },
]

export function AddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const navigate = useNavigate()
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
            <button key={k} type="button" onClick={() => (k === 'shopping' ? (close(), navigate('/tasks/shopping')) : setKind(k))} className="flex aspect-square flex-col items-center justify-center gap-2 rounded-[22px] bg-sunken text-sm font-medium active:bg-pine-tint">
              <Icon size={34} />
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
