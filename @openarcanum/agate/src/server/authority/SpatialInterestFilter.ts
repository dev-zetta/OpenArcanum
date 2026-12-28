// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Spatial Area-of-Interest (AOI) Filter (`SpatialInterestFilter`)
 *
 * Culls distant map entities (`npcs`, `managedNpcs`, `generatedNpcs`, `doors`,
 * `containers`, `conversationTargets`, `groundItems`, `nativePickupTargets`,
 * `scriptTargets`, `objectLights`, `worldNpcs`, `visibleTraps`) outside a remote
 * multiplayer peer's `±aoiRadiusTiles` square (`default 192 tiles = 3x3 sectors`)
 * while preserving:
 *  - Global party `actors`, `players` roster, `sharedQuests`, `worldClock`, and `overland`.
 *  - All cross-roster invariant closures required by `AuthorityClient.receiveSnapshot`
 *    (`combat.actors`, `scriptEyeCandy.actors`, `spellEyeCandy.actors`,
 *    `originalFloatingSpeech.actors`, `resources.actors`, and `critterTerrain.objects`).
 */

import type { GameplaySnapshot } from '../../shared/AuthorityProtocol'
import { DEFAULT_AOI_RADIUS_TILES } from './DedicatedHostPolicy'

export { DEFAULT_AOI_RADIUS_TILES }

function isWithinSquareAoi(loc: unknown, centerX: number, centerY: number, radiusTiles: number): boolean {
  if (!Array.isArray(loc) || loc.length < 2) return true
  const x = loc[0]
  const y = loc[1]
  if (typeof x !== 'number' || typeof y !== 'number') return true
  return Math.abs(x - centerX) <= radiusTiles && Math.abs(y - centerY) <= radiusTiles
}

function readRowId(row: unknown): string {
  return row && typeof row === 'object' && typeof (row as { id?: unknown }).id === 'string'
    ? (row as { id: string }).id
    : ''
}

function readRowLocation(row: unknown): unknown {
  if (!row || typeof row !== 'object') return undefined
  const rec = row as { location?: unknown; tile?: unknown }
  return rec.location ?? rec.tile
}

/**
 * Filters an `AuthoritySnapshot` to a remote peer's `±radiusTiles` AOI around `centerTile`,
 * maintaining strict referential closure across `resources`, `critterTerrain`, `combat`,
 * and `eyeCandy` rosters.
 */
export function filterWorldSnapshotByAoi<T extends Record<string, unknown>>(
  snapshot: T,
  centerTile: readonly [number, number],
  radiusTiles: number,
): T {
  if (radiusTiles <= 0 || !Number.isFinite(radiusTiles)) return snapshot
  const cx = centerTile[0]
  const cy = centerTile[1]
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) return snapshot

  // Build mandatory critter closure so combat/eyecandy/speech references never dangle
  const mustKeepCritterIds = new Set<string>()
  if (Array.isArray(snapshot.actors)) {
    for (const a of snapshot.actors) {
      const id = readRowId(a)
      if (id) mustKeepCritterIds.add(id)
    }
  }
  const combat = snapshot.combat as { actors?: readonly unknown[] } | undefined
  if (Array.isArray(combat?.actors)) {
    for (const a of combat.actors) {
      const id = readRowId(a)
      if (id) mustKeepCritterIds.add(id)
    }
  }
  for (const field of ['scriptEyeCandy', 'spellEyeCandy', 'originalFloatingSpeech'] as const) {
    const box = snapshot[field] as { actors?: readonly unknown[] } | undefined
    if (Array.isArray(box?.actors)) {
      for (const a of box.actors) {
        const id = readRowId(a)
        if (id) mustKeepCritterIds.add(id)
      }
    }
  }

  const filterCritterList = <R>(rows: readonly R[]): readonly R[] => {
    let dropped = false
    const kept: R[] = []
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!
      const id = readRowId(row)
      if ((id && mustKeepCritterIds.has(id)) || isWithinSquareAoi(readRowLocation(row), cx, cy, radiusTiles)) {
        kept.push(row)
      } else {
        dropped = true
      }
    }
    return dropped ? kept : rows
  }

  const rawNpcs = Array.isArray(snapshot.npcs) ? snapshot.npcs : []
  const nextNpcs = filterCritterList(rawNpcs)

  const rawManaged = snapshot.managedNpcs as { version: number; objects: readonly unknown[] } | undefined
  const nextManagedObjects = rawManaged ? filterCritterList(rawManaged.objects) : undefined

  const rawGenerated = snapshot.generatedNpcs as
    | { version: number; templates: readonly unknown[]; objects: readonly unknown[] }
    | undefined
  // Generated NPC birth lineage (`validateGeneratedNpcTimeline`) must retain
  // previously disclosed births across AOI transitions (`SnapshotDeltaEncoder`
  // elides unchanged rows to 0 delta bytes).
  const nextGeneratedObjects = rawGenerated?.objects

  const visiblePublicCritterIds = new Set<string>(mustKeepCritterIds)
  for (const r of nextNpcs) {
    const id = readRowId(r)
    if (id) visiblePublicCritterIds.add(id)
  }
  if (nextManagedObjects) {
    for (const r of nextManagedObjects) {
      const id = readRowId(r)
      if (id) visiblePublicCritterIds.add(id)
    }
  }
  if (nextGeneratedObjects) {
    for (const r of nextGeneratedObjects) {
      const id = readRowId(r)
      if (id) visiblePublicCritterIds.add(id)
    }
  }

  const rawResources = snapshot.resources as { actors?: readonly unknown[] } | undefined
  let nextResources = rawResources
  if (rawResources && Array.isArray(rawResources.actors)) {
    const filteredActors = rawResources.actors.filter(r => visiblePublicCritterIds.has(readRowId(r)))
    if (filteredActors.length !== rawResources.actors.length) {
      nextResources = { ...rawResources, actors: filteredActors }
    }
  }

  const rawTerrain = snapshot.critterTerrain as { version: number; objects: readonly unknown[] } | undefined
  let nextTerrain = rawTerrain
  if (rawTerrain && Array.isArray(rawTerrain.objects)) {
    const filteredTerrain = rawTerrain.objects.filter(r => visiblePublicCritterIds.has(readRowId(r)))
    if (filteredTerrain.length !== rawTerrain.objects.length) {
      nextTerrain = { ...rawTerrain, objects: filteredTerrain }
    }
  }

  const filterSpatialList = <R>(rows: readonly R[] | undefined): readonly R[] | undefined => {
    if (!Array.isArray(rows)) return rows
    let dropped = false
    const kept: R[] = []
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!
      if (isWithinSquareAoi(readRowLocation(row), cx, cy, radiusTiles)) {
        kept.push(row)
      } else {
        dropped = true
      }
    }
    return dropped ? kept : rows
  }

  const nextDoors = filterSpatialList(snapshot.doors as readonly unknown[] | undefined)
  const nextContainers = filterSpatialList(snapshot.containers as readonly unknown[] | undefined)
  const nextConvTargets = filterSpatialList(snapshot.conversationTargets as readonly unknown[] | undefined)
  const nextGroundItems = filterSpatialList(snapshot.groundItems as readonly unknown[] | undefined)
  const nextScriptTargets = filterSpatialList(snapshot.scriptTargets as readonly unknown[] | undefined)
  const hasNativePickup = Object.hasOwn(snapshot, 'nativePickupTargets')
  const nextNativePickup = hasNativePickup
    ? filterSpatialList(snapshot.nativePickupTargets as readonly unknown[] | undefined)
    : undefined

  const rawLights = snapshot.objectLights as { lights?: readonly unknown[] } | null | undefined
  let nextLights = rawLights
  if (rawLights && Array.isArray(rawLights.lights)) {
    const filteredLights = filterSpatialList(rawLights.lights)
    if (filteredLights !== rawLights.lights) {
      nextLights = { ...rawLights, lights: filteredLights }
    }
  }

  if (
    nextNpcs === rawNpcs &&
    nextManagedObjects === rawManaged?.objects &&
    nextGeneratedObjects === rawGenerated?.objects &&
    nextResources === rawResources &&
    nextTerrain === rawTerrain &&
    nextDoors === snapshot.doors &&
    nextContainers === snapshot.containers &&
    nextConvTargets === snapshot.conversationTargets &&
    nextGroundItems === snapshot.groundItems &&
    nextScriptTargets === snapshot.scriptTargets &&
    (!hasNativePickup || nextNativePickup === snapshot.nativePickupTargets) &&
    nextLights === rawLights
  ) {
    return snapshot
  }

  const out: Record<string, unknown> = { ...snapshot }
  out.npcs = nextNpcs
  if (rawManaged && nextManagedObjects) {
    out.managedNpcs =
      nextManagedObjects === rawManaged.objects ? rawManaged : { ...rawManaged, objects: nextManagedObjects }
  }
  if (rawGenerated && nextGeneratedObjects) {
    out.generatedNpcs =
      nextGeneratedObjects === rawGenerated.objects ? rawGenerated : { ...rawGenerated, objects: nextGeneratedObjects }
  }
  if (nextResources !== undefined) out.resources = nextResources
  if (nextTerrain !== undefined) out.critterTerrain = nextTerrain
  if (nextDoors !== undefined) out.doors = nextDoors
  if (nextContainers !== undefined) out.containers = nextContainers
  if (nextConvTargets !== undefined) out.conversationTargets = nextConvTargets
  if (nextGroundItems !== undefined) out.groundItems = nextGroundItems
  if (nextScriptTargets !== undefined) out.scriptTargets = nextScriptTargets
  if (hasNativePickup) out.nativePickupTargets = nextNativePickup
  if (Object.hasOwn(snapshot, 'objectLights')) out.objectLights = nextLights
  return out as T
}

/**
 * Filters a remote peer's `GameplaySnapshot` (`worldNpcs` and `visibleTraps`) to `±radiusTiles`
 * around `centerTile`, keeping `partyActors`, `sharedQuests`, `overland`, and `worldClock` global.
 */
export function filterGameplaySnapshotByAoi(
  snapshot: GameplaySnapshot,
  mapId: string,
  centerTile: readonly [number, number],
  radiusTiles: number,
): GameplaySnapshot {
  if (radiusTiles <= 0 || !Number.isFinite(radiusTiles)) return snapshot
  const cx = centerTile[0]
  const cy = centerTile[1]
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) return snapshot

  const filteredTraps = snapshot.visibleTraps.filter(
    t => t.mapId === mapId && isWithinSquareAoi(t.location, cx, cy, radiusTiles),
  )
  const rawNpcs = snapshot.worldNpcs
  const filteredNpcs = Array.isArray(rawNpcs)
    ? rawNpcs.filter(n => n.mapId === mapId && isWithinSquareAoi(n.location, cx, cy, radiusTiles))
    : rawNpcs

  if (
    filteredTraps.length === snapshot.visibleTraps.length &&
    (!Array.isArray(rawNpcs) || filteredNpcs?.length === rawNpcs.length)
  ) {
    return snapshot
  }

  return {
    ...snapshot,
    visibleTraps: filteredTraps,
    ...(filteredNpcs !== undefined ? { worldNpcs: filteredNpcs } : {}),
  }
}
