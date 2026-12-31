import { useLocation, useNavigate } from 'react-router'
import { useI18n } from '../lib/i18n'
import { Segmented } from './ui'

/** Tasks and shopping share a tab: this switch sits at the top of both. */
export function TodoTabs() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const value = pathname.startsWith('/tasks/shopping') ? 'shopping' : 'tasks'
  return (
    <div className="mb-4">
      <Segmented
        label={t('nav.tasks')}
        value={value}
        onChange={(v) => navigate(v === 'shopping' ? '/tasks/shopping' : '/tasks')}
        options={[
          { value: 'tasks', label: t('todo.tasks') },
          { value: 'shopping', label: t('todo.shopping') },
        ]}
      />
    </div>
  )
}
