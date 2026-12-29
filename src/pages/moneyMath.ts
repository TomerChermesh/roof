import { activeInMonth } from '../../shared/dates'
import type { Income } from '../../shared/types'

export function monthlyIncomeFor(incomes: Income[], month: string): number {
  return incomes.reduce((sum, i) => {
    if (i.frequency === 'once') return i.startMonth === month ? sum + i.amount : sum
    return activeInMonth(month, i.startMonth, i.endMonth) ? sum + i.amount : sum
  }, 0)
}
