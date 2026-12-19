// SPDX-License-Identifier: GPL-3.0-or-later
import { readPrototypeCurrentArtPrefix, type ArtworkRecoveryEvidence } from './CritterArtworkRecovery.cjs'
import { decodeMonsterArtId, type DecodeMonsterArtIdOptions } from './MonsterArtId.cjs'

export interface MonsterArtworkRecoveryEvidence extends ArtworkRecoveryEvidence {
  /** Candidate before the caller's archive-dependent missing-art fallback. */
  legacySourceEntry?: string
  missingArtMask?: number
}
export interface MonsterArtworkRecovery {
  status: 'corrected' | 'unchanged' | 'conflict' | 'not-applicable'
  /** An independent copy of the converted JSON, present only when corrected. */
  object?: Record<string, unknown>
  evidence: MonsterArtworkRecoveryEvidence
}
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

/** Recover only the original AirElemental Stand no-weapon -> Default fallback.
 * The caller supplies this archive's source codes and species missing-art mask;
 * no retail tables are embedded here. Original/converted prototype identity and
 * the entire known legacy renderer projection must agree before correction.
 * Only the weapon field changes. Palette availability/fallback, gameplay data,
 * custom data, legacy resource spelling and explicit modder projections remain
 * untouched. Prefix evidence does not claim to parse the complete PRO record. */
export function repairMonsterArtwork(
  originalBytes: Uint8Array,
  sourceEntry: string,
  convertedObject: unknown,
  options: DecodeMonsterArtIdOptions,
): MonsterArtworkRecovery {
  const prefix = readPrototypeCurrentArtPrefix(originalBytes, sourceEntry)
  const evidence: MonsterArtworkRecoveryEvidence = { ...prefix, reason: '', conflicts: [], changes: [] }
  const finish = (status: MonsterArtworkRecovery['status'], reason: string): MonsterArtworkRecovery => ({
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
  // Check this narrow requested selector shape before decoding unrelated or
  // unsupported artwork families. No filename heuristic establishes species.
  if (
    prefix.type !== 'Npc' ||
    prefix.rawArtId >>> 28 !== 12 ||
    ((prefix.rawArtId >>> 23) & 31) !== 28 ||
    ((prefix.rawArtId >>> 6) & 31) !== 0 ||
    (prefix.rawArtId & 15) !== 0
  ) {
    return finish('not-applicable', 'Original current artwork is not an AirElemental NPC no-weapon Stand')
  }
  const legacy = decodeMonsterArtId(prefix.rawArtId, { sourceNames: options?.sourceNames })
  evidence.legacySourceEntry = legacy.sourceEntry
  const decoded = decodeMonsterArtId(prefix.rawArtId, options)
  evidence.resolvedSourceEntry = decoded.sourceEntry
  evidence.resourcePath = decoded.resourcePath
  evidence.missingArtMask = options.missingArtMask
  if (
    options.missingArtMask === undefined ||
    decoded.resolvedFields.weapon !== 1 ||
    decoded.resolvedFields.animation !== 0 ||
    decoded.resolvedFields.species !== legacy.resolvedFields.species ||
    decoded.resolvedFields.armor !== legacy.resolvedFields.armor ||
    decoded.resolvedFields.shield !== legacy.resolvedFields.shield ||
    decoded.visual.weapon !== 'Default' ||
    !decoded.normalization.changes.includes('missing-art-weapon-fallback')
  ) {
    return finish(
      'not-applicable',
      'Provided missing-art context does not establish the verified Stand weapon fallback',
    )
  }
  const visual = convertedObject.Visual
  const classes = record(visual) ? visual.classes : undefined
  const current = record(classes) ? classes.current : undefined
  if (!record(current)) return finish('conflict', 'Converted prototype has no current artwork descriptor')
  if (Object.hasOwn(current, 'artIdentityVersion')) {
    return finish('not-applicable', 'Explicit normalized or modder artwork identity is outside legacy repair')
  }
  // Unlike legacy Critter resources, Monster resources omit both art/monster
  // roots. This identifies the pre-fallback candidate, not the resolved file.
  const expectedResource = legacy.sourceEntry
    .replace(/^art[\\/]monster[\\/]/i, '')
    .replace(/[\\/]/g, '')
    .toLowerCase()
  if (typeof current.resource !== 'string' || current.resource.toLowerCase() !== expectedResource) {
    evidence.conflicts.push({
      path: 'Visual.classes.current.resource',
      expected: expectedResource,
      actual: current.resource,
    })
  }
  for (const key of ['type', 'name', 'armor', 'shield', 'animation', 'stage', 'frame', 'variant'] as const) {
    const expected = legacy.visual[key]
    const actual = (key === 'frame' || key === 'variant') && current[key] === undefined ? 0 : current[key]
    if (actual !== expected) evidence.conflicts.push({ path: `Visual.classes.current.${key}`, expected, actual })
  }
  if (current.palette !== undefined && current.palette !== legacy.visual.variant) {
    evidence.conflicts.push({
      path: 'Visual.classes.current.palette',
      expected: legacy.visual.variant,
      actual: current.palette,
    })
  }
  if (current.weapon !== legacy.visual.weapon && current.weapon !== decoded.visual.weapon) {
    evidence.conflicts.push({
      path: 'Visual.classes.current.weapon',
      expected: 'Unarmed or already corrected Default',
      actual: current.weapon,
    })
  }
  if (evidence.conflicts.length)
    return finish('conflict', 'Converted artwork differs from the verified legacy descriptor')
  if (current.weapon === decoded.visual.weapon)
    return finish('unchanged', 'Artwork already uses the verified Default Stand weapon')
  const object = structuredClone(convertedObject)
  const outputVisual = object.Visual as Record<string, unknown>,
    outputClasses = outputVisual.classes as Record<string, unknown>
  ;(outputClasses.current as Record<string, unknown>).weapon = decoded.visual.weapon
  evidence.changes.push({ path: 'Visual.classes.current.weapon', from: 'Unarmed', to: 'Default' })
  return {
    status: 'corrected',
    object,
    evidence: { ...evidence, reason: 'Recovered original AirElemental Stand missing-art weapon fallback' },
  }
}
