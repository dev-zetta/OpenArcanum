import type { Position } from '../server/authority/AuthorityTypes'
import { isRecord, isInteger } from './SessionTypes'
import type { OriginalSourcePose } from '../shared/ai/OriginalLocomotion'
import { readOriginalSourcePose } from '../shared/render/OriginalSourcePose'
import { readOriginalNpcBodyPose, type OriginalNpcBodyPose } from '../shared/render/OriginalNpcBodyPose'
import { readOriginalNpcLifecycle, type OriginalNpcLifecycle } from '../shared/render/OriginalNpcLifecycle'

/** Public pose only. Intent, scores and behavior-tree state stay on the server. */
export interface SnapshotNpc {
  id: string
  location: Position
  movement: null | { from: Position; to: Position; elapsedMs: number; durationMs: number; mode: 'walk' | 'run' }
  sourcePose: OriginalSourcePose | null
  sourceBody?: OriginalNpcBodyPose
  sourceLifecycle?: OriginalNpcLifecycle
}

function position(value: unknown): value is Position {
  return Array.isArray(value) && value.length === 2 && value.every(item => isInteger(item) && item >= 0)
}

/** Exact announced native frame/offset. It grants no local movement or AI
 * authority, and never exposes routes, cadence queues or source clip tables. */
export function readNpcSourcePose(value: unknown): OriginalSourcePose | null {
  try {
    return readOriginalSourcePose(value)
  } catch {
    throw new Error('Invalid authoritative NPC source pose')
  }
}

/** Optional controlled-actor presentation. Null/absence retains the ordinary
 * segment projection; native pose and modern interpolation are exclusive. */
export function readActorSourcePose(actor: object): OriginalSourcePose | null | undefined {
  const field = Object.getOwnPropertyDescriptor(actor, 'sourcePose')
  if (!field) {
    if ('sourcePose' in actor) throw new Error('Authoritative player source pose must be own data')
    return undefined
  }
  if (!Object.hasOwn(field, 'value')) throw new Error('Authoritative player source pose must be own data')
  const pose = readOriginalSourcePose(field.value)
  if (pose !== null) {
    const movement = Object.getOwnPropertyDescriptor(actor, 'movement')
    if (movement ? !Object.hasOwn(movement, 'value') || movement.value != null : 'movement' in actor)
      throw new Error('Authoritative player supplied conflicting movement projections')
  }
  return pose
}

/** Validate the wire shape before any renderer or map state is changed. */
export function snapshotNpcs(value: unknown): SnapshotNpc[] {
  if (!Array.isArray(value) || value.length > 4096) throw new Error('Invalid authoritative NPC poses')
  const ids = new Set<string>()
  return value.map(input => {
    if (!isRecord(input) || ![Object.prototype, null].includes(Object.getPrototypeOf(input)))
      throw new Error('Invalid authoritative NPC pose')
    const keys = [
      'id',
      'location',
      'movement',
      'sourcePose',
      ...(Object.hasOwn(input, 'sourceBody') ? ['sourceBody'] : []),
      ...(Object.hasOwn(input, 'sourceLifecycle') ? ['sourceLifecycle'] : []),
    ]
    if (Reflect.ownKeys(input).length !== keys.length) throw new Error('Invalid authoritative NPC pose')
    const row: Record<string, unknown> = Object.create(null)
    for (const key of keys) {
      const d = Object.getOwnPropertyDescriptor(input, key)
      if (!d || !Object.hasOwn(d, 'value')) throw new Error('Invalid authoritative NPC pose')
      row[key] = d.value
    }
    if (
      Object.keys(row).length !== keys.length ||
      typeof row.id !== 'string' ||
      !row.id ||
      row.id.length > 1024 ||
      ids.has(row.id) ||
      !position(row.location) ||
      !Object.hasOwn(row, 'movement')
    ) {
      throw new Error('Invalid authoritative NPC pose')
    }
    ids.add(row.id)
    const sourcePose = readNpcSourcePose(row.sourcePose)
    const sourceBody = Object.hasOwn(row, 'sourceBody') ? readOriginalNpcBodyPose(row.sourceBody) : undefined
    if (sourceBody && (sourcePose !== null || row.movement !== null))
      throw new Error('Authoritative NPC supplied conflicting body projections')
    const sourceLifecycle = Object.hasOwn(row, 'sourceLifecycle')
      ? readOriginalNpcLifecycle(row.sourceLifecycle)
      : undefined
    if (sourceBody?.profile === 'source-npc-body-v1' && !sourceLifecycle)
      throw new Error('Authoritative Source NPC body omitted its lifecycle')
    if (sourceLifecycle) {
      if (sourceLifecycle.corpseApplied && sourceBody?.profile !== 'source-npc-body-v1')
        throw new Error('Authoritative NPC corpse requires its Source body')
      if (
        sourceLifecycle.corpseApplied &&
        (!sourceBody ||
          ![7, 17, 18, 19].includes((sourceBody.currentAid >>> 6) & 31) ||
          ((sourceBody.currentAid >>> 14) & 31) !== sourceBody.frameCount - 1)
      )
        throw new Error('Authoritative NPC corpse requires its terminal death frame')
    }
    let poseMovement: SnapshotNpc['movement'] = null
    if (row.movement !== null) {
      if (sourcePose !== null) throw new Error('Authoritative NPC supplied conflicting movement projections')
      const movement = row.movement
      if (
        !isRecord(movement) ||
        Object.keys(movement).length !== 5 ||
        !position(movement.from) ||
        !position(movement.to) ||
        (movement.mode !== 'walk' && movement.mode !== 'run') ||
        !isInteger(movement.elapsedMs) ||
        movement.elapsedMs < 0 ||
        !isInteger(movement.durationMs) ||
        movement.durationMs < 1 ||
        movement.elapsedMs >= movement.durationMs ||
        movement.from[0] !== row.location[0] ||
        movement.from[1] !== row.location[1] ||
        Math.max(Math.abs(movement.to[0] - movement.from[0]), Math.abs(movement.to[1] - movement.from[1])) !== 1
      ) {
        throw new Error('Invalid authoritative NPC movement')
      }
      poseMovement = {
        from: [...movement.from] as Position,
        to: [...movement.to] as Position,
        elapsedMs: movement.elapsedMs,
        durationMs: movement.durationMs,
        mode: movement.mode,
      }
    }
    return {
      id: row.id,
      location: [...row.location] as Position,
      movement: poseMovement,
      sourcePose,
      ...(sourceBody ? { sourceBody } : {}),
      ...(sourceLifecycle ? { sourceLifecycle } : {}),
    }
  })
}
