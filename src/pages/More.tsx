import { Link, useNavigate } from 'react-router'
import { BellArt, ChatArt, DocArt, DoorArt, GearArt, HouseArt, KeyArt, ShieldArt } from '../components/ListIcons'
import { TbChevronLeft, TbChevronRight } from 'react-icons/tb'
import { Footer } from '../components/Footer'
import { InstallRow } from '../components/InstallPrompt'
import { Avatar, Card, PageHeader } from '../components/ui'
import { api, clearCache } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { useMe } from '../lib/me'

export function More() {
  const { t, dir } = useI18n()
  const { data: me } = useMe()
  const navigate = useNavigate()
  const Chevron = dir === 'rtl' ? TbChevronLeft : TbChevronRight
  const self = me?.members.find((m) => m.id === me.user.id)

  const rows = [
    { to: '/more/reminders', icon: BellArt, label: t('more.reminders') },
    { to: '/more/house', icon: KeyArt, label: t('more.house') },
    { to: '/more/household', icon: HouseArt, label: t('more.household') },
    { to: '/more/settings', icon: GearArt, label: t('more.settings') },
    { to: '/feedback', icon: ChatArt, label: t('more.feedback') },
  ]
  const legal = [
    { to: '/privacy', icon: ShieldArt, label: t('more.privacy') },
    { to: '/terms', icon: DocArt, label: t('more.terms') },
  ]

  return (
    <div>
      <PageHeader title={t('more.title')} />
      {me && (
        <Card className="mb-4 flex items-center gap-3">
          <Avatar member={self ?? { name: me.user.name, picture: me.user.picture, color: 'pine' }} size={48} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{me.user.name}</p>
            <p className="truncate text-sm text-muted">{me.user.email}</p>
          </div>
        </Card>
      )}
      {[rows, legal].map((group, gi) => (
        <Card key={gi} as="div" className="mb-4 p-0">
          <ul className="divide-y divide-line">
            {group.map(({ to, icon: Icon, label }) => (
              <li key={to}>
                <Link to={to} className="flex min-h-14 items-center gap-3 px-4 active:bg-sunken">
                  <Icon />
                  <span className="flex-1 text-[15px]">{label}</span>
                  <Chevron size={18} className="text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
            {gi === 0 && (
              <li>
                <InstallRow />
              </li>
            )}
          </ul>
        </Card>
      ))}
      <Card as="div" className="p-0">
        <button
          type="button"
          onClick={async () => {
            await api('/auth/logout', { method: 'POST' })
            clearCache()
            navigate('/login', { replace: true })
          }}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-start text-danger active:bg-sunken"
        >
          <DoorArt />
          <span className="text-[15px]">{t('more.logout')}</span>
        </button>
      </Card>
      <Footer />
    </div>
  )
}
