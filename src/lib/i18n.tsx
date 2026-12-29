import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { CATEGORY_LABELS, type Category } from '../../shared/categories'
import type { Lang } from '../../shared/types'
import { en, he, type StringKey } from './strings'

type Vars = Record<string, string | number>

interface I18n {
  lang: Lang
  dir: 'rtl' | 'ltr'
  setLang: (l: Lang) => void
  t: (key: StringKey, vars?: Vars) => string
  cat: (c: Category) => string
}

const Ctx = createContext<I18n | null>(null)

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem('roof-lang')
    if (saved === 'he' || saved === 'en') return saved
  } catch {
    /* storage unavailable */
  }
  return navigator.language?.startsWith('he') || !navigator.language?.startsWith('en') ? 'he' : 'en'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const dir = lang === 'he' ? 'rtl' : 'ltr'

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [lang, dir])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem('roof-lang', l)
    } catch {
      /* storage unavailable */
    }
  }, [])

  const t = useCallback(
    (key: StringKey, vars?: Vars) => {
      let s: string = (lang === 'he' ? he : en)[key] ?? key
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
      return s
    },
    [lang],
  )
  const cat = useCallback((c: Category) => CATEGORY_LABELS[c]?.[lang] ?? c, [lang])

  const value = useMemo(() => ({ lang, dir, setLang, t, cat }), [lang, dir, setLang, t, cat]) as I18n
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n(): I18n {
  const v = useContext(Ctx)
  if (!v) throw new Error('I18nProvider missing')
  return v
}
