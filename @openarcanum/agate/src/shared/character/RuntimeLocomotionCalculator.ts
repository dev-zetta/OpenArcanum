// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Authentic Arcanum.exe 1.0.7.4 Critter & Monster Locomotion Velocity Calculator.
 *
 * Unifies:
 *  - `0x4B0490` / `0x4B0740` / `0x4B0EE0`: Effective `STAT_SPEED` from Dexterity (+5 at DX >= 20),
 *    crippled legs (-5), active Haste / Tempus Fugit / Slow / equipment bonuses, and `1..100` clamp.
 *  - `0x45F790` / `0x45F820`: 7-tier encumbrance (`[15, 30, 45, 60, 75, 90, 100]%`) speed penalties
 *    and Heavy/Overburdened Run prohibition (`encumbrance >= 4` forbids Run).
 *  - `0x42EDC0`: Prowl / Sneak gait & training rules (< Apprentice forces `StealthWalk`, < Master
 *    forbids Running while concealed, fatigue <= 0 forbids Running).
 *  - `0x437990` & `0x42EE90`: Piecewise Speed -> FPS tables (`+4` FPS for short-legged Critter
 *    bodies Dwarf/Gnome/Halfling), `trunc(1000 / fps)` clamped to `30..800 ms`, doubled under `Slow`.
 *  - `0x42E9B0`: Exact Euclidean tile velocity (`tiles/sec` & `ms/tile`) derived from each species/body
 *    ART clip's per-frame `[dx, dy]` pixel stride (`sx = 40*(tdx - tdy), sy = 20*(tdx + tdy)`) and
 *    synchronized sprite playback multiplier (`effectiveFps / rawClipFps`) so feet never ice-skate.
 */

export type RuntimeLocomotionGait = 'walk' | 'run' | 'stealth'

export type RuntimeProwlTraining = 'none' | 'apprentice' | 'expert' | 'master'

export interface RuntimeClipStrideSpec {
  readonly rawFps: number
  readonly frameCount: number
  readonly strideTilesPerCycle: number
}

interface SpeciesLocomotionEntry {
  readonly artFamily: 'Critter' | 'Monster' | 'UniqueNpc'
  readonly shortLeggedCritter?: boolean
  readonly walk: RuntimeClipStrideSpec
  readonly run: RuntimeClipStrideSpec | null
  readonly stealth?: RuntimeClipStrideSpec | null
}

const HUMAN_LOCOMOTION: SpeciesLocomotionEntry = Object.freeze({
  artFamily: 'Critter',
  walk: Object.freeze({ rawFps: 17, frameCount: 10, strideTilesPerCycle: 1.068 }),
  run: Object.freeze({ rawFps: 20, frameCount: 10, strideTilesPerCycle: 2.9964 }),
  stealth: Object.freeze({ rawFps: 10, frameCount: 10, strideTilesPerCycle: 0.9096 }),
})

const SHORT_CRITTER_LOCOMOTION: SpeciesLocomotionEntry = Object.freeze({
  artFamily: 'Critter',
  shortLeggedCritter: true,
  walk: Object.freeze({ rawFps: 17, frameCount: 10, strideTilesPerCycle: 0.6974 }),
  run: Object.freeze({ rawFps: 20, frameCount: 10, strideTilesPerCycle: 1.9775 }),
  stealth: Object.freeze({ rawFps: 10, frameCount: 10, strideTilesPerCycle: 0.6005 }),
})

const HALF_OGRE_LOCOMOTION: SpeciesLocomotionEntry = Object.freeze({
  artFamily: 'Critter',
  walk: Object.freeze({ rawFps: 17, frameCount: 10, strideTilesPerCycle: 1.4009 }),
  run: Object.freeze({ rawFps: 20, frameCount: 10, strideTilesPerCycle: 3.4512 }),
  stealth: Object.freeze({ rawFps: 10, frameCount: 10, strideTilesPerCycle: 1.1646 }),
})

/**
 * Retail `arcanum-gfx.oamod` per-species locomotion clip measurements
 * (`[rawFps, frameCount, avgEuclideanTilesPerCycle]` summed directly from `.art` frame deltas).
 */
const SPECIES_TABLE: Readonly<Record<string, SpeciesLocomotionEntry>> = Object.freeze({
  human: HUMAN_LOCOMOTION,
  elf: HUMAN_LOCOMOTION,
  halfelf: HUMAN_LOCOMOTION,
  'half-elf': HUMAN_LOCOMOTION,
  halforc: HUMAN_LOCOMOTION,
  'half-orc': HUMAN_LOCOMOTION,
  orc: Object.freeze({
    artFamily: 'Monster',
    walk: HUMAN_LOCOMOTION.walk,
    run: HUMAN_LOCOMOTION.run,
    stealth: Object.freeze({ rawFps: 6, frameCount: 10, strideTilesPerCycle: 0.9096 }),
  }),
  dwarf: SHORT_CRITTER_LOCOMOTION,
  gnome: SHORT_CRITTER_LOCOMOTION,
  halfling: SHORT_CRITTER_LOCOMOTION,
  halfogre: HALF_OGRE_LOCOMOTION,
  'half-ogre': HALF_OGRE_LOCOMOTION,
  ogre: HALF_OGRE_LOCOMOTION,
  wolf: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 8, frameCount: 8, strideTilesPerCycle: 0.571 }),
    run: Object.freeze({ rawFps: 12, frameCount: 8, strideTilesPerCycle: 1.838 }),
  }),
  bear: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 16, frameCount: 13, strideTilesPerCycle: 0.9034 }),
    run: Object.freeze({ rawFps: 18, frameCount: 8, strideTilesPerCycle: 1.5227 }),
  }),
  cougar: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 8, frameCount: 8, strideTilesPerCycle: 1.068 }),
    run: Object.freeze({ rawFps: 10, frameCount: 4, strideTilesPerCycle: 2.8268 }),
  }),
  tiger: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 8, frameCount: 8, strideTilesPerCycle: 1.068 }),
    run: Object.freeze({ rawFps: 10, frameCount: 4, strideTilesPerCycle: 2.8268 }),
  }),
  ape: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 17, frameCount: 14, strideTilesPerCycle: 1.1521 }),
    run: Object.freeze({ rawFps: 18, frameCount: 8, strideTilesPerCycle: 1.941 }),
  }),
  gorwrath: Object.freeze({
    artFamily: 'UniqueNpc',
    walk: Object.freeze({ rawFps: 17, frameCount: 14, strideTilesPerCycle: 1.1521 }),
    run: Object.freeze({ rawFps: 18, frameCount: 8, strideTilesPerCycle: 1.941 }),
  }),
  hellbeast: Object.freeze({
    artFamily: 'UniqueNpc',
    walk: Object.freeze({ rawFps: 16, frameCount: 13, strideTilesPerCycle: 1.1521 }),
    run: Object.freeze({ rawFps: 18, frameCount: 8, strideTilesPerCycle: 1.941 }),
  }),
  automaton: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 15, frameCount: 13, strideTilesPerCycle: 0.9826 }),
    run: Object.freeze({ rawFps: 15, frameCount: 14, strideTilesPerCycle: 3.1785 }),
  }),
  mechanicalspider: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 20, frameCount: 11, strideTilesPerCycle: 0.6974 }),
    run: Object.freeze({ rawFps: 30, frameCount: 11, strideTilesPerCycle: 0.6974 }),
  }),
  spider: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 20, frameCount: 11, strideTilesPerCycle: 1.2979 }),
    run: Object.freeze({ rawFps: 30, frameCount: 11, strideTilesPerCycle: 1.2979 }),
  }),
  spiderqueen: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 16, frameCount: 14, strideTilesPerCycle: 0.6974 }),
    run: Object.freeze({ rawFps: 20, frameCount: 7, strideTilesPerCycle: 0.6309 }),
  }),
  lesserzombie: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 10, frameCount: 14, strideTilesPerCycle: 0.8004 }),
    run: Object.freeze({ rawFps: 10, frameCount: 10, strideTilesPerCycle: 1.5831 }),
  }),
  zombie: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 10, frameCount: 14, strideTilesPerCycle: 0.8004 }),
    run: Object.freeze({ rawFps: 10, frameCount: 10, strideTilesPerCycle: 1.5831 }),
  }),
  lessermummy: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 12, frameCount: 14, strideTilesPerCycle: 0.8004 }),
    run: Object.freeze({ rawFps: 17, frameCount: 14, strideTilesPerCycle: 0.8004 }),
  }),
  lesserskeleton: Object.freeze({
    artFamily: 'Monster',
    walk: HUMAN_LOCOMOTION.walk,
    run: HUMAN_LOCOMOTION.run,
  }),
  skeleton: Object.freeze({
    artFamily: 'Monster',
    walk: HUMAN_LOCOMOTION.walk,
    run: HUMAN_LOCOMOTION.run,
  }),
  deathknight: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 16, frameCount: 14, strideTilesPerCycle: 1.171 }),
    run: Object.freeze({ rawFps: 18, frameCount: 10, strideTilesPerCycle: 2.5416 }),
  }),
  lycanthrope: Object.freeze({
    artFamily: 'UniqueNpc',
    walk: Object.freeze({ rawFps: 16, frameCount: 14, strideTilesPerCycle: 1.171 }),
    run: Object.freeze({ rawFps: 18, frameCount: 10, strideTilesPerCycle: 2.5416 }),
  }),
  kite: Object.freeze({
    artFamily: 'UniqueNpc',
    walk: Object.freeze({ rawFps: 16, frameCount: 14, strideTilesPerCycle: 1.171 }),
    run: Object.freeze({ rawFps: 18, frameCount: 8, strideTilesPerCycle: 1.5466 }),
  }),
  phantomknight: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 15, frameCount: 14, strideTilesPerCycle: 1.5831 }),
    run: Object.freeze({ rawFps: 18, frameCount: 14, strideTilesPerCycle: 2.8933 }),
  }),
  greaterdemon: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 9, frameCount: 14, strideTilesPerCycle: 2.2928 }),
    run: Object.freeze({ rawFps: 20, frameCount: 10, strideTilesPerCycle: 3.0328 }),
  }),
  lesserdemon: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 14, frameCount: 10, strideTilesPerCycle: 1.941 }),
    run: Object.freeze({ rawFps: 20, frameCount: 10, strideTilesPerCycle: 3.1848 }),
  }),
  airelemental: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 15, frameCount: 15, strideTilesPerCycle: 3.5542 }),
    run: null,
  }),
  earthelemental: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 15, frameCount: 10, strideTilesPerCycle: 1.3344 }),
    run: Object.freeze({ rawFps: 15, frameCount: 10, strideTilesPerCycle: 1.274 }),
  }),
  fireelemental: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 18, frameCount: 10, strideTilesPerCycle: 1.274 }),
    run: Object.freeze({ rawFps: 20, frameCount: 10, strideTilesPerCycle: 1.274 }),
  }),
  waterelemental: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 8, frameCount: 10, strideTilesPerCycle: 1.274 }),
    run: Object.freeze({ rawFps: 14, frameCount: 10, strideTilesPerCycle: 1.274 }),
  }),
  lizardman: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 15, frameCount: 14, strideTilesPerCycle: 0.8796 }),
    run: Object.freeze({ rawFps: 15, frameCount: 14, strideTilesPerCycle: 3.4273 }),
  }),
  snakeman: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 13, frameCount: 14, strideTilesPerCycle: 2.7237 }),
    run: Object.freeze({ rawFps: 17, frameCount: 8, strideTilesPerCycle: 2.6384 }),
  }),
  wererat: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 13, frameCount: 8, strideTilesPerCycle: 1.8318 }),
    run: Object.freeze({ rawFps: 17, frameCount: 8, strideTilesPerCycle: 1.8745 }),
  }),
  chicken: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 15, frameCount: 8, strideTilesPerCycle: 0.3091 }),
    run: Object.freeze({ rawFps: 30, frameCount: 8, strideTilesPerCycle: 0.3091 }),
  }),
  bunny: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 8, frameCount: 6, strideTilesPerCycle: 1.0918 }),
    run: Object.freeze({ rawFps: 15, frameCount: 6, strideTilesPerCycle: 1.0918 }),
  }),
  cow: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 10, frameCount: 9, strideTilesPerCycle: 0.8919 }),
    run: Object.freeze({ rawFps: 14, frameCount: 8, strideTilesPerCycle: 1.2979 }),
  }),
  pig: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 18, frameCount: 10, strideTilesPerCycle: 0.6245 }),
    run: Object.freeze({ rawFps: 25, frameCount: 10, strideTilesPerCycle: 1.0857 }),
  }),
  mutantpig: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 15, frameCount: 10, strideTilesPerCycle: 0.6245 }),
    run: Object.freeze({ rawFps: 29, frameCount: 10, strideTilesPerCycle: 1.0857 }),
  }),
  sheep: Object.freeze({
    artFamily: 'Monster',
    walk: Object.freeze({ rawFps: 12, frameCount: 8, strideTilesPerCycle: 0.5517 }),
    run: Object.freeze({ rawFps: 20, frameCount: 8, strideTilesPerCycle: 1.0253 }),
  }),
  stillwatergiant: Object.freeze({
    artFamily: 'UniqueNpc',
    walk: Object.freeze({ rawFps: 15, frameCount: 17, strideTilesPerCycle: 0.9888 }),
    run: Object.freeze({ rawFps: 15, frameCount: 10, strideTilesPerCycle: 3.2451 }),
  }),
})

const ENCUMBRANCE_PERCENTAGES = [15, 30, 45, 60, 75, 90, 100] as const

/** Exact `0x0045F790` 7-band encumbrance classifier (`0..6`). */
export function classifyRuntimeEncumbranceTier(carriedWeight: number, maxCarryCapacity: number): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  const cap = Math.max(1, Math.trunc(maxCarryCapacity))
  const w = Math.max(0, Math.trunc(carriedWeight))
  for (let i = 0; i < ENCUMBRANCE_PERCENTAGES.length; i++) {
    const threshold = Math.trunc((cap * ENCUMBRANCE_PERCENTAGES[i]!) / 100)
    if (w < threshold) return i as 0 | 1 | 2 | 3 | 4 | 5 | 6
  }
  return 6
}

export interface RuntimeLocomotionInput {
  readonly dexterity?: number
  readonly strength?: number
  readonly explicitSpeedBonus?: number
  readonly carriedWeight?: number
  readonly maxCarryCapacity?: number
  readonly raceOrSpecies?: string | null
  readonly artType?: string | null
  readonly runRequested?: boolean
  readonly fatiguePoints?: number
  readonly unconscious?: boolean
  readonly prowling?: boolean
  readonly prowlTraining?: RuntimeProwlTraining
  readonly crippledLegs?: boolean
  readonly slowed?: boolean
  readonly maintainedSpellIds?: readonly string[]
  readonly equippedItemNames?: readonly string[]
  readonly measuredClip?: RuntimeClipStrideSpec | null
}

export interface RuntimeLocomotionMetrics {
  readonly effectiveSpeed: number
  readonly encumbranceTier: 0 | 1 | 2 | 3 | 4 | 5 | 6
  readonly canRun: boolean
  readonly gait: RuntimeLocomotionGait
  readonly animationName: 'Walk' | 'Run' | 'StealthWalk'
  readonly effectiveFps: number
  readonly rawClipFps: number
  readonly frameIntervalMs: number
  readonly frameCount: number
  readonly strideTilesPerCycle: number
  readonly msPerEuclideanTile: number
  readonly tilesPerSecond: number
  readonly spriteSpeedMultiplier: number
}

function lookupSpeciesEntry(raceOrSpecies?: string | null, artType?: string | null): SpeciesLocomotionEntry {
  const key = String(raceOrSpecies ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '')
  if (key && SPECIES_TABLE[key]) return SPECIES_TABLE[key]!
  for (const [k, entry] of Object.entries(SPECIES_TABLE)) {
    if (key.includes(k)) return entry
  }
  if (artType === 'Monster' || artType === 'UniqueNpc') {
    return {
      artFamily: artType,
      walk: HUMAN_LOCOMOTION.walk,
      run: HUMAN_LOCOMOTION.run,
      stealth: HUMAN_LOCOMOTION.stealth,
    }
  }
  return HUMAN_LOCOMOTION
}

/**
 * Exact `0x00437990` animation FPS table for Walk (`1`), StealthWalk (`3`), and Run (`6`).
 * Preserves original `Arcanum.exe` signed integer truncation (`> 8` divides by `30`, not `22`).
 */
export function computeOriginalCritterMoveFps(
  effectiveSpeed: number,
  gait: RuntimeLocomotionGait,
  shortLeggedCritter: boolean,
): number {
  const extra = shortLeggedCritter ? 4 : 0
  const low = (gait === 'walk' ? 6 : gait === 'stealth' ? 4 : 8) + extra
  const mid = (gait === 'walk' ? 17 : gait === 'stealth' ? 10 : 20) + extra
  const high = (gait === 'stealth' ? 16 : 30) + extra
  const spd = Math.max(1, Math.min(100, Math.trunc(effectiveSpeed)))
  if (spd === 8) return mid
  if (spd < 8) {
    const product = Math.imul(mid - low, spd)
    return ((((product + ((product >> 31) & 7)) | 0) >> 3) + low) | 0
  }
  if (spd < 30) {
    return (Math.trunc(Math.imul(high - mid, spd) / 30) + mid) | 0
  }
  return high
}

export function computeRuntimeLocomotionMetrics(input: RuntimeLocomotionInput): RuntimeLocomotionMetrics {
  const dx = Math.max(1, Math.min(40, Math.round(Number.isFinite(input.dexterity) ? input.dexterity! : 8)))
  const st = Math.max(1, Math.min(40, Math.round(Number.isFinite(input.strength) ? input.strength! : 8)))
  const maxCarry =
    typeof input.maxCarryCapacity === 'number' && input.maxCarryCapacity > 0
      ? input.maxCarryCapacity
      : Math.max(100, st * 250)
  const carried = typeof input.carriedWeight === 'number' && input.carriedWeight >= 0 ? input.carriedWeight : 0
  const encumbranceTier = classifyRuntimeEncumbranceTier(carried, maxCarry)

  // 0x4B0740 + 0x4B0EE0 base derived Speed from effective Dexterity
  let speed = dx + (dx >= 20 ? 5 : 0) + Math.round(input.explicitSpeedBonus ?? 0)

  // Active spell & gear speed modifiers
  let slowed = Boolean(input.slowed)
  if (Array.isArray(input.maintainedSpellIds)) {
    for (const rawId of input.maintainedSpellIds) {
      const id = String(rawId).toLowerCase()
      if (id.includes('tempus') || id.includes('tempus-fugit') || id.includes('tempus_fugit')) speed += 10
      else if (id.includes('haste') || id.includes('hasten')) speed += 5
      else if (id.includes('slow') || id.includes('congeal')) slowed = true
    }
  }
  if (Array.isArray(input.equippedItemNames)) {
    for (const rawName of input.equippedItemNames) {
      const n = String(rawName).toLowerCase()
      if (n.includes('boots of speed') || n.includes('enchanted war boots')) speed += 5
    }
  }
  if (input.crippledLegs) speed -= 5

  // 0x45F820 encumbrance tier Speed penalties:
  // 0..1 (<30% Light): 0, 2..3 (30..60% Moderate/Medium): -3, 4..5 (60..90% Heavy): -6, 6 (>=90% Overburdened): -10
  if (encumbranceTier >= 6) speed -= 10
  else if (encumbranceTier >= 4) speed -= 6
  else if (encumbranceTier >= 2) speed -= 3
  if (carried > maxCarry) speed = 1

  const effectiveSpeed = Math.max(1, Math.min(100, Math.round(speed)))

  // 0x42EDC0 + 0x434400 Run & Prowl eligibility:
  // Encumbrance >= 4 (>= 60% Heavy/Overburdened) or Fatigue <= 0 forbids Running.
  const fatigueOk = (input.fatiguePoints ?? 10) > 0 && !input.unconscious
  const prowlTier =
    input.prowlTraining === 'master'
      ? 3
      : input.prowlTraining === 'expert'
        ? 2
        : input.prowlTraining === 'apprentice'
          ? 1
          : 0
  const canRunWhileProwling = !input.prowling || prowlTier >= 3
  const canRun = encumbranceTier < 4 && fatigueOk && canRunWhileProwling

  let gait: RuntimeLocomotionGait = 'walk'
  if (input.prowling && prowlTier < 2) {
    // Unskilled / Apprentice Prowling uses StealthWalk (animation 3)
    gait = 'stealth'
  } else if (input.runRequested && canRun) {
    gait = 'run'
  }

  const species = lookupSpeciesEntry(input.raceOrSpecies, input.artType)
  // If a creature lacks a physical Run clip (e.g. AirElemental / Golem), keep Walk clip geometry
  const fallbackClip =
    gait === 'run'
      ? (species.run ?? species.walk)
      : gait === 'stealth'
        ? (species.stealth ?? species.walk)
        : species.walk

  const clip: RuntimeClipStrideSpec =
    input.measuredClip && input.measuredClip.strideTilesPerCycle > 0.05 ? input.measuredClip : fallbackClip

  const effectiveFps = computeOriginalCritterMoveFps(effectiveSpeed, gait, Boolean(species.shortLeggedCritter))
  const baseFrameIntervalMs = Math.min(800, Math.max(30, Math.trunc(1000 / Math.max(1, effectiveFps))))
  const frameIntervalMs = slowed ? baseFrameIntervalMs * 2 : baseFrameIntervalMs

  const cycleDurationMs = clip.frameCount * frameIntervalMs
  const msPerEuclideanTile = Math.max(
    75,
    Math.min(2400, Math.round(cycleDurationMs / Math.max(0.18, clip.strideTilesPerCycle))),
  )
  const tilesPerSecond = Number((1000 / msPerEuclideanTile).toFixed(3))
  const actualPlaybackFps = 1000 / frameIntervalMs
  const spriteSpeedMultiplier = Math.max(0.25, Math.min(3.5, actualPlaybackFps / Math.max(1, clip.rawFps)))

  return {
    effectiveSpeed,
    encumbranceTier,
    canRun,
    gait,
    animationName: gait === 'run' ? 'Run' : gait === 'stealth' ? 'StealthWalk' : 'Walk',
    effectiveFps,
    rawClipFps: clip.rawFps,
    frameIntervalMs,
    frameCount: clip.frameCount,
    strideTilesPerCycle: clip.strideTilesPerCycle,
    msPerEuclideanTile,
    tilesPerSecond,
    spriteSpeedMultiplier,
  }
}

const spritesheetStrideCache = new WeakMap<object, RuntimeClipStrideSpec | null>()

/**
 * Measures the exact Euclidean tile stride per animation cycle from a loaded `Spritesheet`'s
 * per-frame isometric `[dx, dy]` deltas (`sx = 40*(tdx - tdy), sy = 20*(tdx + tdy)`), cached in O(1).
 */
export function measureLoadedSpriteClipStride(spriteLike: {
  readonly frameRate?: number
  readonly spritesheet?: {
    readonly totalFrames?: number
    readonly data?: {
      readonly frames?: Readonly<Record<string, { readonly delta?: { readonly x?: number; readonly y?: number } }>>
    }
  } | null
} | null | undefined): RuntimeClipStrideSpec | null {
  const sheet = spriteLike?.spritesheet
  if (!sheet || typeof sheet !== 'object') return null
  if (spritesheetStrideCache.has(sheet)) {
    return spritesheetStrideCache.get(sheet) ?? null
  }
  const framesObj = sheet.data?.frames
  const totalFrames = sheet.totalFrames ?? 0
  const rawFps = typeof spriteLike?.frameRate === 'number' && spriteLike.frameRate > 0 ? spriteLike.frameRate : 17
  if (!framesObj || totalFrames < 2) {
    spritesheetStrideCache.set(sheet, null)
    return null
  }
  let sx = 0
  let sy = 0
  for (const frame of Object.values(framesObj)) {
    sx += frame?.delta?.x ?? 0
    sy += frame?.delta?.y ?? 0
  }
  const tdx = sy / 40 + sx / 80
  const tdy = sy / 40 - sx / 80
  const dist = Math.hypot(tdx, tdy)
  const spec =
    dist > 0.08
      ? Object.freeze({
          rawFps,
          frameCount: totalFrames,
          strideTilesPerCycle: Number(dist.toFixed(4)),
        })
      : null
  spritesheetStrideCache.set(sheet, spec)
  return spec
}

/**
 * Computes the average Euclidean tile distance per step across a grid path
 * (`1.0` for cardinal steps, `Math.SQRT2` for diagonal steps) so authoritative
 * tile stepping maintains isotropic world-space velocity in all 8 directions.
 */
export function computePathAverageStepEuclidean(path: readonly (readonly [number, number])[]): number {
  if (!Array.isArray(path) || path.length < 2) return 1
  let sum = 0
  const segs = path.length - 1
  for (let i = 0; i < segs; i++) {
    const a = path[i]!
    const b = path[i + 1]!
    sum += Math.max(0.5, Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  return sum / segs
}

/**
 * Exact `0x004B7C30` Action Point cost from effective weapon speed (`1..30+`).
 */
export function computeOriginalWeaponApCost(weaponSpeed: number): number {
  const spd = Math.trunc(Number.isFinite(weaponSpeed) ? weaponSpeed : 10)
  return spd < 21 ? Math.max(1, 8 - Math.trunc(spd / 3)) : spd < 25 ? 2 : 1
}

/**
 * Exact `0x004B0740` (`stat 12`) derived Heal Rate from Constitution (`1..6`).
 */
export function computeOriginalHealRate(constitution: number): number {
  const cn = Math.max(1, Math.min(40, Math.trunc(Number.isFinite(constitution) ? constitution : 8)))
  return Math.max(1, Math.min(6, Math.trunc((cn + 1) / 3)))
}

/**
 * Scales real-time attack cadence (`ms` between swings) using `0x00432700` + `0x0042EE90` + `0x00437990`:
 *  - Critter `STAT_SPEED` scales playback FPS around baseline Speed `8` (`17` FPS -> `1.0x`,
 *    Speed `20` -> `~0.68x`, Speed `30` -> `~0.57x`, Speed `4` -> `~1.55x`).
 *  - Optional `weaponSpeed` (`0x00465CF0`, baseline `10`) adjusts per-frame interval by `-(weaponSpeed - 10) * 10 ms`.
 *  - `Slow` doubles the effective swing interval (`0x0042EE90`).
 */
export function computeRuntimeAttackCadenceMs(input: {
  readonly effectiveSpeed: number
  readonly baseSwingMs: number
  readonly weaponSpeed?: number
  readonly slowed?: boolean
}): number {
  const baseMs = Math.max(220, Math.round(Number.isFinite(input.baseSwingMs) ? input.baseSwingMs : 950))
  const fps = computeOriginalCritterMoveFps(input.effectiveSpeed, 'walk', false)
  let scaled = Math.round(baseMs * (17 / Math.max(4, fps)))
  if (typeof input.weaponSpeed === 'number' && Number.isFinite(input.weaponSpeed)) {
    // ~10 frames per Attack clip -> -(weaponSpeed - 10) * 10ms per frame * ~3.5 effective recovery weight
    scaled -= Math.round((Math.trunc(input.weaponSpeed) - 10) * 25)
  }
  if (input.slowed) scaled *= 2
  return Math.max(220, Math.min(3600, scaled))
}
