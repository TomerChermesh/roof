import type { Category, Frequency } from './categories'

export type BillStatus = 'open' | 'paid' | 'autopay'
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'
export type Lang = 'he' | 'en'

export interface Member {
  id: string
  name: string
  email: string
  picture: string | null
  role: 'owner' | 'member'
  color: string
}

export interface Me {
  user: { id: string; name: string; email: string; picture: string | null }
  household: { id: string; name: string; syncHour: number; timezone: string; lastSyncAt: string | null } | null
  members: Member[]
  google: { gmail: boolean; calendar: boolean; calendarIds: string[]; calendarDetails: boolean; lastError: string | null }
}

export interface Bill {
  id: string
  category: Category
  provider: string
  title: string | null
  amount: number
  currency: string
  issueDate: string
  dueDate: string | null
  periodStart: string | null
  periodEnd: string | null
  status: BillStatus
  paidAt: string | null
  source: 'manual' | 'gmail'
  sourceRef: string | null
  fixedExpenseId: string | null
  note: string | null
  /** ok: read from the email or PDF; pending: PDF not read yet; guess: picked from an unlabelled PDF; missing: not found */
  amountStatus: 'ok' | 'pending' | 'guess' | 'missing'
  hasPdf: boolean
}

export interface FixedExpense {
  id: string
  name: string
  category: Category
  provider: string | null
  amount: number
  frequency: Frequency
  dayOfMonth: number | null
  startMonth: string
  endMonth: string | null
  fromEmail: boolean
  active: boolean
  /** Average of the last three linked bills, when there are any. */
  averageAmount: number | null
  lastBillDate: string | null
  monthlyAmount: number
}

export interface Income {
  id: string
  name: string
  memberId: string | null
  amount: number
  frequency: 'monthly' | 'once'
  dayOfMonth: number | null
  startMonth: string
  endMonth: string | null
}

export interface Task {
  id: string
  title: string
  notes: string | null
  assigneeId: string | null
  dueDate: string | null
  recurrence: Recurrence
  done: boolean
  doneAt: string | null
  doneBy: string | null
}

export interface CalendarEvent {
  id: string
  title: string
  startsAt: string
  endsAt: string
  allDay: boolean
  location: string | null
  notes: string | null
  source: 'app' | 'google'
  ownerId: string | null
  busyOnly: boolean
}

export interface Reminder {
  id: string
  title: string
  kind: 'rent' | 'payment' | 'other'
  amount: number | null
  nextDue: string
  recurrence: Recurrence
  active: boolean
}

export interface SenderRule {
  id: string
  match: string
  category: Category
}

export type InsightTone = 'good' | 'warn' | 'alert' | 'info'

export interface Insight {
  id: string
  tone: InsightTone
  /** i18n key and values; the client renders the sentence. */
  key: string
  values: Record<string, string | number>
  link: string
}

export interface DueItem {
  kind: 'bill' | 'reminder' | 'fixed'
  id: string
  title: string
  category: Category | null
  amount: number | null
  dueDate: string
  status: 'overdue' | 'today' | 'soon' | 'later'
}

export interface Dashboard {
  month: string
  money: {
    openTotal: number
    openCount: number
    overdueCount: number
    monthSpent: number
    monthExpected: number
    monthIncome: number
    monthBalance: number
  }
  due: DueItem[]
  tasks: { today: Task[]; overdueCount: number; openCount: number; doneThisWeek: number }
  events: CalendarEvent[]
  insights: Insight[]
  allClear: boolean
}

export interface Stats {
  months: { month: string; total: number; byCategory: Partial<Record<Category, number>> }[]
  categories: { category: Category; total: number; average: number; last: number }[]
  yearSubscriptions: number
}

export interface SyncResult {
  ok: boolean
  skipped?: boolean
  billsAdded: number
  eventsSynced: number
  errors: string[]
  lastSyncAt: string | null
}
