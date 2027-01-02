// SPDX-License-Identifier: GPL-3.0-or-later
import bg from './locales/bg.json'
import cs from './locales/cs.json'
import da from './locales/da.json'
import de from './locales/de.json'
import el from './locales/el.json'
import en from './locales/en.json'
import es from './locales/es.json'
import et from './locales/et.json'
import fi from './locales/fi.json'
import fr from './locales/fr.json'
import ga from './locales/ga.json'
import hr from './locales/hr.json'
import hu from './locales/hu.json'
import it from './locales/it.json'
import lt from './locales/lt.json'
import lv from './locales/lv.json'
import mt from './locales/mt.json'
import nl from './locales/nl.json'
import pl from './locales/pl.json'
import pt from './locales/pt.json'
import ro from './locales/ro.json'
import sk from './locales/sk.json'
import sl from './locales/sl.json'
import sv from './locales/sv.json'

export type EuLocaleCode =
  | 'en'
  | 'bg'
  | 'cs'
  | 'da'
  | 'de'
  | 'el'
  | 'es'
  | 'et'
  | 'fi'
  | 'fr'
  | 'ga'
  | 'hr'
  | 'hu'
  | 'it'
  | 'lt'
  | 'lv'
  | 'mt'
  | 'nl'
  | 'pl'
  | 'pt'
  | 'ro'
  | 'sk'
  | 'sl'
  | 'sv'

export interface EuLocaleMeta {
  readonly code: EuLocaleCode
  readonly nativeName: string
  readonly englishName: string
}

/** All 24 official languages of the European Union. */
export const EU_LOCALES: readonly EuLocaleMeta[] = [
  { code: 'en', nativeName: 'English', englishName: 'English' },
  { code: 'bg', nativeName: 'Български', englishName: 'Bulgarian' },
  { code: 'cs', nativeName: 'Čeština', englishName: 'Czech' },
  { code: 'da', nativeName: 'Dansk', englishName: 'Danish' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German' },
  { code: 'el', nativeName: 'Ελληνικά', englishName: 'Greek' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish' },
  { code: 'et', nativeName: 'Eesti', englishName: 'Estonian' },
  { code: 'fi', nativeName: 'Suomi', englishName: 'Finnish' },
  { code: 'fr', nativeName: 'Français', englishName: 'French' },
  { code: 'ga', nativeName: 'Gaeilge', englishName: 'Irish' },
  { code: 'hr', nativeName: 'Hrvatski', englishName: 'Croatian' },
  { code: 'hu', nativeName: 'Magyar', englishName: 'Hungarian' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian' },
  { code: 'lt', nativeName: 'Lietuvių', englishName: 'Lithuanian' },
  { code: 'lv', nativeName: 'Latviešu', englishName: 'Latvian' },
  { code: 'mt', nativeName: 'Malti', englishName: 'Maltese' },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch' },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese' },
  { code: 'ro', nativeName: 'Română', englishName: 'Romanian' },
  { code: 'sk', nativeName: 'Slovenčina', englishName: 'Slovak' },
  { code: 'sl', nativeName: 'Slovenščina', englishName: 'Slovenian' },
  { code: 'sv', nativeName: 'Svenska', englishName: 'Swedish' },
]

export type UiMessageKey = keyof typeof en

type PartialMessageTable = Readonly<Partial<Record<UiMessageKey, string>>>

const MESSAGES: Readonly<Record<EuLocaleCode, PartialMessageTable>> = {
  en,
  bg,
  cs,
  da,
  de,
  el,
  es,
  et,
  fi,
  fr,
  ga,
  hr,
  hu,
  it,
  lt,
  lv,
  mt,
  nl,
  pl,
  pt,
  ro,
  sk,
  sl,
  sv,
}

const STORAGE_KEY = 'openarcanum.locale'
const VALID_CODES = new Set<string>(EU_LOCALES.map(l => l.code))
const listeners = new Set<(locale: EuLocaleCode) => void>()

function resolveInitialLocale(): EuLocaleCode {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
    if (saved && VALID_CODES.has(saved)) return saved as EuLocaleCode
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return 'en'
}

let activeLocale: EuLocaleCode = resolveInitialLocale()

export function getLocale(): EuLocaleCode {
  return activeLocale
}

export function getLocaleDisplayName(code: EuLocaleCode = activeLocale): string {
  return EU_LOCALES.find(l => l.code === code)?.nativeName ?? 'English'
}

export function setLocale(next: EuLocaleCode): EuLocaleCode {
  const normalized: EuLocaleCode = VALID_CODES.has(next) ? next : 'en'
  if (normalized === activeLocale) return activeLocale
  activeLocale = normalized
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, activeLocale)
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = activeLocale
    }
  } catch {
    // Ignore storage/DOM errors
  }
  for (const fn of listeners) {
    try {
      fn(activeLocale)
    } catch {
      // Isolate listener errors
    }
  }
  return activeLocale
}

export function cycleLocale(dir: number): EuLocaleCode {
  const idx = EU_LOCALES.findIndex(l => l.code === activeLocale)
  const step = dir < 0 ? -1 : 1
  const nextIdx = (Math.max(0, idx) + step + EU_LOCALES.length) % EU_LOCALES.length
  return setLocale(EU_LOCALES[nextIdx]!.code)
}

export function onLocaleChange(listener: (locale: EuLocaleCode) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function t(key: UiMessageKey, fallback?: string): string {
  return MESSAGES[activeLocale]?.[key] ?? en[key] ?? fallback ?? key
}

const OPTION_VALUE_KEYS: Readonly<Record<string, UiMessageKey>> = {
  On: 'options.val.on',
  Off: 'options.val.off',
  Easy: 'options.val.easy',
  Moderate: 'options.val.moderate',
  Hard: 'options.val.hard',
  'Real Time': 'options.val.realtime',
  'Turn-Based': 'options.val.turnBased',
  'Fast Turn-Based': 'options.val.fastTurnBased',
  Windowed: 'options.val.windowed',
  Fullscreen: 'options.val.fullscreen',
}

export function translateOptionValue(value: string): string {
  const key = OPTION_VALUE_KEYS[value]
  return key ? t(key, value) : value
}
