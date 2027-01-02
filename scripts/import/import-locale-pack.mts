// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Community / Retail Translation Pack Importer (`import-locale-pack.mts`)
 *
 * Converts a folder of localized Arcanum `.mes` and `.dlg` files (e.g. a
 * Czech/Polish/German/French/Greek/Bulgarian translation patch) into sparse,
 * text-only UTF-8 JSON overlays under `<out>/locales/<lang>/` consumed at
 * runtime by `app/lib/locale-content-overlay.ts`.
 *
 * Usage:
 *   npm run import:locale-pack -- --lang=cs --source=/path/to/cs-patch --out=local-data/modules/arcanum-1074
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { parseMes, type LegacyTextEncoding } from '@openarcanum/original-formats/scripts/BinaryScript'
import {
  parseOriginalDialogue,
  type DialogueTextEncoding,
} from '../../@openarcanum/asset-converter/dist/src/scripts/OriginalDialogue.cjs'

export type LocalePackEncoding = DialogueTextEncoding

const DEFAULT_ENCODING_BY_LANG: Readonly<Record<string, LocalePackEncoding>> = {
  bg: 'windows-1251',
  cs: 'windows-1250',
  pl: 'windows-1250',
  sk: 'windows-1250',
  hu: 'windows-1250',
  hr: 'windows-1250',
  sl: 'windows-1250',
  ro: 'windows-1250',
  el: 'windows-1253',
  lt: 'windows-1257',
  lv: 'windows-1257',
  et: 'windows-1257',
}

/** Well-known retail `.mes` basenames mapped to the runtime `asset://mes/...` overlay paths. */
const WELL_KNOWN_MES_TARGETS: Readonly<Record<string, { readonly relPath: string; readonly rootKey: string; readonly textField: string }>> = {
  'gamequestlog.mes': { relPath: 'mes/Arcanum/GameQuestLog.json', rootKey: 'GameQuestLog', textField: 'text' },
  'gamequestlogdumb.mes': { relPath: 'mes/Arcanum/GameQuestLogDumb.json', rootKey: 'GameQuestLogDumb', textField: 'text' },
  'gamereplog.mes': { relPath: 'mes/Arcanum/GameReputationLog.json', rootKey: 'GameReputationLog', textField: 'text' },
  'gamebless.mes': { relPath: 'mes/Arcanum/GameBless.json', rootKey: 'GameBless', textField: 'log' },
  'gamecurse.mes': { relPath: 'mes/Arcanum/GameCurse.json', rootKey: 'GameCurse', textField: 'log' },
  'storystate.mes': { relPath: 'mes/Arcanum/StoryState.json', rootKey: 'StoryState', textField: 'text' },
  'gamebook.mes': { relPath: 'mes/Arcanum/GameBook.json', rootKey: 'GameBook', textField: 'text' },
  'gamenote.mes': { relPath: 'mes/Arcanum/GameNote.json', rootKey: 'GameNote', textField: 'paragraph' },
  'gametelegram.mes': { relPath: 'mes/Arcanum/GameTelegram.json', rootKey: 'GameTelegram', textField: 'text' },
  'spelllist.mes': { relPath: 'mes/Spell.json', rootKey: 'Spell', textField: 'name' },
  'backgrnd.mes': { relPath: 'mes/GameBackground.json', rootKey: 'GameBackground', textField: 'text' },
}

export function defaultEncodingForLocale(lang: string): LocalePackEncoding {
  return DEFAULT_ENCODING_BY_LANG[lang.trim().toLowerCase()] ?? 'windows-1252'
}

async function writeFileIfChanged(filePath: string, content: string): Promise<boolean> {
  const next = Buffer.from(content, 'utf8')
  try {
    const existing = await readFile(filePath)
    if (Buffer.compare(existing, next) === 0) return false
  } catch {
    // File does not exist yet
  }
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, next)
  return true
}

async function collectFilesRecursive(rootDir: string, currentDir = rootDir): Promise<string[]> {
  const entries = await readdir(currentDir, { withFileTypes: true })
  const out: string[] = []
  for (const entry of entries) {
    const full = path.join(currentDir, entry.name)
    if (entry.isDirectory()) {
      out.push(...(await collectFilesRecursive(rootDir, full)))
    } else if (entry.isFile()) {
      out.push(full)
    }
  }
  return out
}

function parseLenientDialogueLines(
  bytes: Uint8Array,
  encoding: LocalePackEncoding,
): Record<string, { readonly text: string; readonly femaleText?: string }> {
  const dec = new TextDecoder(encoding)
  const raw = dec.decode(bytes).replace(/^\uFEFF/, '')
  const lines: Record<string, { readonly text: string; readonly femaleText?: string }> = {}
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('//')) continue
    const fields = [...trimmed.matchAll(/\{([^{}]*)\}/g)].map(m => m[1] ?? '')
    if (fields.length < 3) continue
    const id = fields[0]!.trim()
    if (!/^\d+$/.test(id)) continue
    const text = fields[1]!
    const f2 = fields[2]!
    const isNpc = (fields[3] ?? '').trim() === ''
    lines[id] = isNpc && f2 ? { text, femaleText: f2 } : { text }
  }
  return lines
}

export interface ImportLocalePackOptions {
  readonly lang: string
  readonly sourceDir: string
  readonly outDir: string
  readonly encoding?: LocalePackEncoding
}

export interface ImportLocalePackSummary {
  readonly locale: string
  readonly encoding: LocalePackEncoding
  readonly outRoot: string
  readonly dialogueFiles: number
  readonly mesFiles: number
  readonly writtenFiles: number
  readonly skippedUnchanged: number
}

export async function importLocalePack(options: ImportLocalePackOptions): Promise<ImportLocalePackSummary> {
  const lang = options.lang.trim().toLowerCase()
  if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,4})?$/.test(lang)) {
    throw new Error(`Invalid locale code: ${options.lang}`)
  }
  const encoding: LocalePackEncoding = options.encoding ?? defaultEncodingForLocale(lang)
  const sourceRoot = path.resolve(options.sourceDir)
  const outRoot = path.join(path.resolve(options.outDir), 'locales', lang)
  const files = await collectFilesRecursive(sourceRoot)

  let dialogueFiles = 0
  let mesFiles = 0
  let writtenFiles = 0
  let skippedUnchanged = 0

  for (const absPath of files) {
    const relPosix = path.relative(sourceRoot, absPath).split(path.sep).join('/')
    const lower = relPosix.toLowerCase()
    const baseName = path.posix.basename(lower)

    if (lower.endsWith('.dlg')) {
      const bytes = await readFile(absPath)
      const stem = path.posix.basename(relPosix, path.posix.extname(relPosix)).toLowerCase()
      let lines: Record<string, { readonly text: string; readonly femaleText?: string }> = {}
      try {
        const parsed = parseOriginalDialogue(bytes, {
          sourceEntry: `dlg/${stem}.dlg`,
          sourceProfile: `locale-pack:${lang}`,
          encoding,
        })
        for (const rec of parsed.records) {
          if (rec.kind === 'npc' && rec.femaleText) {
            lines[String(rec.id)] = { text: rec.text, femaleText: rec.femaleText }
          } else {
            lines[String(rec.id)] = { text: rec.text }
          }
        }
      } catch {
        lines = parseLenientDialogueLines(bytes, encoding)
      }
      if (Object.keys(lines).length === 0) continue
      const outPath = path.join(outRoot, 'dialogue', `${stem}.json`)
      const payload = JSON.stringify(
        {
          format: 'openarcanum-dialogue-locale',
          version: 1,
          locale: lang,
          sourceEntry: relPosix,
          lines,
        },
        null,
        2,
      ) + '\n'
      if (await writeFileIfChanged(outPath, payload)) writtenFiles++
      else skippedUnchanged++
      dialogueFiles++
    } else if (lower.endsWith('.mes')) {
      const bytes = await readFile(absPath)
      const records = parseMes(bytes, encoding as LegacyTextEncoding)
      if (records.length === 0) continue
      const entries: Record<string, string> = {}
      for (const rec of records) {
        entries[String(rec.id)] = rec.text
      }
      const wellKnown = WELL_KNOWN_MES_TARGETS[baseName]
      if (wellKnown) {
        const rows = records.map(r => ({ id: String(r.id), [wellKnown.textField]: r.text }))
        const outPath = path.join(outRoot, wellKnown.relPath)
        const payload = JSON.stringify({ [wellKnown.rootKey]: rows }, null, 2) + '\n'
        if (await writeFileIfChanged(outPath, payload)) writtenFiles++
        else skippedUnchanged++
      }
      // Also emit mes-catalog mirror (`mes-catalog/<dir>/<stem>.json`)
      const noExt = lower.slice(0, -4).replace(/^(?:data\/)?/, '')
      const catalogRel = noExt.includes('/') ? noExt : `mes/${noExt}`
      const catalogOut = path.join(outRoot, 'mes-catalog', `${catalogRel}.json`)
      const catalogPayload = JSON.stringify({ entries }, null, 2) + '\n'
      if (await writeFileIfChanged(catalogOut, catalogPayload)) writtenFiles++
      else skippedUnchanged++
      mesFiles++
    }
  }

  const manifestPath = path.join(outRoot, 'manifest.json')
  const manifestPayload =
    JSON.stringify(
      {
        format: 'openarcanum-locale-pack',
        version: 1,
        locale: lang,
        encoding,
        dialogueFiles,
        mesFiles,
      },
      null,
      2,
    ) + '\n'
  if (await writeFileIfChanged(manifestPath, manifestPayload)) writtenFiles++
  else skippedUnchanged++

  return {
    locale: lang,
    encoding,
    outRoot,
    dialogueFiles,
    mesFiles,
    writtenFiles,
    skippedUnchanged,
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      lang: { type: 'string' },
      source: { type: 'string' },
      out: { type: 'string', default: 'local-data/modules/arcanum-1074' },
      encoding: { type: 'string' },
    },
  })
  if (!values.lang || !values.source) {
    console.error('Usage: npm run import:locale-pack -- --lang=<code> --source=<patch-dir> [--out=<module-dir>] [--encoding=<codepage>]')
    process.exit(1)
  }
  importLocalePack({
    lang: values.lang,
    sourceDir: values.source,
    outDir: values.out ?? 'local-data/modules/arcanum-1074',
    ...(values.encoding ? { encoding: values.encoding as LocalePackEncoding } : {}),
  })
    .then(summary => console.info(JSON.stringify(summary, null, 2)))
    .catch(err => {
      console.error(`Locale pack import failed: ${err instanceof Error ? err.message : String(err)}`)
      process.exitCode = 1
    })
}
