// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { decodeCritterArtId } from './CritterArtId.cjs'

export const PROTOTYPE_ART_PREFIX_BYTES = 80
export const PROTOTYPE_ART_MAX_BYTES = 4 * 1024 * 1024
export interface PrototypeCurrentArtPrefix {
  scope: 'prototype-current-art-prefix'
  sourceEntry: string
  sourceSha256: string
  prototypeId: number
  type: 'Pc' | 'Npc'
  rawArtId: number
  consumedBytes: 80
  remainingBytes: number
}

/** Read only the current-art prefix, not a complete PRO. CE obj.c:1233,
 * 2932-2973, 4151 and 4609 serialize version, two 24-byte ObjectIDs, type, five
 * field-mask words, then CURRENT_AID. The base has 36 actual fields, critter
 * has 33, and Pc/Npc each have 25, occupying 2+2+1 words. Real NPC 17132 and
 * PC 16091 witness byte 76.
 * ObjectID padding/unused union bytes contain historical memory and are not
 * validated as identifiers. No claim is made about the unconsumed remainder. */
export function readPrototypeCurrentArtPrefix(input: Uint8Array, sourceEntry: string): PrototypeCurrentArtPrefix {
  if (!(input instanceof Uint8Array) || input.byteLength < PROTOTYPE_ART_PREFIX_BYTES)
    throw new Error('Truncated prototype current-art prefix')
  if (input.byteLength > PROTOTYPE_ART_MAX_BYTES) throw new Error('Prototype exceeds current-art recovery byte limit')
  const bytes = Buffer.from(input.buffer, input.byteOffset, input.byteLength)
  if (bytes.readUInt32LE(0) !== 119) throw new Error('Unsupported prototype version for current-art recovery')
  if (bytes.readInt16LE(4) !== -1 || bytes.readInt16LE(28) !== 1) throw new Error('Invalid prototype ObjectID kinds')
  const prototypeId = bytes.readInt32LE(36),
    type = bytes.readUInt32LE(52)
  if (prototypeId <= 0) throw new Error('Invalid prototype identifier')
  if (type !== 15 && type !== 16) throw new Error('Current-art recovery supports only Pc and Npc prototypes')
  return {
    scope: 'prototype-current-art-prefix',
    sourceEntry,
    sourceSha256: createHash('sha256').update(bytes).digest('hex'),
    prototypeId,
    type: type === 15 ? 'Pc' : 'Npc',
    rawArtId: bytes.readUInt32LE(76),
    consumedBytes: 80,
    remainingBytes: bytes.byteLength - 80,
  }
}

export interface ArtworkConflict {
  path: string
  expected: unknown
  actual: unknown
}
export interface ArtworkRecoveryEvidence extends PrototypeCurrentArtPrefix {
  resolvedSourceEntry?: string
  resourcePath?: string
  reason: string
  conflicts: ArtworkConflict[]
  changes: { path: string; from: string; to: string }[]
}
export interface CritterArtworkRecovery {
  status: 'corrected' | 'unchanged' | 'conflict' | 'not-applicable'
  /** An independent copy of the converted JSON, present only when corrected. */
  object?: Record<string, unknown>
  evidence: ArtworkRecoveryEvidence
}
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

/** Repair the verified legacy male-Elf body-bit loss. An explicit import must
 * first correlate original provenance; runtime loading never guesses a race
 * from a resource name. Only Visual.classes.current.race changes. Gameplay
 * race, instance defaults, palette/frame, flags and custom data remain intact.
 * Female/plate resource normalization is intentionally outside this repair. */
export function repairCritterArtwork(
  originalBytes: Uint8Array,
  sourceEntry: string,
  convertedObject: unknown,
): CritterArtworkRecovery {
  const prefix = readPrototypeCurrentArtPrefix(originalBytes, sourceEntry)
  const evidence: ArtworkRecoveryEvidence = { ...prefix, reason: '', conflicts: [], changes: [] }
  const finish = (status: CritterArtworkRecovery['status'], reason: string): CritterArtworkRecovery => ({
    status,
    evidence: { ...evidence, reason },
  })
  if (!record(convertedObject) || !record(convertedObject.Base))
    return finish('conflict', 'Converted prototype requires Base identity')
  for (const [key, expected] of [
    ['type', prefix.type],
    ['prototype', prefix.prototypeId],
  ] as const) {
    const actual = convertedObject.Base[key]
    if (actual !== expected) evidence.conflicts.push({ path: `Base.${key}`, expected, actual })
  }
  if (evidence.conflicts.length) return finish('conflict', 'Original and converted prototype identity disagree')
  // Discriminate without applying a critter decoder to unrelated AID families.
  if (prefix.rawArtId >>> 28 !== 2 || ((prefix.rawArtId >>> 24) & 7) !== 4 || ((prefix.rawArtId >>> 27) & 1) !== 1) {
    return finish('not-applicable', 'Original current artwork is not a male Elf critter')
  }
  const decoded = decodeCritterArtId(prefix.rawArtId)
  evidence.resolvedSourceEntry = decoded.sourceEntry
  evidence.resourcePath = decoded.resourcePath
  if (decoded.visual.race !== 'Elf') return finish('not-applicable', 'Original artwork resolves to another render body')
  const visual = convertedObject.Visual
  const classes = record(visual) ? visual.classes : undefined
  const current = record(classes) ? classes.current : undefined
  if (!record(current)) return finish('conflict', 'Converted prototype has no current artwork descriptor')
  if (Object.hasOwn(current, 'artIdentityVersion')) {
    return finish('not-applicable', 'Explicit normalized or modder artwork identity is outside legacy repair')
  }

  // Legacy normalization removes path separators and the leading art root.
  // Preserve its original spelling/case after comparison against the resolver.
  const expectedResource = decoded.sourceEntry
    .replace(/^art[\\/]/i, '')
    .replace(/[\\/]/g, '')
    .toLowerCase()
  if (typeof current.resource !== 'string' || current.resource.toLowerCase() !== expectedResource) {
    evidence.conflicts.push({
      path: 'Visual.classes.current.resource',
      expected: expectedResource,
      actual: current.resource,
    })
  }
  // New canonical descriptor metadata is not an expected legacy field. Keep
  // this comparison tied to the old converter's actual renderer projection.
  for (const key of [
    'type',
    'gender',
    'armor',
    'shield',
    'weapon',
    'animation',
    'stage',
    'frame',
    'variant',
  ] as const) {
    const expected = decoded.visual[key]
    const actual = (key === 'frame' || key === 'variant') && current[key] === undefined ? 0 : current[key]
    if (actual !== expected) evidence.conflicts.push({ path: `Visual.classes.current.${key}`, expected, actual })
  }
  if (current.palette !== undefined && current.palette !== decoded.visual.variant) {
    evidence.conflicts.push({
      path: 'Visual.classes.current.palette',
      expected: decoded.visual.variant,
      actual: current.palette,
    })
  }
  if (current.u1 !== true)
    evidence.conflicts.push({ path: 'Visual.classes.current.u1', expected: true, actual: current.u1 })
  if (current.race !== 'Human' && current.race !== 'Elf') {
    evidence.conflicts.push({
      path: 'Visual.classes.current.race',
      expected: 'Human or already corrected Elf',
      actual: current.race,
    })
  }
  if (evidence.conflicts.length)
    return finish('conflict', 'Converted artwork differs from the verified legacy descriptor')
  if (current.race === 'Elf') return finish('unchanged', 'Artwork already uses the verified Elf render body')
  const object = structuredClone(convertedObject)
  const outputVisual = object.Visual as Record<string, unknown>,
    outputClasses = outputVisual.classes as Record<string, unknown>
  ;(outputClasses.current as Record<string, unknown>).race = 'Elf'
  evidence.changes.push({ path: 'Visual.classes.current.race', from: 'Human', to: 'Elf' })
  return {
    status: 'corrected',
    object,
    evidence: { ...evidence, reason: 'Recovered the third critter body bit from the original current ART ID' },
  }
}
