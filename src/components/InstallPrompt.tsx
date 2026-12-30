import { useEffect, useState } from 'react'
import { PhoneArt } from './ListIcons'
import { useI18n } from '../lib/i18n'
import { Sheet } from './Sheet'
import { ListRow } from './ui'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
}

let deferred: BeforeInstallPromptEvent | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
  })
}

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

/** "Add to home screen": the native prompt where there is one, instructions on iPhone. */
export function InstallRow() {
  const { t } = useI18n()
  const [show, setShow] = useState(false)
  const [iosHelp, setIosHelp] = useState(false)

  useEffect(() => {
    const update = () => setShow(!isStandalone() && (Boolean(deferred) || isIos()))
    update()
    window.addEventListener('beforeinstallprompt', update)
    return () => window.removeEventListener('beforeinstallprompt', update)
  }, [])

  if (!show) return null
  return (
    <>
      <ListRow
        onClick={async () => {
          if (deferred) {
            await deferred.prompt()
            deferred = null
            setShow(false)
          } else setIosHelp(true)
        }}
      >
        <PhoneArt />
        <span className="flex-1">{t('more.install')}</span>
      </ListRow>
      <Sheet open={iosHelp} onClose={() => setIosHelp(false)} title={t('install.title')}>
        <p className="pb-6 text-[15px] leading-relaxed">{t('install.ios')}</p>
      </Sheet>
    </>
  )
}
