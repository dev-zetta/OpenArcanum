import type { Position } from '../server/authority/AuthorityTypes'
import { isRecord, isInteger } from './SessionTypes'
import type { OriginalSourcePose, OriginalDirection } from '../shared/ai/OriginalLocomotion'

/** Public pose only. Intent, scores and behavior-tree state stay on the server. */
export interface SnapshotNpc {
  id: string
  location: Position
  movement: null | { from: Position; to: Position; elapsedMs: number; durationMs: number; mode: 'walk' | 'run' }
  sourcePose: OriginalSourcePose | null
}

function position(value: unknown): value is Position {
  return Array.isArray(value) && value.length === 2 && value.every(item => isInteger(item) && item >= 0)
}

/** Exact announced native frame/offset. It grants no local movement or AI
 * authority, and never exposes routes, cadence queues or source clip tables. */
export function readNpcSourcePose(value: unknown): OriginalSourcePose | null {
  if (value === null) return null
  if (!isRecord(value) || Object.keys(value).length !== 3 || !Array.isArray(value.screenOffset) || value.screenOffset.length !== 2 ||
      !value.screenOffset.every(coordinate => isInteger(coordinate) && coordinate >= -2147483648 && coordinate <= 2147483647) ||
      !isInteger(value.direction) || value.direction < 0 || value.direction > 7 || !Object.hasOwn(value, 'animation')) throw new Error('Invalid authoritative NPC source pose')
  let animation: OriginalSourcePose['animation'] = null
  if (value.animation !== null) {
    const row = value.animation
    if (!isRecord(row) || Object.keys(row).length !== 4 || row.mode !== 'walk' && row.mode !== 'run' ||
        !isInteger(row.frame) || row.frame < 0 || row.frame > 31 || !isInteger(row.frameDurationMs) || row.frameDurationMs < 30 || row.frameDurationMs > 800 ||
        !isInteger(row.elapsedFrameMs) || row.elapsedFrameMs < 0 || row.elapsedFrameMs >= row.frameDurationMs) throw new Error('Invalid authoritative NPC source animation')
    animation = { mode: row.mode, frame: row.frame, frameDurationMs: row.frameDurationMs, elapsedFrameMs: row.elapsedFrameMs }
  }
  return { screenOffset: [...value.screenOffset] as [number, number], direction: value.direction as OriginalDirection, animation }
}

/** Validate the wire shape before any renderer or map state is changed. */
export function snapshotNpcs(value: unknown): SnapshotNpc[] {
  if (!Array.isArray(value) || value.length > 4096) throw new Error('Invalid authoritative NPC poses')
  const ids = new Set<string>()
  return value.map(row => {
    if (!isRecord(row) || Object.keys(row).length !== 4 || typeof row.id !== 'string' || !row.id ||
        row.id.length > 1024 || ids.has(row.id) || !position(row.location) || !Object.hasOwn(row, 'movement')) {
      throw new Error('Invalid authoritative NPC pose')
    }
    ids.add(row.id)
    const sourcePose = readNpcSourcePose(row.sourcePose)
    let poseMovement: SnapshotNpc['movement'] = null
    if (row.movement !== null) {
      if (sourcePose !== null) throw new Error('Authoritative NPC supplied conflicting movement projections')
      const movement = row.movement
      if (!isRecord(movement) || Object.keys(movement).length !== 5 || !position(movement.from) || !position(movement.to) ||
          (movement.mode !== 'walk' && movement.mode !== 'run') ||
          !isInteger(movement.elapsedMs) || movement.elapsedMs < 0 || !isInteger(movement.durationMs) || movement.durationMs < 1 ||
          movement.elapsedMs >= movement.durationMs || movement.from[0] !== row.location[0] || movement.from[1] !== row.location[1] ||
          Math.max(Math.abs(movement.to[0] - movement.from[0]), Math.abs(movement.to[1] - movement.from[1])) !== 1) {
        throw new Error('Invalid authoritative NPC movement')
      }
      poseMovement = { from: [...movement.from] as Position, to: [...movement.to] as Position,
        elapsedMs: movement.elapsedMs, durationMs: movement.durationMs, mode: movement.mode }
    }
    return { id: row.id, location: [...row.location] as Position, movement: poseMovement, sourcePose }
  })
}
