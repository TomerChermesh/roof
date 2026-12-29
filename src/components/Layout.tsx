import { useState } from 'react'
import { NavLink, Outlet, useLocation, Link } from 'react-router'
import { TbCalendar, TbChecklist, TbDots, TbHome, TbPlus, TbRefresh, TbWallet } from 'react-icons/tb'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'
import { useMe } from '../lib/me'
import { useSync } from '../lib/sync'
import { AddSheet } from './AddSheet'
import { PullToRefresh } from './PullToRefresh'
import { RoofGlyph } from './Logo'
import { Avatar } from './ui'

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
  const self = me?.members.find((m) => m.id === me.user.id)

  const tabs = [
    { to: '/', label: t('nav.home'), icon: TbHome, end: true },
    { to: '/money', label: t('nav.money'), icon: TbWallet },
    { to: '/tasks', label: t('nav.tasks'), icon: TbChecklist },
    { to: '/calendar', label: t('nav.calendar'), icon: TbCalendar },
    { to: '/more', label: t('nav.more'), icon: TbDots },
  ]
  const showFab = !loc.pathname.startsWith('/more')

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col md:flex-row md:gap-6 md:px-4">
      <nav aria-label={t('nav.more')} className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-48 md:shrink-0 md:flex-col md:gap-1 md:py-6">
        <Link to="/" className="mb-6 px-3">
          <RoofGlyph size={36} />
        </Link>
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-[12px] px-3 font-medium', isActive ? 'bg-pine-tint text-pine' : 'text-muted')}>
            <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="pt-safe sticky top-0 z-30 bg-surface/90 backdrop-blur">
          <div className="flex h-14 items-center gap-2 px-4">
            <Link to="/" className="flex min-w-0 items-center gap-2 md:hidden">
              <RoofGlyph size={28} />
            </Link>
            <span className="min-w-0 flex-1 truncate font-semibold">{me?.household?.name}</span>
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
          className="fixed end-4 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-40 inline-flex size-14 items-center justify-center rounded-full bg-apricot text-on-apricot shadow-sheet active:scale-95 md:bottom-8"
        >
          <TbPlus size={28} strokeWidth={2} />
        </button>
      )}

      <nav aria-label={t('nav.home')} className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-raised/95 backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-lg">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="flex-1">
              <NavLink to={to} end={end} className={({ isActive }) => cn('flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive ? 'text-pine' : 'text-muted')}>
                {({ isActive }) => (
                  <>
                    <span className={cn('flex h-7 w-12 items-center justify-center rounded-full', isActive && 'bg-pine-tint')}>
                      <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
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
