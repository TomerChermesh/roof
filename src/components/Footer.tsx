import { Link } from 'react-router'
import { TbCoffee } from 'react-icons/tb'
import { useI18n } from '../lib/i18n'

export function Footer() {
  const { t } = useI18n()
  return (
    <footer className="mt-8 flex flex-col items-center gap-3 border-t border-line px-4 py-6 text-sm text-muted">
      <a
        href="https://buymeacoffee.com/tomerchermesh"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-10 items-center gap-2 rounded-full bg-apricot-tint px-4 font-medium text-apricot-ink active:opacity-80"
      >
        <TbCoffee size={18} aria-hidden="true" />
        {t('footer.coffee')}
      </a>
      <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <Link to="/privacy" className="underline-offset-2 hover:underline">
          {t('more.privacy')}
        </Link>
        <Link to="/terms" className="underline-offset-2 hover:underline">
          {t('more.terms')}
        </Link>
        <Link to="/feedback" className="underline-offset-2 hover:underline">
          {t('more.feedback')}
        </Link>
      </nav>
      <p>
        {t('footer.by')}{' '}
        <a href="https://tomerchermesh.com" target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline-offset-2 hover:underline">
          {t('footer.name')}
        </a>
      </p>
    </footer>
  )
}
