import { Link } from 'react-router'
import { TbChevronLeft, TbChevronRight } from 'react-icons/tb'
import { useI18n } from '../lib/i18n'

export function BackLink({ to = '/more' }: { to?: string }) {
  const { t, dir } = useI18n()
  const Icon = dir === 'rtl' ? TbChevronRight : TbChevronLeft
  return (
    <Link to={to} className="-ms-2 mb-1 inline-flex min-h-10 items-center gap-1 px-2 text-sm font-medium text-pine">
      <Icon size={18} aria-hidden="true" />
      {t('common.back')}
    </Link>
  )
}
