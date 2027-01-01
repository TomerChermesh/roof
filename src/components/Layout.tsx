import { useState } from 'react'
import { NavLink, Outlet, useLocation, Link } from 'react-router'
import { TbPlus, TbRefresh } from 'react-icons/tb'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'
import { useMe } from '../lib/me'
import { usePendingAmounts } from '../lib/pendingAmounts'
import { useSync } from '../lib/sync'
import { AddSheet } from './AddSheet'
import { CalendarIcon, HomeIcon, MoneyIcon, MoreIcon, TasksIcon } from './NavIcons'
import { PullToRefresh } from './PullToRefresh'
import { RoofGlyph, Wordmark } from './Logo'
import { Avatar } from './ui'

/** The pastel blob behind the current tab's icon: each tab has its own. */
const NAV_TINT: Record<string, string> = {
  '/': 'var(--apricot-tint)',
  '/money': 'var(--butter)',
  '/tasks': 'var(--pine-tint)',
  '/calendar': 'var(--lavender)',
  '/more': 'var(--sky)',
}

function agoLabel(iso: string | null, t: ReturnType<typeof useI18n>['t']): string {
  if (!iso) return ''
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso.endsWith('Z') ? iso : iso.replace(' ', 'T') + 'Z')) / 60000))
  if (mins < 2) return t('sync.just')
  if (mins < 60) return t('sync.ago', { n: mins })
  return t('sync.agoH', { n: Math.round(mins / 60) })
}

export function Layout() {
  const { t } = useI18n()
  const { data: me } = useMe()
  const loc = useLocation()
  const [adding, setAdding] = useState(false)
  const { running, last, syncNow } = useSync(Boolean(me?.household))
  const lastAt = last?.lastSyncAt ?? me?.household?.lastSyncAt ?? null
  usePendingAmounts(`${Boolean(me?.household)}-${last?.lastSyncAt ?? ''}-${running}`)
  const self = me?.members.find((m) => m.id === me.user.id)

  const tabs = [
    { to: '/', label: t('nav.home'), icon: HomeIcon, end: true },
    { to: '/money', label: t('nav.money'), icon: MoneyIcon },
    { to: '/tasks', label: t('nav.lists'), icon: TasksIcon },
    { to: '/calendar', label: t('nav.calendar'), icon: CalendarIcon },
    { to: '/more', label: t('nav.more'), icon: MoreIcon },
  ]
  const showFab = !loc.pathname.startsWith('/more')

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col md:flex-row md:gap-6 md:px-4">
      <nav aria-label={t('nav.more')} className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-48 md:shrink-0 md:flex-col md:gap-1 md:py-6">
        <Link to="/" className="mb-6 px-3 pt-3">
          <Wordmark size={30} />
        </Link>
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-[12px] px-3 font-medium', isActive ? 'text-pine' : 'text-muted')}>
            {({ isActive }) => (
              <>
                <Icon active={isActive} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="pt-safe sticky top-0 z-30 bg-surface/90 backdrop-blur">
          <div className="flex h-14 items-center gap-2 px-4">
            <Link to="/" className="flex min-w-0 items-center gap-2 md:hidden">
              <RoofGlyph size={28} />
            </Link>
            <span className="font-display min-w-0 flex-1 truncate text-[17px] font-medium">{me?.household?.name}</span>
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={running}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-raised px-3 text-xs text-muted"
              aria-label={running ? t('sync.running') : `${t('sync.now')} · ${t('set.lastSync', { when: agoLabel(lastAt, t) || t('set.never') })}`}
            >
              <TbRefresh size={16} className={cn(running && 'animate-spin-slow')} aria-hidden="true" />
              <span aria-hidden="true">{running ? t('sync.running') : agoLabel(lastAt, t) || t('sync.now')}</span>
            </button>
            <Link to="/more" aria-label={t('nav.more')} className="ms-1">
              <Avatar member={self ?? (me ? { name: me.user.name, picture: me.user.picture, color: 'pine' } : undefined)} size={32} />
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 pt-2 pb-28 md:pb-10">
          <PullToRefresh onRefresh={() => void syncNow()} running={running}>
            <Outlet />
          </PullToRefresh>
        </main>
      </div>

      {showFab && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          aria-label={t('add.title')}
          className="fab fixed end-4 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-40 inline-flex size-14 items-center justify-center rounded-full bg-apricot text-on-apricot shadow-sheet active:scale-95 md:bottom-8"
        >
          <TbPlus size={28} strokeWidth={2} />
        </button>
      )}

      <nav aria-label={t('nav.home')} className="pb-safe fixed inset-x-0 bottom-0 z-30 rounded-t-[26px] bg-raised/95 shadow-[0_-6px_20px_rgba(43,58,53,0.06)] backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-lg">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="flex-1">
              <NavLink to={to} end={end} className={({ isActive }) => cn('flex min-h-[62px] flex-col items-center justify-center gap-0.5 text-[11px]', isActive ? 'font-semibold text-ink' : 'font-medium text-muted')}>
                {({ isActive }) => (
                  <>
                    <span className="flex h-9 w-14 items-center justify-center rounded-full transition-colors" style={{ background: isActive ? NAV_TINT[to] : 'transparent' }}>
                      <Icon active={isActive} />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <AddSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}
