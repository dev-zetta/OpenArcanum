// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Tiered Translation Corpus Extractor (`extract-translation-corpus.mts`)
 *
 * Extracts player-facing English text from the user's local converted Arcanum
 * assets (`local-data/mes/`, `local-data/mes-catalog/`, and
 * `local-data/modules/arcanum-1074/archives/arcanum-dialogue.oamod`) into
 * clean, text-only, chunked translation batches under `local-data/i18n-workspace/`
 * alongside locked lore glossaries for Czech (cs), German (de), French (fr),
 * and Polish (pl).
 *
 * Never commits retail prose to Git — all extracted files live under ignored
 * `local-data/i18n-workspace/`.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { OamodArchiveReader } from '../../@openarcanum/agate/src/shared/modules/OamodArchive.ts'
import { LOCALE_GLOSSARIES, TARGET_TRANSLATION_LOCALES } from '../i18n/glossaries.mts'

export type TranslationTier = 'tier1' | 'tier2' | 'tier3'

export interface ExtractedTextEntry {
  readonly id: string
  readonly field: string
  readonly text: string
  readonly femaleText?: string
  readonly kind?: 'npc' | 'pc'
  readonly iq?: number
}

export interface ExtractedCorpusFile {
  readonly format: 'openarcanum-translation-batch'
  readonly version: 1
  readonly tier: TranslationTier
  readonly kind: 'mes-table' | 'mes-catalog' | 'dialogue'
  /** Runtime asset-relative path under `locales/<lang>/` (e.g. `mes/Arcanum/GameQuestLog.json`). */
  readonly targetRelPath: string
  readonly rootKey?: string
  readonly entries: readonly ExtractedTextEntry[]
}

interface MesSourceSpec {
  readonly tier: TranslationTier
  readonly kind: 'mes-table' | 'mes-catalog'
  readonly sourceRelPath: string
  readonly targetRelPath: string
  readonly rootKey?: string
  readonly fields: readonly string[]
}

const MES_CORPUS_SPECS: readonly MesSourceSpec[] = [
  // Tier 1: Core RPG & UI tables (highest immediate player visibility)
  { tier: 'tier1', kind: 'mes-table', sourceRelPath: 'mes/Spell.json', targetRelPath: 'mes/Spell.json', rootKey: 'Spell', fields: ['name', 'description'] },
  { tier: 'tier1', kind: 'mes-table', sourceRelPath: 'mes/SpellCollege.json', targetRelPath: 'mes/SpellCollege.json', rootKey: 'SpellCollege', fields: ['name', 'description'] },
  { tier: 'tier1', kind: 'mes-table', sourceRelPath: 'mes/Discipline.json', targetRelPath: 'mes/Discipline.json', rootKey: 'Discipline', fields: ['name', 'description'] },
  { tier: 'tier1', kind: 'mes-table', sourceRelPath: 'mes/DisciplineLevel.json', targetRelPath: 'mes/DisciplineLevel.json', rootKey: 'DisciplineLevel', fields: ['name', 'description'] },
  { tier: 'tier1', kind: 'mes-table', sourceRelPath: 'mes/Skill.json', targetRelPath: 'mes/Skill.json', rootKey: 'Skill', fields: ['name', 'description'] },
  { tier: 'tier1', kind: 'mes-table', sourceRelPath: 'mes/SkillLevel.json', targetRelPath: 'mes/SkillLevel.json', rootKey: 'SkillLevel', fields: ['name', 'description'] },
  { tier: 'tier1', kind: 'mes-table', sourceRelPath: 'mes/GameBackground.json', targetRelPath: 'mes/GameBackground.json', rootKey: 'GameBackground', fields: ['text'] },
  { tier: 'tier1', kind: 'mes-table', sourceRelPath: 'mes/Faction.json', targetRelPath: 'mes/Faction.json', rootKey: 'Faction', fields: ['name', 'description'] },
  { tier: 'tier1', kind: 'mes-table', sourceRelPath: 'mes/ItemEffectDescription.json', targetRelPath: 'mes/ItemEffectDescription.json', rootKey: 'ItemEffectDescription', fields: ['text', 'description'] },
  { tier: 'tier1', kind: 'mes-catalog', sourceRelPath: 'mes-catalog/mes/combat.json', targetRelPath: 'mes-catalog/mes/combat.json', fields: ['text'] },
  { tier: 'tier1', kind: 'mes-catalog', sourceRelPath: 'mes-catalog/mes/follower_ui.json', targetRelPath: 'mes-catalog/mes/follower_ui.json', fields: ['text'] },
  { tier: 'tier1', kind: 'mes-catalog', sourceRelPath: 'mes-catalog/mes/fate_ui.json', targetRelPath: 'mes-catalog/mes/fate_ui.json', fields: ['text'] },
  { tier: 'tier1', kind: 'mes-catalog', sourceRelPath: 'mes-catalog/mes/description.json', targetRelPath: 'mes-catalog/mes/description.json', fields: ['text'] },
  // Tier 2: Quests, reputations, blessings/curses, story states, and rumors
  { tier: 'tier2', kind: 'mes-table', sourceRelPath: 'mes/Arcanum/GameQuestLog.json', targetRelPath: 'mes/Arcanum/GameQuestLog.json', rootKey: 'GameQuestLog', fields: ['text'] },
  { tier: 'tier2', kind: 'mes-table', sourceRelPath: 'mes/Arcanum/GameQuestLogDumb.json', targetRelPath: 'mes/Arcanum/GameQuestLogDumb.json', rootKey: 'GameQuestLogDumb', fields: ['text'] },
  { tier: 'tier2', kind: 'mes-table', sourceRelPath: 'mes/Arcanum/GameReputationLog.json', targetRelPath: 'mes/Arcanum/GameReputationLog.json', rootKey: 'GameReputationLog', fields: ['text'] },
  { tier: 'tier2', kind: 'mes-table', sourceRelPath: 'mes/Arcanum/GameBless.json', targetRelPath: 'mes/Arcanum/GameBless.json', rootKey: 'GameBless', fields: ['log', 'message'] },
  { tier: 'tier2', kind: 'mes-table', sourceRelPath: 'mes/Arcanum/GameCurse.json', targetRelPath: 'mes/Arcanum/GameCurse.json', rootKey: 'GameCurse', fields: ['log', 'message'] },
  { tier: 'tier2', kind: 'mes-table', sourceRelPath: 'mes/Arcanum/StoryState.json', targetRelPath: 'mes/Arcanum/StoryState.json', rootKey: 'StoryState', fields: ['text'] },
  { tier: 'tier2', kind: 'mes-catalog', sourceRelPath: 'mes-catalog/mes/game_rd_npc_m2m.json', targetRelPath: 'mes-catalog/mes/game_rd_npc_m2m.json', fields: ['text'] },
  { tier: 'tier2', kind: 'mes-catalog', sourceRelPath: 'mes-catalog/mes/game_rp_npc_m2m.json', targetRelPath: 'mes-catalog/mes/game_rp_npc_m2m.json', fields: ['text'] },
  { tier: 'tier2', kind: 'mes-catalog', sourceRelPath: 'mes-catalog/mes/gd_npc_m2m.json', targetRelPath: 'mes-catalog/mes/gd_npc_m2m.json', fields: ['text'] },
  // Tier 3: Books, notes, telegrams, newspapers, and ending slides
  { tier: 'tier3', kind: 'mes-table', sourceRelPath: 'mes/Arcanum/GameBook.json', targetRelPath: 'mes/Arcanum/GameBook.json', rootKey: 'GameBook', fields: ['text'] },
  { tier: 'tier3', kind: 'mes-table', sourceRelPath: 'mes/Arcanum/GameNote.json', targetRelPath: 'mes/Arcanum/GameNote.json', rootKey: 'GameNote', fields: ['paragraph'] },
  { tier: 'tier3', kind: 'mes-table', sourceRelPath: 'mes/Arcanum/GameTelegram.json', targetRelPath: 'mes/Arcanum/GameTelegram.json', rootKey: 'GameTelegram', fields: ['text'] },
  { tier: 'tier3', kind: 'mes-catalog', sourceRelPath: 'mes-catalog/mes/gamenewspaper.json', targetRelPath: 'mes-catalog/mes/gamenewspaper.json', fields: ['text'] },
  { tier: 'tier3', kind: 'mes-catalog', sourceRelPath: 'mes-catalog/rules/slide.json', targetRelPath: 'mes-catalog/rules/slide.json', fields: ['text'] },
]

/** Early-game Crash Site & Shrouded Hills dialogues prioritized into Tier 2. */
const TIER2_DIALOGUE_KEYWORDS = [
  'virgil',
  'radcliffe',
  'arbalah',
  'sogg',
  'ristezze',
  'roberts',
  'jongle',
  'owens',
  'gaylin',
  'lloyd',
  'lukan',
  'bessie',
  'jacob',
  'percival',
  'bates',
]

function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

async function writeIfChanged(filePath: string, content: string): Promise<boolean> {
  const next = Buffer.from(content, 'utf8')
  try {
    const prev = await readFile(filePath)
    if (Buffer.compare(prev, next) === 0) return false
  } catch {
    // Missing file
  }
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, next)
  return true
}

function classifyDialogueTier(entryPath: string): TranslationTier {
  const lower = entryPath.toLowerCase()
  return TIER2_DIALOGUE_KEYWORDS.some(k => lower.includes(k)) ? 'tier2' : 'tier3'
}

export async function extractTranslationCorpus(options: {
  readonly dataRoot: string
  readonly moduleDir: string
  readonly outDir: string
}): Promise<{
  readonly outDir: string
  readonly locales: readonly string[]
  readonly tiers: Record<TranslationTier, { files: number; entries: number; words: number }>
  readonly writtenFiles: number
  readonly skippedUnchanged: number
}> {
  const dataRoot = path.resolve(options.dataRoot)
  const moduleDir = path.resolve(options.moduleDir)
  const outDir = path.resolve(options.outDir)

  const tiers: Record<TranslationTier, { files: number; entries: number; words: number }> = {
    tier1: { files: 0, entries: 0, words: 0 },
    tier2: { files: 0, entries: 0, words: 0 },
    tier3: { files: 0, entries: 0, words: 0 },
  }
  let writtenFiles = 0
  let skippedUnchanged = 0

  const recordWrite = async (relOutPath: string, data: unknown) => {
    const full = path.join(outDir, relOutPath)
    const changed = await writeIfChanged(full, JSON.stringify(data, null, 2) + '\n')
    if (changed) writtenFiles++
    else skippedUnchanged++
  }

  // 1. Export locked glossaries for cs, de, fr, pl
  for (const code of TARGET_TRANSLATION_LOCALES) {
    await recordWrite(`glossaries/${code}.json`, LOCALE_GLOSSARIES[code])
  }

  // 2. Extract MES tables & catalogs
  for (const spec of MES_CORPUS_SPECS) {
    const abs = path.join(dataRoot, spec.sourceRelPath)
    let raw: unknown = null
    try {
      raw = JSON.parse(await readFile(abs, 'utf8'))
    } catch {
      continue
    }
    if (!raw || typeof raw !== 'object') continue
    const doc = raw as Record<string, unknown>
    const entries: ExtractedTextEntry[] = []

    if (spec.kind === 'mes-catalog') {
      const map = (doc.entries && typeof doc.entries === 'object' ? doc.entries : doc) as Record<string, unknown>
      for (const [id, val] of Object.entries(map)) {
        if (typeof val === 'string' && val.trim()) {
          entries.push({ id, field: 'text', text: val })
        }
      }
    } else if (spec.rootKey && Array.isArray(doc[spec.rootKey])) {
      for (const row of doc[spec.rootKey] as unknown[]) {
        if (!row || typeof row !== 'object') continue
        const rec = row as Record<string, unknown>
        const id = rec.id != null ? String(rec.id).trim() : ''
        if (!id) continue
        for (const field of spec.fields) {
          const val = rec[field]
          if (typeof val === 'string' && val.trim()) {
            entries.push({ id, field, text: val })
          }
        }
      }
    }

    if (entries.length === 0) continue
    const batch: ExtractedCorpusFile = {
      format: 'openarcanum-translation-batch',
      version: 1,
      tier: spec.tier,
      kind: spec.kind,
      targetRelPath: spec.targetRelPath,
      ...(spec.rootKey ? { rootKey: spec.rootKey } : {}),
      entries,
    }
    const safeName = spec.targetRelPath.replaceAll('/', '__')
    await recordWrite(`source/${spec.tier}/${safeName}`, batch)
    tiers[spec.tier].files++
    tiers[spec.tier].entries += entries.length
    for (const e of entries) tiers[spec.tier].words += countWords(e.text)
  }

  // 3. Extract dialogues from arcanum-dialogue.oamod
  const dlgArchive = path.join(moduleDir, 'archives', 'arcanum-dialogue.oamod')
  let reader: OamodArchiveReader | null = null
  try {
    reader = OamodArchiveReader.openSync(dlgArchive)
    const recordsList = reader.searchPrefix('dialogue/', { extension: '.json', limit: reader.entryCount + 1 })
    for (const entry of recordsList) {
      if (entry.path === 'dialogue/index.json') {
        continue
      }
      const bytes = reader.readRecordBytesSync(entry.index)
      let parsed: unknown = null
      try {
        parsed = JSON.parse(bytes.toString('utf8'))
      } catch {
        continue
      }
      if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as { records?: unknown }).records)) {
        continue
      }
      const records = (parsed as { records: unknown[] }).records
      const entries: ExtractedTextEntry[] = []
      for (const rec of records) {
        if (!rec || typeof rec !== 'object') continue
        const r = rec as Record<string, unknown>
        if (typeof r.id !== 'number' || typeof r.text !== 'string') continue
        const text = r.text
        const femaleText = typeof r.femaleText === 'string' && r.femaleText.trim() ? r.femaleText : undefined
        if (!text.trim() && !femaleText) continue
        entries.push({
          id: String(r.id),
          field: 'text',
          text,
          ...(femaleText ? { femaleText } : {}),
          ...(r.kind === 'npc' || r.kind === 'pc' ? { kind: r.kind } : {}),
          ...(typeof r.iq === 'number' ? { iq: r.iq } : {}),
        })
      }
      if (entries.length === 0) continue
      const tier = classifyDialogueTier(entry.path)
      const batch: ExtractedCorpusFile = {
        format: 'openarcanum-translation-batch',
        version: 1,
        tier,
        kind: 'dialogue',
        targetRelPath: entry.path,
        entries,
      }
      const safeName = entry.path.replaceAll('/', '__')
      await recordWrite(`source/${tier}/${safeName}`, batch)
      tiers[tier].files++
      tiers[tier].entries += entries.length
      for (const e of entries) {
        tiers[tier].words += countWords(e.text)
        if (e.femaleText && e.femaleText !== e.text) {
          tiers[tier].words += countWords(e.femaleText)
        }
      }
    }
  } finally {
    reader?.close()
  }

  const summary = {
    outDir,
    locales: TARGET_TRANSLATION_LOCALES,
    tiers,
    writtenFiles,
    skippedUnchanged,
  }
  await recordWrite('manifest.json', {
    format: 'openarcanum-translation-corpus',
    version: 1,
    locales: TARGET_TRANSLATION_LOCALES,
    tiers,
  })
  return summary
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      data: { type: 'string', default: 'local-data' },
      module: { type: 'string', default: 'local-data/modules/arcanum-1074' },
      out: { type: 'string', default: 'local-data/i18n-workspace' },
    },
  })
  extractTranslationCorpus({
    dataRoot: values.data ?? 'local-data',
    moduleDir: values.module ?? 'local-data/modules/arcanum-1074',
    outDir: values.out ?? 'local-data/i18n-workspace',
  })
    .then(summary => console.info(JSON.stringify(summary, null, 2)))
    .catch(err => {
      console.error(`Corpus extraction failed: ${err instanceof Error ? err.message : String(err)}`)
      process.exitCode = 1
    })
}
