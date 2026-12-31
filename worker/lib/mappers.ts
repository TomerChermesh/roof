import type { Category, Frequency } from '../../shared/categories'
import type { Bill, BillStatus, CalendarEvent, FixedExpense, Income, Recurrence, Reminder, Task } from '../../shared/types'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>

export const toBill = (r: Row): Bill => ({
  id: r.id,
  category: r.category as Category,
  provider: r.provider,
  title: r.title,
  amount: r.amount,
  currency: r.currency,
  issueDate: r.issue_date,
  dueDate: r.due_date,
  periodStart: r.period_start,
  periodEnd: r.period_end,
  status: r.status as BillStatus,
  paidAt: r.paid_at,
  source: r.source,
  sourceRef: r.source_ref,
  fixedExpenseId: r.fixed_expense_id,
  note: r.note,
  amountStatus: r.amount_status ?? 'ok',
  hasPdf: Boolean(r.attachment_id),
})

export const MONTHS_PER: Record<Frequency, number> = { monthly: 1, bimonthly: 2, yearly: 12 }

export const toFixed = (r: Row): FixedExpense => {
  const amount = r.avg_amount ?? r.amount
  return {
    id: r.id,
    name: r.name,
    category: r.category as Category,
    provider: r.provider,
    amount: r.amount,
    frequency: r.frequency as Frequency,
    dayOfMonth: r.day_of_month,
    startMonth: r.start_month,
    endMonth: r.end_month,
    fromEmail: Boolean(r.from_email),
    active: Boolean(r.active),
    averageAmount: r.avg_amount ? Math.round(r.avg_amount) : null,
    lastBillDate: r.last_bill ?? null,
    monthlyAmount: Math.round(amount / MONTHS_PER[r.frequency as Frequency]),
  }
}

export const toIncome = (r: Row): Income => ({
  id: r.id,
  name: r.name,
  memberId: r.member_id,
  amount: r.amount,
  frequency: r.frequency,
  dayOfMonth: r.day_of_month,
  startMonth: r.start_month,
  endMonth: r.end_month,
})

export const toTask = (r: Row): Task => ({
  id: r.id,
  title: r.title,
  notes: r.notes,
  assigneeId: r.assignee_id,
  dueDate: r.due_date,
  recurrence: r.recurrence as Recurrence,
  done: Boolean(r.done),
  doneAt: r.done_at,
  doneBy: r.done_by,
  kind: (r.kind ?? 'regular') as Task['kind'],
  remindDays: r.remind_days ?? null,
})

export const toEvent = (r: Row): CalendarEvent => ({
  id: r.id,
  title: r.title,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  allDay: Boolean(r.all_day),
  location: r.location,
  notes: r.notes,
  source: r.source,
  ownerId: r.owner_id,
  busyOnly: Boolean(r.busy_only),
})

export const toReminder = (r: Row): Reminder => ({
  id: r.id,
  title: r.title,
  kind: r.kind,
  amount: r.amount,
  nextDue: r.next_due,
  recurrence: r.recurrence as Recurrence,
  active: Boolean(r.active),
})

/** SQL for fixed expenses with the average of their last three ILS bills. */
export const FIXED_WITH_AVG = `
  SELECT f.*,
    (SELECT AVG(amount) FROM (SELECT amount FROM bills b WHERE b.fixed_expense_id = f.id AND b.currency = 'ILS' AND b.amount > 0 ORDER BY issue_date DESC LIMIT 3)) AS avg_amount,
    (SELECT MAX(issue_date) FROM bills b WHERE b.fixed_expense_id = f.id) AS last_bill
  FROM fixed_expenses f WHERE f.household_id = ?`
