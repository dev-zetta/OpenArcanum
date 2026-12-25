// SPDX-License-Identifier: GPL-3.0-or-later

type DynamicCreatureSfxResolver = (
  creatureName: string,
  event: 'die' | 'attack' | 'hit' | 'alert' | 'agitated',
) => string | null
let dynamicCreatureSfxResolver: DynamicCreatureSfxResolver | null = null

export function bindDynamicCreatureSfxResolver(resolver: DynamicCreatureSfxResolver): void {
  dynamicCreatureSfxResolver = resolver
}
/**
 * Oracle-validated Arcanum 1.0.7.4 Audio Sound-Scheme & Dialogue Voiceover Rules.
 *
 * Verified against headless Ghidra 12.1.4 (`Arcanum.exe` SHA-256
 * `a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`) and retail
 * `sound/schemeindex.mes`, `sound/schemelist.mes`, `Sound/Speech/`, and `dlg/*.dlg`:
 *
 * - `0x005688d0` (`FUN_005688d0`): NPC speech resolver `"sound\\speech\\%.5d\\v%d_%c.mp3"`.
 *   Calls `0x005689b0` first to stop any active voice stream, selects `'f'` for Female PC
 *   (`stat_gender == 0`) or `'m'` for Male PC (`stat_gender == 1`), falls back from `_f.mp3`
 *   to `_m.mp3` when no separate female recording exists, and checks file existence before playback.
 * - `0x00569930` (`FUN_00569930`): Narrated ending / death slide resolver `"sound\\speech\\slide\\%s"`.
 * - `0x004115d0` (`FUN_004115d0`), `0x0041BD50`, `0x0041BAF0`: Map `SoundScheme: <music>, <ambient>`
 *   with inclusive daytime `/time:5-19` checks (`5 <= hour <= 19`) for outdoor music and
 *   day (`05:00..19:00`) vs. night (`20:00..04:59`) ambient loop switching, plus combat music
 *   deferral and restoration (`Combat 1..6`).
 * - `0x00417860` (`dialog_parse_entry`): PC dialogue IQ & gender eligibility (`iq > 0` => `IN >= iq`,
 *   `iq < 0` => `IN <= abs(iq)` including `IN = 4` dumb dialogue `-4`, `gender: 0` Female-only,
 *   `gender: 1` Male-only).
 */

export interface OracleSoundSchemeResult {
  readonly musicSchemeId: number
  readonly ambientSchemeId: number
  readonly musicCue: string
  readonly ambientCue: string
  readonly deferredMusicCue: string
  readonly isDaytime: boolean
  readonly inCombat: boolean
}

export function isOracleDaytimeHour(hour: number): boolean {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24
  // Arcanum.exe 0x0041BAF0 + schemelist.mes `/time:5-19` inclusive range
  return normalized >= 5 && normalized <= 19
}

export function resolveOracleSoundScheme(options: {
  readonly mapId?: string
  readonly areaName?: string
  readonly areaId?: number
  readonly hour?: number
  readonly inCombat?: boolean
  readonly combatSeed?: number
  readonly weather?: string
}): OracleSoundSchemeResult {
  const hour = typeof options.hour === 'number' && Number.isFinite(options.hour) ? options.hour : 12
  const isDaytime = isOracleDaytimeHour(hour)
  const mapLower = (options.mapId ?? '').trim().toLowerCase()
  const areaLower = (options.areaName ?? '').trim().toLowerCase()
  const combined = `${mapLower} ${areaLower}`

  let musicSchemeId = 1
  let ambientSchemeId = 40
  let baseMusicCue = 'music:wilderness'
  let daytimeOnlyMusic = true
  let ambientCue = isDaytime ? 'ambient:forest-day' : 'ambient:forest-night'

  if (mapLower === 'void' || combined.includes('the void') || combined.includes('arronax') || combined.includes('gorad') || combined.includes('derian')) {
    musicSchemeId = 21
    ambientSchemeId = 56
    baseMusicCue = 'music:void'
    daytimeOnlyMusic = false
    ambientCue = 'ambient:wasteland-night'
  } else if (combined.includes('kerghan')) {
    musicSchemeId = 22
    ambientSchemeId = 56
    baseMusicCue = 'music:kerghans-castle'
    daytimeOnlyMusic = false
    ambientCue = 'ambient:wasteland-night'
  } else if (combined.includes('vendigroth underground') || combined.includes('vendigroth ruins')) {
    musicSchemeId = 27
    ambientSchemeId = 39
    baseMusicCue = 'music:vendigroth-ruins'
    daytimeOnlyMusic = false
    ambientCue = 'ambient:mine-deserted'
  } else if (combined.includes('vendigroth')) {
    musicSchemeId = 27
    ambientSchemeId = 43
    baseMusicCue = 'music:vendigroth-wastes'
    daytimeOnlyMusic = false
    ambientCue = isDaytime ? 'ambient:wasteland-day' : 'ambient:wasteland-night'
  } else if (combined.includes('sewer')) {
    musicSchemeId = 28
    ambientSchemeId = 38
    baseMusicCue = 'music:tarant-sewers'
    daytimeOnlyMusic = false
    ambientCue = 'ambient:mine-deserted'
  } else if (combined.includes('catacomb') || combined.includes('crypt') || combined.includes('mausoleum')) {
    musicSchemeId = 13
    ambientSchemeId = 39
    baseMusicCue = 'music:caladon-catacombs'
    daytimeOnlyMusic = false
    ambientCue = 'ambient:mine-deserted'
  } else if (combined.includes('bates mansion') || combined.includes('castle')) {
    musicSchemeId = 25
    ambientSchemeId = 54
    baseMusicCue = 'music:radcliffes-commission'
    daytimeOnlyMusic = false
    ambientCue = ''
  } else if (combined.includes('bmc') || combined.includes('black mountain') || combined.includes('mine') || combined.includes('dredge') || combined.includes('iron clan')) {
    musicSchemeId = 11
    ambientSchemeId = 37
    baseMusicCue = 'music:mines'
    daytimeOnlyMusic = false
    ambientCue = 'ambient:mine-deserted'
  } else if (
    combined.includes('schuyler') ||
    combined.includes('dungeon') ||
    combined.includes('basement') ||
    combined.includes('bangellian') ||
    combined.includes('cave') ||
    combined.includes('lair') ||
    combined.includes('pit')
  ) {
    musicSchemeId = 12
    ambientSchemeId = 38
    baseMusicCue = 'music:dungeons'
    daytimeOnlyMusic = false
    ambientCue = combined.includes('pit fight') || combined.includes('dernholm pits') ? 'ambient:pit-fight' : 'ambient:mine-deserted'
  } else if (combined.includes('wheel clan')) {
    musicSchemeId = 10
    ambientSchemeId = 36
    baseMusicCue = 'music:wheel-clan'
    daytimeOnlyMusic = false
    ambientCue = 'ambient:mine-active'
  } else if (combined.includes('qintarra') || combined.includes("t'sen-ang") || combined.includes('tsen-ang') || combined.includes('tsen ang')) {
    musicSchemeId = combined.includes('tsen') || combined.includes("t'sen") ? 9 : 8
    ambientSchemeId = 31
    baseMusicCue = 'music:qintarra'
    daytimeOnlyMusic = true
    ambientCue = isDaytime ? 'ambient:elf-village-day' : 'ambient:elf-village-night'
  } else if (combined.includes('tulla')) {
    musicSchemeId = 24
    ambientSchemeId = 43
    baseMusicCue = 'music:tulla'
    daytimeOnlyMusic = mapLower !== 'tulla interior'
    ambientCue = isDaytime ? 'ambient:wasteland-day' : 'ambient:wasteland-night'
  } else if (combined.includes('isle of despair') || combined.includes('thanatos') || combined.includes('kree')) {
    musicSchemeId = combined.includes('kree') ? 18 : 23
    ambientSchemeId = 51
    baseMusicCue = 'music:isle-of-despair'
    daytimeOnlyMusic = !combined.includes('kree')
    ambientCue = isDaytime ? 'ambient:seashore-day' : 'ambient:seashore-night'
  } else if (combined.includes('tarant')) {
    musicSchemeId = 5
    ambientSchemeId = combined.includes('dock') ? 58 : combined.includes('factory') ? 53 : combined.includes('boil') ? 34 : 33
    baseMusicCue = 'music:tarant'
    daytimeOnlyMusic = true
    ambientCue = combined.includes('dock')
      ? isDaytime
        ? 'ambient:docks'
        : 'ambient:seashore-night'
      : combined.includes('factory')
        ? isDaytime
          ? 'ambient:factory'
          : 'ambient:village-night'
        : combined.includes('boil')
          ? 'ambient:city-night'
          : isDaytime
            ? 'ambient:city-day'
            : 'ambient:city-night'
  } else if (combined.includes('caladon')) {
    musicSchemeId = 6
    ambientSchemeId = combined.includes('dock') ? 58 : 33
    baseMusicCue = 'music:caladon'
    daytimeOnlyMusic = true
    ambientCue = combined.includes('dock')
      ? isDaytime
        ? 'ambient:docks'
        : 'ambient:seashore-night'
      : isDaytime
        ? 'ambient:city-day'
        : 'ambient:city-night'
  } else if (combined.includes('ashbury') || combined.includes('dernholm')) {
    musicSchemeId = 7
    ambientSchemeId = combined.includes('dock') ? 58 : combined.includes('ashbury') ? 51 : 30
    baseMusicCue = 'music:cities'
    daytimeOnlyMusic = true
    ambientCue = combined.includes('dock')
      ? isDaytime
        ? 'ambient:docks'
        : 'ambient:seashore-night'
      : combined.includes('ashbury')
        ? isDaytime
          ? 'ambient:seashore-day'
          : 'ambient:seashore-night'
        : isDaytime
          ? 'ambient:village-day'
          : 'ambient:village-night'
  } else if (combined.includes('black root') || combined.includes('blackroot')) {
    musicSchemeId = 4
    ambientSchemeId = combined.includes('dock') ? 58 : 30
    baseMusicCue = 'music:towns'
    daytimeOnlyMusic = true
    ambientCue = combined.includes('dock')
      ? isDaytime
        ? 'ambient:docks'
        : 'ambient:seashore-night'
      : isDaytime
        ? 'ambient:village-day'
        : 'ambient:village-night'
  } else if (
    combined.includes('shrouded hills') ||
    combined.includes('stillwater') ||
    combined.includes('roseborough') ||
    combined.includes('vooriden')
  ) {
    musicSchemeId = 3
    ambientSchemeId = 30
    baseMusicCue = 'music:villages'
    daytimeOnlyMusic = true
    ambientCue = isDaytime ? 'ambient:village-day' : 'ambient:village-night'
  } else if (combined.includes('crash site') || options.areaId === 2) {
    musicSchemeId = 16
    ambientSchemeId = 49
    baseMusicCue = 'music:crash-site'
    daytimeOnlyMusic = true
    // schemelist.mes #4900..#4915: Crash Site birds daytime, ambient-loop-crickets at night (19..6)
    ambientCue = isDaytime ? 'ambient:forest-day' : 'ambient:crickets'
  } else if (combined.includes('swamp') || combined.includes('razor')) {
    musicSchemeId = 1
    ambientSchemeId = 45
    baseMusicCue = 'music:wilderness'
    daytimeOnlyMusic = true
    ambientCue = isDaytime ? 'ambient:swamp-day' : 'ambient:swamp-night'
  } else if (combined.includes('pass') || combined.includes('brodgar') || combined.includes('stonewall') || combined.includes('glacier')) {
    musicSchemeId = 1
    ambientSchemeId = 41
    baseMusicCue = 'music:wilderness'
    daytimeOnlyMusic = true
    ambientCue = 'ambient:highlands'
  }

  if (options.weather && options.weather !== 'clear') {
    ambientCue = `ambient:weather-${options.weather}`
  }

  const deferredMusicCue = daytimeOnlyMusic && !isDaytime ? '' : baseMusicCue
  const inCombat = Boolean(options.inCombat)
  let musicCue = deferredMusicCue
  if (inCombat) {
    if (baseMusicCue === 'music:vendigroth-ruins' || baseMusicCue === 'music:vendigroth-wastes') {
      musicCue = 'music:vendigroth-ruins'
    } else {
      const seed = Math.abs(Math.trunc(options.combatSeed ?? (musicSchemeId + ambientSchemeId)))
      const trackNum = (seed % 6) + 1
      musicCue = `music:combat-${trackNum}`
    }
  }

  return {
    musicSchemeId,
    ambientSchemeId,
    musicCue,
    ambientCue,
    deferredMusicCue,
    isDaytime,
    inCombat,
  }
}

export interface OracleResolvedSpeechCue {
  readonly dialogueId: number
  readonly paddedDialogueId: string
  readonly speechIndex: number
  readonly requestedVariant: 'f' | 'm'
  readonly resolvedVariant: 'f' | 'm'
  readonly relativeMp3Path: string
  readonly soundId: string
}

/**
 * Reimplements `Arcanum.exe` `0x005688d0` (`FUN_005688d0`):
 * Formats `"sound\\speech\\%.5d\\v%d_%c.mp3"`, testing `_f.mp3` first for female PCs
 * and falling back to `_m.mp3` when no separate female recording exists.
 */
export function resolveOracleDialogueVoiceCue(options: {
  readonly dlgPathOrId: string | number
  readonly speechIdText?: string | null
  readonly isFemalePc: boolean
  readonly availableSpeechPaths?: ReadonlySet<string>
}): OracleResolvedSpeechCue | null {
  let dialogueId = 0
  if (typeof options.dlgPathOrId === 'number') {
    dialogueId = Math.trunc(options.dlgPathOrId)
  } else {
    const base = options.dlgPathOrId.replace(/\\/g, '/').split('/').pop() ?? ''
    const m = /^0*(\d+)/.exec(base)
    if (m) dialogueId = Number(m[1])
  }
  if (!Number.isInteger(dialogueId) || dialogueId <= 0) return null

  const rawSpeech = (options.speechIdText ?? '').trim()
  if (!/^\+?\d+$/.test(rawSpeech)) return null
  const speechIndex = Number(rawSpeech)
  if (!Number.isSafeInteger(speechIndex) || speechIndex <= 0) return null

  const paddedDialogueId = String(dialogueId).padStart(5, '0')
  const requestedVariant: 'f' | 'm' = options.isFemalePc ? 'f' : 'm'
  const femaleOpus = `${paddedDialogueId}/v${speechIndex}_f.opus`
  const maleOpus = `${paddedDialogueId}/v${speechIndex}_m.opus`
  const femaleMp3 = `${paddedDialogueId}/v${speechIndex}_f.mp3`
  const maleMp3 = `${paddedDialogueId}/v${speechIndex}_m.mp3`

  if (options.availableSpeechPaths) {
    // Prefer converted `.opus` speech files first, falling back to `.mp3` only for legacy/mocked sets
    if (requestedVariant === 'f' && options.availableSpeechPaths.has(femaleOpus)) {
      return {
        dialogueId,
        paddedDialogueId,
        speechIndex,
        requestedVariant,
        resolvedVariant: 'f',
        relativeMp3Path: femaleOpus,
        soundId: `voice:${femaleOpus}`,
      }
    }
    if (options.availableSpeechPaths.has(maleOpus)) {
      return {
        dialogueId,
        paddedDialogueId,
        speechIndex,
        requestedVariant,
        resolvedVariant: 'm',
        relativeMp3Path: maleOpus,
        soundId: `voice:${maleOpus}`,
      }
    }
    if (requestedVariant === 'f' && options.availableSpeechPaths.has(femaleMp3)) {
      return {
        dialogueId,
        paddedDialogueId,
        speechIndex,
        requestedVariant,
        resolvedVariant: 'f',
        relativeMp3Path: femaleMp3,
        soundId: `voice:${femaleMp3}`,
      }
    }
    if (options.availableSpeechPaths.has(maleMp3)) {
      return {
        dialogueId,
        paddedDialogueId,
        speechIndex,
        requestedVariant,
        resolvedVariant: 'm',
        relativeMp3Path: maleMp3,
        soundId: `voice:${maleMp3}`,
      }
    }
    return null
  }

  const rel = requestedVariant === 'f' ? femaleOpus : maleOpus
  return {
    dialogueId,
    paddedDialogueId,
    speechIndex,
    requestedVariant,
    resolvedVariant: requestedVariant,
    relativeMp3Path: rel,
    soundId: `voice:${rel}`,
  }
}

/**
 * Reimplements `Arcanum.exe` `0x00569930` (`FUN_00569930`) `"sound\\speech\\slide\\%s"`.
 */
export function resolveOracleSlideVoiceCue(
  slideOrEndingId: string,
  availableSpeechPaths?: ReadonlySet<string>,
): string | null {
  const clean = slideOrEndingId.trim().toLowerCase()
  if (!clean) return null
  const stem =
    clean === 'death' || clean === 'deathsound'
      ? 'slide/deathsound'
      : clean === 'dark-alliance'
        ? 'slide/v2_m'
        : clean === 'vendigroth-device' || clean === 'kryggirds-falchion' || clean === 'combat'
          ? 'slide/v1_m'
          : /^v\d+_[mf](?:\.(?:mp3|opus))?$/.test(clean)
            ? `slide/${clean.replace(/\.(?:mp3|opus)$/i, '')}`
            : null
  if (!stem) return null
  const opusRel = `${stem}.opus`
  const mp3Rel = `${stem}.mp3`
  if (availableSpeechPaths && availableSpeechPaths.size > 0) {
    if (availableSpeechPaths.has(opusRel)) return `voice:${opusRel}`
    if (availableSpeechPaths.has(mp3Rel)) return `voice:${mp3Rel}`
    return null
  }
  return `voice:${opusRel}`
}

/**
 * Reimplements `Arcanum.exe` PC dialogue line IQ & gender eligibility (`0x00417860`):
 * - `iq > 0`: normal/smart speech (`pcIntelligence >= iq`, e.g. `5` => `IN >= 5`).
 * - `iq < 0`: dumb/idiot speech (`pcIntelligence <= Math.abs(iq)`, e.g. `-4` => `IN <= 4`).
 * - `iqText` with two comma-separated bounds (e.g. `"5, -17"` => `5 <= IN <= 17`).
 * - `gender === 0`: Female PC only (`stat_gender == 0`).
 * - `gender === 1`: Male PC only (`stat_gender == 1`).
 * - `gender == null` or `-1`: Either gender.
 */
export function isOracleDialogueOptionEligible(options: {
  readonly iq: number
  readonly rawIqField?: string
  readonly gender?: number | null
  readonly pcIntelligence: number
  readonly isFemalePc: boolean
}): boolean {
  const { iq, rawIqField, gender, pcIntelligence, isFemalePc } = options
  if (gender === 0 && !isFemalePc) return false
  if (gender === 1 && isFemalePc) return false

  if (rawIqField && rawIqField.includes(',')) {
    const parts = rawIqField
      .split(',')
      .map(s => Number(s.trim()))
      .filter(n => Number.isFinite(n) && n !== 0)
    for (const bound of parts) {
      if (bound > 0 && pcIntelligence < bound) return false
      if (bound < 0 && pcIntelligence > -bound) return false
    }
    return true
  }

  if (iq > 0 && pcIntelligence < iq) return false
  if (iq < 0 && pcIntelligence > -iq) return false
  return true
}

export function resolveOracleCreatureDeathSfx(entityName: string): string {
  const dynamic = dynamicCreatureSfxResolver?.(entityName, 'die') ?? null
  if (dynamic) return dynamic
  const lower = entityName.toLowerCase()
  if (/wolf|dog|hound|coyote|jackal/.test(lower)) return 'sfx:wolf-die'
  if (/skeleton|lich|bone/.test(lower)) return 'sfx:skeleton-die'
  if (/zombie|ghoul|undead|corpse/.test(lower)) return 'sfx:zombie-die'
  if (/rat|vermin|rodent/.test(lower)) return 'sfx:rat-die'
  if (/spider|arachnid/.test(lower)) return 'sfx:spider-die'
  return 'sfx:crit-hit'
}

export function resolveOracleCreatureAttackSfx(entityName: string): string | null {
  return dynamicCreatureSfxResolver?.(entityName, 'attack') ?? null
}

export function resolveOracleCreatureHitSfx(entityName: string): string | null {
  return dynamicCreatureSfxResolver?.(entityName, 'hit') ?? null
}
