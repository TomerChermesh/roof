import type { ReactElement } from 'react'
import type { TaskKind } from '../../shared/types'
import { ChecklistArt, RenewArt, WrenchArt } from '../components/ListIcons'

export const TASK_KINDS: TaskKind[] = ['regular', 'maintenance', 'renewal']
export const TASK_KIND_ART: Record<TaskKind, (p: { size?: number }) => ReactElement> = { regular: ChecklistArt, maintenance: WrenchArt, renewal: RenewArt }
