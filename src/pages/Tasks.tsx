import { useMemo, useState, type FormEvent } from 'react'
import { TbCheck, TbChecklist, TbPlus, TbRepeat } from 'react-icons/tb'
import { daysBetween } from '../../shared/dates'
import type { Task, TaskKind } from '../../shared/types'
import { TASK_KIND_ART } from '../lib/taskKinds'
import { TaskForm } from '../components/forms'
import { TodoTabs } from '../components/TodoTabs'
import { Sheet } from '../components/Sheet'
import { SwipeRow } from '../components/Swipe'
import { Avatar, Card, Empty, ErrorState, IconButton, Input, Segmented, Spinner } from '../components/ui'
import { api, invalidate, setQueryData, useQuery } from '../lib/api'
import { localToday, shortDate } from '../lib/format'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'
import { memberById, useMe } from '../lib/me'

export function TaskCheck({ done, onToggle, label }: { done: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={label}
      onClick={onToggle}
      className="-m-2 inline-flex size-11 shrink-0 items-center justify-center"
    >
      <span className={cn('inline-flex size-6 items-center justify-center rounded-full border-2 transition-colors', done ? 'border-success bg-success text-white' : 'border-line')}>
        {done && <TbCheck size={16} strokeWidth={3} aria-hidden="true" />}
      </span>
    </button>
  )
}

type Filter = 'mine' | 'all' | 'done'

export function Tasks() {
  const { t, lang } = useI18n()
  const { data: me } = useMe()
  const { data, error, loading, refresh } = useQuery<Task[]>('/tasks')
  const [filter, setFilter] = useState<Filter>('all')
  const [kindFilter, setKindFilter] = useState<TaskKind | 'all'>('all')
  const [editing, setEditing] = useState<Task | null>(null)
  const [quick, setQuick] = useState('')
  const members = me?.members ?? []
  const today = localToday()
  const myId = me?.user.id

  const groups = useMemo(() => {
    const list = (data ?? []).filter((x) => (kindFilter === 'all' || x.kind === kindFilter) && (filter === 'done' ? x.done : !x.done && (filter === 'all' || x.assigneeId === myId || !x.assigneeId)))
    if (filter === 'done') return [{ key: 'done', title: '', items: list.slice(0, 50) }]
    return [
      { key: 'overdue', title: t('tasks.overdue'), items: list.filter((x) => x.dueDate && x.dueDate < today) },
      { key: 'today', title: t('common.today'), items: list.filter((x) => x.dueDate === today) },
      { key: 'later', title: '', items: list.filter((x) => x.dueDate && x.dueDate > today) },
      { key: 'none', title: t('tasks.noDate'), items: list.filter((x) => !x.dueDate) },
    ].filter((g) => g.items.length)
  }, [data, filter, kindFilter, myId, today, t])

  const toggle = async (task: Task) => {
    setQueryData<Task[]>('/tasks', (old) => (old ?? []).map((x) => (x.id === task.id ? { ...x, done: !x.done } : x)))
    await api(`/tasks/${task.id}/toggle`, { method: 'POST' })
    invalidate('/tasks', '/dashboard')
  }

  const addQuick = async (e: FormEvent) => {
    e.preventDefault()
    const title = quick.trim()
    if (!title) return
    setQuick('')
    await api('/tasks', { method: 'POST', body: { title, dueDate: filter === 'done' ? null : today, assigneeId: filter === 'mine' ? me?.user.id : null } })
    invalidate('/tasks', '/dashboard')
  }

  return (
    <div>
      <TodoTabs />
      <Segmented
        label={t('tasks.title')}
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: t('tasks.all') },
          { value: 'mine', label: t('tasks.mine') },
          { value: 'done', label: t('tasks.done') },
        ]}
      />

      {(data ?? []).some((x) => x.kind !== 'regular') && (
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {(['all', 'maintenance', 'renewal'] as const).map((k) => {
            const Art = k === 'all' ? null : TASK_KIND_ART[k]
            return (
              <button key={k} type="button" onClick={() => setKindFilter(k)} aria-pressed={kindFilter === k} className={cn('flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm', Art && 'ps-2', kindFilter === k ? 'bg-pine-tint font-semibold text-pine' : 'bg-raised text-muted shadow-[0_2px_8px_rgba(240,138,93,0.08)]')}>
                {Art && <Art size={22} />}
                {k === 'all' ? t('tasks.kinds.all') : t(`tasks.kind.${k}`)}
              </button>
            )
          })}
        </div>
      )}

      {filter !== 'done' && (
        <form onSubmit={addQuick} className="mt-4 flex gap-2">
          <Input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder={t('tasks.quick')} aria-label={t('tasks.quick')} />
          <IconButton label={t('common.add')} type="submit" className="bg-pine text-on-pine">
            <TbPlus size={22} />
          </IconButton>
        </form>
      )}

      {loading && <Spinner label={t('common.loading')} />}
      {error ? <ErrorState onRetry={refresh} /> : null}
      {data && groups.length === 0 && <Empty icon={TbChecklist}>{filter === 'done' ? t('tasks.emptyDone') : t('tasks.empty')}</Empty>}

      <div className="mt-4 flex flex-col gap-4">
        {groups.map((g) => (
          <section key={g.key}>
            {g.title && <h2 className={cn('mb-2 text-sm font-medium', g.key === 'overdue' ? 'text-danger' : 'text-muted')}>{g.title}</h2>}
            <Card as="div" className="p-0">
              <ul className="divide-y divide-line">
                {g.items.map((task) => (
                  <li key={task.id}>
                    <SwipeRow onSwipe={() => void toggle(task)} label={task.done ? t('tasks.reopen') : t('rem.done')}>
                    <div className="flex min-h-14 items-center gap-3 px-4 py-2">
                    <TaskCheck done={task.done} onToggle={() => void toggle(task)} label={task.title} />
                    <button type="button" onClick={() => setEditing(task)} className="min-w-0 flex-1 py-1 text-start">
                      <p className={cn('flex items-center gap-1.5 truncate text-[15px]', task.done && 'text-muted line-through')}>
                        {task.kind !== 'regular' && (() => { const Art = TASK_KIND_ART[task.kind]; return <span className="shrink-0"><Art size={20} /></span> })()}
                        <span className="truncate">{task.title}</span>
                      </p>
                      <p className="flex items-center gap-1 text-xs text-muted">
                        {task.dueDate && g.key !== 'today' && <span className={cn(g.key === 'overdue' && 'text-danger')}>{shortDate(task.dueDate, lang, t)}</span>}
                        {task.kind === 'renewal' && task.dueDate && task.dueDate > today && (
                          <span className={cn('rounded-full px-1.5', task.remindDays && daysBetween(today, task.dueDate) <= task.remindDays ? 'bg-butter text-warning' : '')}>{t('tasks.inDays', { n: daysBetween(today, task.dueDate) })}</span>
                        )}
                        {task.recurrence !== 'none' && (
                          <span className="inline-flex items-center gap-0.5">
                            <TbRepeat size={12} aria-hidden="true" />
                            {t(`tasks.rec.${task.recurrence}`)}
                          </span>
                        )}
                      </p>
                    </button>
                    <Avatar member={memberById(members, task.assigneeId)} size={26} />
                    </div>
                    </SwipeRow>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ))}
      </div>

      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} title={t('tasks.edit')}>
        {editing && <TaskForm key={editing.id} initial={editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  )
}
