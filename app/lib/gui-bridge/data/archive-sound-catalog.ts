// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Dynamic Retail Sound-Routing Catalog (`mes-catalog/sound/snd_*.json` + `sound/audio-manifest.json`).
 *
 * Bridges all 711 converted `.opus` sound effects and all 6 retail sound tables into live gameplay:
 *  - `snd_critter.json` (`460` entries / `279` unique creature alert, agitated, attack, hit, and dying sounds)
 *  - `snd_spell.json` (`882` entries / `216` per-spell cast, projectile, and impact sounds across all 80 spells)
 *  - `snd_melee.json` (`75` material-specific melee impacts: punch, flesh/metal/stone/wood, critical hits)
 *  - `snd_item.json` (`106` weapon swing, bow, firearm, reload, and item activation sounds)
 *  - `snd_interface.json` (`29` UI clicks, bless, curse, poison, level-up, and book sounds)
 *  - `snd_misc.json` (`126` wooden/metal chests, barrels, doors, locks, and world-object sounds)
 */

export type CritterSoundEvent = 'die' | 'attack' | 'hit' | 'alert' | 'agitated'
export type SpellSoundPhase = 'cast' | 'projectile' | 'impact'

export interface LoadedArchiveSoundCatalog {
  readonly loaded: boolean
  readonly availableSfxByStem: ReadonlyMap<string, string>
  readonly critterById: Readonly<Record<string, string>>
  readonly spellById: Readonly<Record<string, string>>
  readonly meleeById: Readonly<Record<string, string>>
  readonly itemById: Readonly<Record<string, string>>
  readonly interfaceById: Readonly<Record<string, string>>
  readonly miscById: Readonly<Record<string, string>>
}

const EMPTY_SOUND_CATALOG: LoadedArchiveSoundCatalog = Object.freeze({
  loaded: false,
  availableSfxByStem: new Map<string, string>(),
  critterById: {},
  spellById: {},
  meleeById: {},
  itemById: {},
  interfaceById: {},
  miscById: {},
})

let cachedSoundCatalogPromise: Promise<LoadedArchiveSoundCatalog> | null = null
let cachedSoundCatalogSync: LoadedArchiveSoundCatalog = EMPTY_SOUND_CATALOG

function normalizeWavToStem(rawFile: string): string {
  // Handle Troika typos in snd_critter.mes such as `human_male_alerted..wav` and `araya_die.wavv`
  return rawFile
    .trim()
    .replace(/\\/g, '/')
    .split('/')
    .pop()!
    .toLowerCase()
    .replace(/\.+(?:wavv?|snd|mp3|opus)$/i, '')
}

async function fetchMesEntriesSafe(url: string): Promise<Record<string, string>> {
  try {
    const res = await fetch(url)
    if (!res.ok) return {}
    const doc = (await res.json()) as { entries?: Record<string, unknown> }
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(doc.entries ?? {})) {
      if (typeof v === 'string' && v.trim()) {
        out[k] = v.trim()
      }
    }
    return out
  } catch {
    return {}
  }
}

export function getLoadedArchiveSoundCatalogSync(): LoadedArchiveSoundCatalog {
  return cachedSoundCatalogSync
}

export function registerArchiveSoundCatalogForTest(catalog: LoadedArchiveSoundCatalog): void {
  cachedSoundCatalogSync = catalog
}

export function loadArchiveSoundCatalog(): Promise<LoadedArchiveSoundCatalog> {
  if (cachedSoundCatalogPromise) return cachedSoundCatalogPromise
  if (typeof fetch !== 'function') {
    cachedSoundCatalogPromise = Promise.resolve(EMPTY_SOUND_CATALOG)
    return cachedSoundCatalogPromise
  }

  cachedSoundCatalogPromise = (async () => {
    const [audioManifestDoc, critterById, spellById, meleeById, itemById, interfaceById, miscById] = await Promise.all([
      fetch('asset://sound/audio-manifest.json')
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null) as Promise<{
        entries?: readonly { category?: string; outputFile?: string }[]
      } | null>,
      fetchMesEntriesSafe('asset://mes-catalog/sound/snd_critter.json'),
      fetchMesEntriesSafe('asset://mes-catalog/sound/snd_spell.json'),
      fetchMesEntriesSafe('asset://mes-catalog/sound/snd_melee.json'),
      fetchMesEntriesSafe('asset://mes-catalog/sound/snd_item.json'),
      fetchMesEntriesSafe('asset://mes-catalog/sound/snd_interface.json'),
      fetchMesEntriesSafe('asset://mes-catalog/sound/snd_misc.json'),
    ])

    const availableSfxByStem = new Map<string, string>()
    for (const entry of audioManifestDoc?.entries ?? []) {
      if (!entry.outputFile || (entry.category !== 'sfx' && !entry.outputFile.startsWith('sfx/') && !entry.outputFile.startsWith('ambient/'))) {
        continue
      }
      const url = `asset://sound/${entry.outputFile}`
      const baseStem = normalizeWavToStem(entry.outputFile)
      if (baseStem && !availableSfxByStem.has(baseStem)) {
        availableSfxByStem.set(baseStem, url)
      }
      // Also index stripped single-dot stem for `human_male_alerted..opus` -> `human_male_alerted`
      const cleanDots = baseStem.replace(/\.+$/g, '')
      if (cleanDots && !availableSfxByStem.has(cleanDots)) {
        availableSfxByStem.set(cleanDots, url)
      }
    }

    const loaded =
      availableSfxByStem.size > 0 ||
      Object.keys(critterById).length > 0 ||
      Object.keys(spellById).length > 0
    const built: LoadedArchiveSoundCatalog = Object.freeze({
      loaded,
      availableSfxByStem,
      critterById,
      spellById,
      meleeById,
      itemById,
      interfaceById,
      miscById,
    })
    cachedSoundCatalogSync = built
    return built
  })()

  return cachedSoundCatalogPromise
}

export function resolveSfxUrlByFilenameOrStem(
  rawFilenameOrStem: string,
  catalog: LoadedArchiveSoundCatalog = cachedSoundCatalogSync,
): string | undefined {
  if (!rawFilenameOrStem) return undefined
  const stem = normalizeWavToStem(rawFilenameOrStem).replace(/\.+$/g, '')
  if (!stem) return undefined
  return catalog.availableSfxByStem.get(stem)
}

const CRITTER_NAME_STEM_ALIASES: readonly (readonly [RegExp, readonly string[]])[] = [
  [/ailing\s*wolf/i, ['ailing_wolf', 'ailingwolf', 'wolf']],
  [/wolf|dire\s*wolf|timber\s*wolf|hellhound/i, ['wolf', 'ailing_wolf', 'ailingwolf']],
  [/kite|goblin/i, ['kite', 'goblin']],
  [/skeleton|lich|undead\s*warrior/i, ['skeleton']],
  [/zombie|ghoul|putrid|mummy/i, ['zombie', 'ghoul']],
  [/rat|rodent/i, ['rat']],
  [/spider|arachnid|widow/i, ['spider']],
  [/bear|grizzly/i, ['bear']],
  [/boar|pig/i, ['boar']],
  [/ape|gorilla|vorpal\s*bunny/i, ['ape']],
  [/automaton|mechanized|arachnid|medical\s*arachnid|clockwork/i, ['automaton', 'golem', 'attack_golum']],
  [/ore\s*golem|stone\s*golem|seething\s*mass|golem/i, ['attack_golum', 'golem', 'earth']],
  [/fire\s*elemental/i, ['fire', 'fire_elemental']],
  [/air\s*elemental/i, ['air']],
  [/water\s*elemental/i, ['water']],
  [/earth\s*elemental/i, ['earth']],
  [/demon|hellgate|familiar/i, ['ape_demon', 'demon']],
  [/ogre/i, ['ogre', 'half_ogre']],
  [/orc/i, ['orc', 'half_orc']],
  [/woman|lady|madam|female|sister|queen|princess|widow|girl|clarisse|victoria|raven|magnus/i, ['human_female', 'human_male']],
]

const EVENT_SUFFIX_CANDIDATES: Readonly<Record<CritterSoundEvent, readonly string[]>> = Object.freeze({
  die: ['die', 'dying', 'dyinggruesome'],
  attack: ['attack', 'attacking', 'attack1', 'attack2'],
  hit: ['hit', 'criticalhit', 'criticallyhit'],
  alert: ['alert', 'alerted'],
  agitated: ['agitated', 'fidget', 'fidgeting'],
})

/**
 * Resolves a `sfx:raw:<stem>` sound cue for any creature across all 711 converted `.opus` SFX!
 */
export function resolveArchiveCreatureSfxCue(
  creatureName: string,
  event: CritterSoundEvent = 'die',
  catalog: LoadedArchiveSoundCatalog = cachedSoundCatalogSync,
): string | null {
  const lower = creatureName.trim().toLowerCase()
  if (!lower) return null

  const candidatePrefixes: string[] = []
  // Direct snake_case of creature name first (e.g. `seething_mass`, `ailing_wolf`, `medical_arachnid`)
  const directSnake = lower.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  if (directSnake) {
    candidatePrefixes.push(directSnake, directSnake.replace(/_/g, ''))
  }
  for (const [pattern, stems] of CRITTER_NAME_STEM_ALIASES) {
    if (pattern.test(lower)) {
      for (const s of stems) {
        if (!candidatePrefixes.includes(s)) candidatePrefixes.push(s)
      }
    }
  }
  // Default humanoid fallback
  if (!candidatePrefixes.includes('human_male')) candidatePrefixes.push('human_male')

  const suffixes = EVENT_SUFFIX_CANDIDATES[event]
  for (const prefix of candidatePrefixes) {
    for (const suffix of suffixes) {
      for (const candidate of [`${prefix}_${suffix}`, `${prefix}${suffix}`]) {
        if (catalog.availableSfxByStem.has(candidate)) {
          return `sfx:raw:${candidate}`
        }
      }
    }
  }
  return null
}

// Arcanum college ordering in `snd_spell.mes`:
// 9000=Conveyance, 10000=Divination, 11000=Air, 12000=Earth, 13000=Fire, 14000=Water,
// 15000=Force, 16000=Mental, 17000=Meta, 18000=Morph, 19000=Nature, 20000=NecroEvil,
// 21000=NecroGood, 22000=Phantasm, 23000=Summoning, 24000=Temporal
/**
 * Resolves exact per-spell cast (`+0`/`+5`), projectile (`+4`), or impact (`+5`) `.opus` SFX
 * from `mes-catalog/sound/snd_spell.json` for spell IDs `1..80` (0-indexed `0..79`).
 */
export function resolveArchiveSpellSfxCue(
  spellIdOneBased: number,
  phase: SpellSoundPhase = 'cast',
  catalog: LoadedArchiveSoundCatalog = cachedSoundCatalogSync,
): string | null {
  if (!Number.isFinite(spellIdOneBased) || spellIdOneBased < 1 || spellIdOneBased > 80) return null
  const idx0 = Math.trunc(spellIdOneBased) - 1
  const collegeIdx = Math.floor(idx0 / 5) // 0..15
  const tierOneBased = (idx0 % 5) + 1 // 1..5
  const baseId = 9000 + collegeIdx * 1000 + tierOneBased * 10
  const offsets =
    phase === 'projectile'
      ? [4, 5, 0, -tierOneBased * 10]
      : phase === 'impact'
        ? [5, 6, 0, -tierOneBased * 10]
        : [5, 0, 3, -tierOneBased * 10]

  for (const off of offsets) {
    const rawFile = catalog.spellById[String(baseId + off)]
    if (!rawFile) continue
    const stem = normalizeWavToStem(rawFile).replace(/\.+$/g, '')
    if (stem && (catalog.availableSfxByStem.size === 0 || catalog.availableSfxByStem.has(stem))) {
      return `sfx:raw:${stem}`
    }
  }
  return null
}

/**
 * Resolves material-aware melee impact `.opus` SFX from `mes-catalog/sound/snd_melee.json` (`7000..7074`).
 */
export function resolveArchiveMeleeSfxCue(
  options: {
    readonly unarmed?: boolean
    readonly targetMaterial?: 'flesh' | 'metal' | 'stone' | 'wood'
    readonly critical?: boolean
  },
  catalog: LoadedArchiveSoundCatalog = cachedSoundCatalogSync,
): string | null {
  // 7000..7002 = punch flesh, 7006..7008 = punch metal, 7009..7011 = punch stone, 7012..7014 = punch wood
  // Weapon vs material entries follow in snd_melee.json
  const targetMat = options.targetMaterial ?? 'flesh'
  let id = 7000
  if (options.unarmed) {
    id = targetMat === 'metal' ? 7006 : targetMat === 'stone' ? 7009 : targetMat === 'wood' ? 7012 : 7000
    if (options.critical) id += 2
  } else {
    const preferredStem =
      targetMat === 'metal'
        ? 'melee-metal-metal1'
        : targetMat === 'stone'
          ? 'melee-metal-stone1'
          : targetMat === 'wood'
            ? 'melee-metal-wood1'
            : 'melee-metal-flesh1'
    if (catalog.availableSfxByStem.has(preferredStem)) {
      return `sfx:raw:${preferredStem}`
    }
  }
  const rawFile = catalog.meleeById[String(id)]
  if (rawFile) {
    const stem = normalizeWavToStem(rawFile).replace(/\.+$/g, '')
    if (stem && (catalog.availableSfxByStem.size === 0 || catalog.availableSfxByStem.has(stem))) {
      return `sfx:raw:${stem}`
    }
  }
  return null
}

/**
 * Resolves container/portal open, close, or locked `.opus` SFX from `mes-catalog/sound/snd_misc.json`.
 */
export function resolveArchiveContainerSfxCue(
  objectName: string,
  action: 'open' | 'close' | 'locked',
  catalog: LoadedArchiveSoundCatalog = cachedSoundCatalogSync,
): string | null {
  const lower = objectName.toLowerCase()
  const isBarrel = /barrel|cask|keg/i.test(lower)
  const isMetal = /iron|steel|metal|safe|vault|machined|dwarven/i.test(lower)
  // snd_misc.json: 8000..8002 wooden chest, 8005..8007 metal chest, 8010..8012 wood barrel, 8020..8022 metal barrel
  const base = isBarrel ? (isMetal ? 8020 : 8010) : isMetal ? 8005 : 8000
  const off = action === 'close' ? 1 : action === 'locked' ? 2 : 0
  const rawFile = catalog.miscById[String(base + off)] ?? catalog.miscById[String(8000 + off)]
  if (!rawFile) return null
  const stem = normalizeWavToStem(rawFile).replace(/\.+$/g, '')
  if (stem && (catalog.availableSfxByStem.size === 0 || catalog.availableSfxByStem.has(stem))) {
    return `sfx:raw:${stem}`
  }
  return null
}
