// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Runtime locale overlay loader for non-UI game content (quests, rumors,
 * books, spells, skills, item descriptions, and dialogues).
 *
 * When a non-English EU locale is active, optional text-only overrides are
 * fetched from `asset://locales/<lang>/<relativePath>` and merged over the
 * base `.oamod` JSON documents. Missing files or keys silently fall back to
 * the base archive, and dialogue script conditions/effects are never altered.
 */
import { getLocale, type EuLocaleCode } from './i18n'

const overlayCache = new Map<string, Promise<unknown | null>>()

export function clearLocaleOverlayCache(): void {
  overlayCache.clear()
}

export function buildLocaleOverlayUrl(baseAssetUrl: string, locale: EuLocaleCode = getLocale()): string | null {
  if (!locale || locale === 'en') return null
  if (!baseAssetUrl.startsWith('asset://')) return null
  const rel = baseAssetUrl.slice('asset://'.length).replace(/^\/+/, '')
  if (!rel || rel.startsWith('locales/')) return null
  return `asset://locales/${locale}/${rel}`
}

async function fetchOverlayJsonCached(overlayUrl: string): Promise<unknown | null> {
  if (typeof fetch !== 'function') return null
  const existing = overlayCache.get(overlayUrl)
  if (existing) return existing
  const promise = fetch(overlayUrl)
    .then(res => (res.ok ? res.json() : null))
    .catch(() => null)
  overlayCache.set(overlayUrl, promise)
  return promise
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v)
}

/**
 * Merges a sparse locale MES JSON overlay onto a base MES JSON document.
 * Supports:
 *  - `{ entries: { "100": "Translated" } }` (mes-catalog format)
 *  - `{ GameQuestLog: [{ id: "100", text: "Translated" }] }` (array table format)
 *  - Flat `{ "100": "Translated" }` maps (applied to either `entries` or the
 *    first array table in `baseDoc`).
 */
export function mergeLocalizedMesDocument(baseDoc: unknown, overlayDoc: unknown): unknown {
  if (!isPlainObject(baseDoc) || !isPlainObject(overlayDoc)) return baseDoc

  // 1. mes-catalog `{ entries: Record<string, string> }`
  if (isPlainObject(baseDoc.entries)) {
    const overlayEntries = isPlainObject(overlayDoc.entries) ? overlayDoc.entries : overlayDoc
    const mergedEntries: Record<string, unknown> = { ...baseDoc.entries }
    for (const [k, v] of Object.entries(overlayEntries)) {
      if (typeof v === 'string' && v.trim()) mergedEntries[k] = v
    }
    return { ...baseDoc, entries: mergedEntries }
  }

  // 2. Named array tables (e.g. `{ GameQuestLog: [{ id, text }, ...] }`)
  const result: Record<string, unknown> = { ...baseDoc }
  for (const [tableKey, baseRows] of Object.entries(baseDoc)) {
    if (!Array.isArray(baseRows)) continue
    const overlayTable = overlayDoc[tableKey]
    const byId = new Map<string, Record<string, unknown> | string>()
    if (Array.isArray(overlayTable)) {
      for (const row of overlayTable) {
        if (!isPlainObject(row)) continue
        const id = row.id != null ? String(row.id).trim() : ''
        if (id) byId.set(id, row)
      }
    } else if (isPlainObject(overlayTable)) {
      for (const [k, v] of Object.entries(overlayTable)) {
        if (typeof v === 'string' || isPlainObject(v)) byId.set(k.trim(), v)
      }
    } else {
      // Allow flat `{ "100": "Translated" }` overlay for single-table files
      for (const [k, v] of Object.entries(overlayDoc)) {
        if (/^\d+$/.test(k) && (typeof v === 'string' || isPlainObject(v))) {
          byId.set(k, v)
        }
      }
    }
    if (byId.size === 0) continue

    result[tableKey] = baseRows.map(row => {
      if (!isPlainObject(row)) return row
      const id = row.id != null ? String(row.id).trim() : ''
      const patch = id ? byId.get(id) : undefined
      if (!patch) return row
      if (typeof patch === 'string') {
        if ('text' in row) return { ...row, text: patch }
        if ('paragraph' in row) return { ...row, paragraph: patch }
        if ('description' in row) return { ...row, description: patch }
        if ('name' in row) return { ...row, name: patch }
        return row
      }
      return { ...row, ...patch }
    })
  }
  return result
}

/**
 * Fetches a base `asset://` JSON document and overlays any matching
 * `asset://locales/<lang>/...` translation file when a non-English locale is active.
 */
export async function fetchLocalizedAssetJson(
  baseAssetUrl: string,
  locale: EuLocaleCode = getLocale(),
): Promise<unknown> {
  if (typeof fetch !== 'function') return null
  const overlayUrl = buildLocaleOverlayUrl(baseAssetUrl, locale)
  const [baseDoc, overlayDoc] = await Promise.all([
    fetch(baseAssetUrl)
      .then(res => (res.ok ? res.json() : null))
      .catch(() => null),
    overlayUrl ? fetchOverlayJsonCached(overlayUrl) : Promise.resolve(null),
  ])
  if (!baseDoc) return null
  return overlayDoc ? mergeLocalizedMesDocument(baseDoc, overlayDoc) : baseDoc
}

export interface DialogueTextOverlayLine {
  readonly text?: string
  readonly femaleText?: string
}

/**
 * Applies text-only dialogue line overrides (`text` and optional `femaleText`)
 * onto parsed dialogue records while preserving all original IDs, conditions,
 * effects, IQ gates, gender gates, and jump targets.
 */
export function mergeDialogueTextOverrides<T extends { readonly id: number; readonly text: string; readonly femaleText?: string }>(
  records: readonly T[],
  overlayDoc: unknown,
): T[] {
  if (!isPlainObject(overlayDoc)) return [...records]
  const rawMap = isPlainObject(overlayDoc.lines) ? overlayDoc.lines : overlayDoc
  const byId = new Map<number, DialogueTextOverlayLine>()
  for (const [k, v] of Object.entries(rawMap)) {
    const id = Number(k)
    if (!Number.isInteger(id)) continue
    if (typeof v === 'string') {
      byId.set(id, { text: v })
    } else if (isPlainObject(v)) {
      const text = typeof v.text === 'string' ? v.text : undefined
      const femaleText = typeof v.femaleText === 'string' ? v.femaleText : undefined
      if (text !== undefined || femaleText !== undefined) {
        byId.set(id, {
          ...(text !== undefined ? { text } : {}),
          ...(femaleText !== undefined ? { femaleText } : {}),
        })
      }
    }
  }
  if (byId.size === 0) return [...records]

  return records.map(rec => {
    const patch = byId.get(rec.id)
    if (!patch) return rec
    return {
      ...rec,
      ...(patch.text !== undefined ? { text: patch.text } : {}),
      ...(patch.femaleText !== undefined && 'femaleText' in rec ? { femaleText: patch.femaleText } : {}),
    }
  })
}

export async function applyDialogueLocaleOverlay<
  T extends { readonly id: number; readonly text: string; readonly femaleText?: string },
>(dlgPath: string, records: readonly T[], locale: EuLocaleCode = getLocale()): Promise<T[]> {
  const cleanPath = dlgPath.replace(/^\/+/, '')
  const overlayUrl = buildLocaleOverlayUrl(`asset://${cleanPath}`, locale)
  if (!overlayUrl) return [...records]
  const overlayDoc = await fetchOverlayJsonCached(overlayUrl)
  return overlayDoc ? mergeDialogueTextOverrides(records, overlayDoc) : [...records]
}
