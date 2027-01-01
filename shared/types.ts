import type { Category, Frequency } from './categories'

export type BillStatus = 'open' | 'paid' | 'autopay'
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'yearly'
export type TaskKind = 'regular' | 'maintenance' | 'renewal'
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
  kind: TaskKind
  /** For renewals: how many days before the date it starts showing up */
  remindDays: number | null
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

export interface StatsPoint {
  date: string
  amount: number
  provider: string
}

export interface Stats {
  /** The last 24 months, oldest first. Amounts in agorot, ILS bills with a known amount. */
  months: { month: string; total: number; byCategory: Partial<Record<Category, number>> }[]
  /** Totals over the last 12 months. */
  categories: { category: Category; total: number; average: number; last: number; count: number; yoyPct: number | null }[]
  /** Every bill of each category over the last 24 months, oldest first. */
  series: Partial<Record<Category, StatsPoint[]>>
  insights: Insight[]
  yearSubscriptions: number
  /** The month of the oldest bill on file, if any. */
  firstMonth: string | null
}

export interface SyncResult {
  ok: boolean
  skipped?: boolean
  billsAdded: number
  eventsSynced: number
  errors: string[]
  lastSyncAt: string | null
}

export interface ShoppingList {
  id: string
  name: string
  kind: import('./shopping').ListKind
  openCount: number
}

export interface ShoppingItem {
  id: string
  listId: string
  name: string
  qty: string | null
  note: string | null
  aisle: import('./shopping').Aisle
  checked: boolean
  addedBy: string | null
  createdAt: string
}

export type ContactRole = 'landlord' | 'committee' | 'plumber' | 'electrician' | 'locksmith' | 'handyman' | 'emergency' | 'other'

export interface HouseInfo {
  wifiName: string | null
  wifiPassword: string | null
  address: string | null
  gateCode: string | null
  parking: string | null
  notes: string | null
}

export interface HouseContact {
  id: string
  role: ContactRole
  name: string
  phone: string | null
  note: string | null
}

export interface HouseNumber {
  id: string
  label: string
  value: string
}

export interface HouseAppliance {
  id: string
  name: string
  model: string | null
  boughtOn: string | null
  warrantyUntil: string | null
  note: string | null
}

export interface HouseCard {
  info: HouseInfo
  contacts: HouseContact[]
  numbers: HouseNumber[]
  appliances: HouseAppliance[]
  /** Account numbers found in bill subjects that aren't on the card yet */
  suggestions: { label: string; value: string }[]
}

export interface WeeklyItem {
  kind: 'bill' | 'task' | 'event' | 'renewal'
  id: string
  title: string
  date: string
  amount?: number
  time?: string | null
}

export interface WeeklySummary {
  /** Sunday to Saturday of the current week */
  weekStart: string
  weekEnd: string
  ahead: {
    billsCount: number
    billsTotal: number
    overdueCount: number
    tasksCount: number
    eventsCount: number
    shoppingCount: number
    items: WeeklyItem[]
  }
  past: {
    paidCount: number
    paidTotal: number
    newBillsCount: number
    newBillsTotal: number
    tasksDone: number
    topDoer: { userId: string; name: string; count: number } | null
  }
  /** Subscriptions whose price went up, for one line in the summary */
  priceUps: { provider: string; pct: number }[]
}

export interface SubscriptionRow {
  key: string
  provider: string
  category: import('./categories').Category
  currency: string
  cadence: 'monthly' | 'bimonthly' | 'yearly'
  amount: number
  monthly: number
  first: string
  last: string
  next: string
  total12: number
  steps: { from: string; amount: number }[]
  active: boolean
  priceUp: { from: number; to: number; since: string; pct: number } | null
  /** Paid for a year or more and not confirmed in the last year */
  askStillUsing: boolean
  isNew: boolean
  renewsSoon: boolean
  /** Entered by hand as a fixed expense, with no bills from email */
  manual: boolean
}
