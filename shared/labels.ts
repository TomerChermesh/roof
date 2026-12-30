// Gmail labels as a hint: mail the user already files under "Home/Arnona" or "חשמל" is a bill
// of that category, even from a sender Roof doesn't know.

import type { Category } from './categories'

const LABEL_WORDS: [Category, RegExp][] = [
  ['electricity', /\b(electricity|electric|power)\b|חשמל/i],
  ['water', /\bwater\b|(^|[\s/])מים($|[\s/])/i],
  ['gas', /\bgas\b|(^|[\s/])גז($|[\s/])/i],
  ['arnona', /\b(arnona|municipality|city tax|property tax)\b|ארנונה|עירי(י)?ה/i],
  ['internet', /\b(internet|tv|wifi|broadband)\b|אינטרנט|טלוויזיה/i],
  ['phone', /\b(phones?|mobile|cellular)\b|טלפון|סלולר/i],
  ['cloud', /\b(cloud|subscriptions?|icloud)\b|ענן|מנויים/i],
  ['rent', /\b(rent|mortgage)\b|שכירות|שכר דירה|משכנתא/i],
  ['insurance', /\binsurance\b|ביטוח/i],
  ['committee', /\b(building committee|hoa|house committee)\b|ו(ו)?עד\s*(ה)?בית|ו(ו)?עד\s*(ה)?בניין/i],
]

/** The category a label's own name (its last path part) stands for, if any. */
export function labelCategory(name: string): Category | null {
  const leaf = name.split('/').pop()?.trim() ?? ''
  if (!leaf) return null
  return LABEL_WORDS.find(([, re]) => re.test(leaf))?.[0] ?? null
}

/** How Gmail search spells a label: lower case, spaces and slashes as dashes. */
export function labelQuery(name: string): string {
  return `label:${name.toLowerCase().replace(/[\s/]+/g, '-').replace(/"/g, '')}`
}
