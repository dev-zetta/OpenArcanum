// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Translation Validator & Runtime Overlay Packager (`validate-locale-pack.mts`)
 *
 * Validates translated batches under `<workspace>/translated/<lang>/` against
 * `<workspace>/source/` (checking placeholder preservation, UTF-8 integrity,
 * ID alignment, femaleText coverage, and length expansion warnings) and
 * optionally compiles them into `<module>/locales/<lang>/` runtime overlays
 * consumed by `app/lib/locale-content-overlay.ts`.
 *
 * Usage:
 *   npm run validate:locale-pack -- --lang=cs [--pack]
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import type { ExtractedCorpusFile } from '../import/extract-translation-corpus.mts'

export interface ValidationIssue {
  readonly severity: 'error' | 'warning'
  readonly file: string
  readonly id: string
  readonly message: string
}

export interface ValidationReport {
  readonly ok: boolean
  readonly locale: string
  readonly checkedFiles: number
  readonly checkedEntries: number
  readonly errors: readonly ValidationIssue[]
  readonly warnings: readonly ValidationIssue[]
  readonly packedFiles: number
  readonly skippedUnchanged: number
}

const PLACEHOLDER_RE = /@[a-z0-9_]+@|%[-+0-9.]*[sdifux]|%\d+\$[sdifux]|\{\d+\}/gi

export function extractPlaceholders(text: string): string[] {
  const matches = text.match(PLACEHOLDER_RE)
  return matches ? [...matches].sort() : []
}

async function collectJsonFiles(rootDir: string, cur = rootDir): Promise<string[]> {
  let entries
  try {
    entries = await readdir(cur, { withFileTypes: true })
  } catch {
    return []
  }
  const out: string[] = []
  for (const e of entries) {
    const full = path.join(cur, e.name)
    if (e.isDirectory()) out.push(...(await collectJsonFiles(rootDir, full)))
    else if (e.isFile() && e.name.endsWith('.json')) out.push(full)
  }
  return out
}

async function writeIfChanged(filePath: string, content: string): Promise<boolean> {
  const next = Buffer.from(content, 'utf8')
  try {
    const prev = await readFile(filePath)
    if (Buffer.compare(prev, next) === 0) return false
  } catch {
    // New file
  }
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, next)
  return true
}

export function validateTranslatedBatch(
  source: ExtractedCorpusFile,
  translated: ExtractedCorpusFile,
  fileLabel: string,
): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const srcByKey = new Map<string, { text: string; femaleText?: string }>()
  for (const entry of source.entries) {
    srcByKey.set(`${entry.id}::${entry.field}`, {
      text: entry.text,
      ...(entry.femaleText ? { femaleText: entry.femaleText } : {}),
    })
  }

  for (const entry of translated.entries) {
    const key = `${entry.id}::${entry.field}`
    const orig = srcByKey.get(key)
    if (!orig) {
      issues.push({ severity: 'error', file: fileLabel, id: entry.id, message: `Unknown entry ${key} not in source` })
      continue
    }
    if (entry.text.includes('\uFFFD') || entry.femaleText?.includes('\uFFFD')) {
      issues.push({ severity: 'error', file: fileLabel, id: entry.id, message: 'Contains U+FFFD replacement character' })
    }
    if (orig.text.trim() && !entry.text.trim()) {
      issues.push({ severity: 'error', file: fileLabel, id: entry.id, message: 'Empty translation for non-empty source' })
    }
    const srcTokens = extractPlaceholders(orig.text)
    const dstTokens = extractPlaceholders(entry.text)
    if (srcTokens.join('|') !== dstTokens.join('|')) {
      issues.push({
        severity: 'error',
        file: fileLabel,
        id: entry.id,
        message: `Placeholder mismatch: expected [${srcTokens.join(', ')}], got [${dstTokens.join(', ')}]`,
      })
    }
    if (orig.femaleText) {
      if (!entry.femaleText || !entry.femaleText.trim()) {
        issues.push({
          severity: 'warning',
          file: fileLabel,
          id: entry.id,
          message: 'Missing femaleText translation for gendered NPC line',
        })
      } else {
        const srcFTokens = extractPlaceholders(orig.femaleText)
        const dstFTokens = extractPlaceholders(entry.femaleText)
        if (srcFTokens.join('|') !== dstFTokens.join('|')) {
          issues.push({
            severity: 'error',
            file: fileLabel,
            id: entry.id,
            message: `femaleText placeholder mismatch: expected [${srcFTokens.join(', ')}], got [${dstFTokens.join(', ')}]`,
          })
        }
      }
    }
    if (orig.text.length >= 6 && orig.text.length <= 40 && entry.text.length > orig.text.length * 2.5) {
      issues.push({
        severity: 'warning',
        file: fileLabel,
        id: entry.id,
        message: `Short UI string expanded >2.5x (${orig.text.length} -> ${entry.text.length} chars)`,
      })
    }
  }
  return issues
}

function compileOverlayPayload(batch: ExtractedCorpusFile, locale: string): string {
  if (batch.kind === 'dialogue') {
    const lines: Record<string, { readonly text: string; readonly femaleText?: string }> = {}
    for (const e of batch.entries) {
      lines[e.id] = e.femaleText ? { text: e.text, femaleText: e.femaleText } : { text: e.text }
    }
    return (
      JSON.stringify(
        {
          format: 'openarcanum-dialogue-locale',
          version: 1,
          locale,
          sourceEntry: batch.targetRelPath,
          lines,
        },
        null,
        2,
      ) + '\n'
    )
  }
  if (batch.kind === 'mes-catalog') {
    const entries: Record<string, string> = {}
    for (const e of batch.entries) entries[e.id] = e.text
    return JSON.stringify({ entries }, null, 2) + '\n'
  }
  const byId = new Map<string, Record<string, string>>()
  for (const e of batch.entries) {
    let row = byId.get(e.id)
    if (!row) {
      row = { id: e.id }
      byId.set(e.id, row)
    }
    row[e.field] = e.text
  }
  const rootKey = batch.rootKey ?? 'entries'
  return JSON.stringify({ [rootKey]: [...byId.values()] }, null, 2) + '\n'
}

export async function validateAndPackLocale(options: {
  readonly locale: string
  readonly workspaceDir: string
  readonly moduleDir: string
  readonly pack?: boolean
}): Promise<ValidationReport> {
  const locale = options.locale.trim().toLowerCase()
  const sourceRoot = path.join(path.resolve(options.workspaceDir), 'source')
  const translatedRoot = path.join(path.resolve(options.workspaceDir), 'translated', locale)
  const localeOutRoot = path.join(path.resolve(options.moduleDir), 'locales', locale)

  const translatedFiles = await collectJsonFiles(translatedRoot)
  const errors: ValidationIssue[] = []
  const warnings: ValidationIssue[] = []
  let checkedFiles = 0
  let checkedEntries = 0
  let packedFiles = 0
  let skippedUnchanged = 0

  for (const absPath of translatedFiles) {
    const rel = path.relative(translatedRoot, absPath)
    const srcPath = path.join(sourceRoot, rel)
    let sourceBatch: ExtractedCorpusFile
    let translatedBatch: ExtractedCorpusFile
    try {
      sourceBatch = JSON.parse(await readFile(srcPath, 'utf8')) as ExtractedCorpusFile
    } catch {
      errors.push({ severity: 'error', file: rel, id: '*', message: 'Matching source batch file not found' })
      continue
    }
    try {
      translatedBatch = JSON.parse(await readFile(absPath, 'utf8')) as ExtractedCorpusFile
    } catch (err) {
      errors.push({
        severity: 'error',
        file: rel,
        id: '*',
        message: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
      })
      continue
    }

    const fileIssues = validateTranslatedBatch(sourceBatch, translatedBatch, rel)
    for (const issue of fileIssues) {
      if (issue.severity === 'error') errors.push(issue)
      else warnings.push(issue)
    }
    checkedFiles++
    checkedEntries += translatedBatch.entries.length

    if (options.pack && !fileIssues.some(i => i.severity === 'error')) {
      const targetOut = path.join(localeOutRoot, translatedBatch.targetRelPath)
      const payload = compileOverlayPayload(translatedBatch, locale)
      if (await writeIfChanged(targetOut, payload)) packedFiles++
      else skippedUnchanged++
    }
  }

  return {
    ok: errors.length === 0,
    locale,
    checkedFiles,
    checkedEntries,
    errors,
    warnings,
    packedFiles,
    skippedUnchanged,
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      lang: { type: 'string' },
      workspace: { type: 'string', default: 'local-data/i18n-workspace' },
      module: { type: 'string', default: 'local-data/modules/arcanum-1074' },
      pack: { type: 'boolean', default: false },
    },
  })
  if (!values.lang) {
    console.error('Usage: npm run validate:locale-pack -- --lang=cs|de|fr|pl [--workspace=...] [--module=...] [--pack]')
    process.exit(1)
  }
  validateAndPackLocale({
    locale: values.lang,
    workspaceDir: values.workspace ?? 'local-data/i18n-workspace',
    moduleDir: values.module ?? 'local-data/modules/arcanum-1074',
    pack: Boolean(values.pack),
  })
    .then(report => {
      console.info(JSON.stringify(report, null, 2))
      if (!report.ok) process.exitCode = 1
    })
    .catch(err => {
      console.error(`Validation failed: ${err instanceof Error ? err.message : String(err)}`)
      process.exitCode = 1
    })
}
