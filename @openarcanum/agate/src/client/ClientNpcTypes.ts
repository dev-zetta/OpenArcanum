import type { Position } from '../server/authority/AuthorityTypes'
import { isRecord, isInteger } from './SessionTypes'

/** Public pose only. Intent, scores and behavior-tree state stay on the server. */
export interface SnapshotNpc {
  id: string
  location: Position
  movement: null | { from: Position; to: Position; elapsedMs: number; durationMs: number }
}

function position(value: unknown): value is Position {
  return Array.isArray(value) && value.length === 2 && value.every(item => isInteger(item) && item >= 0)
}

/** Validate the wire shape before any renderer or map state is changed. */
export function snapshotNpcs(value: unknown): SnapshotNpc[] {
  if (!Array.isArray(value) || value.length > 4096) throw new Error('Invalid authoritative NPC poses')
  const ids = new Set<string>()
  return value.map(row => {
    if (!isRecord(row) || Object.keys(row).length !== 3 || typeof row.id !== 'string' || !row.id ||
        row.id.length > 1024 || ids.has(row.id) || !position(row.location) || !Object.hasOwn(row, 'movement')) {
      throw new Error('Invalid authoritative NPC pose')
    }
    ids.add(row.id)
    let poseMovement: SnapshotNpc['movement'] = null
    if (row.movement !== null) {
      const movement = row.movement
      if (!isRecord(movement) || Object.keys(movement).length !== 4 || !position(movement.from) || !position(movement.to) ||
          !isInteger(movement.elapsedMs) || movement.elapsedMs < 0 || !isInteger(movement.durationMs) || movement.durationMs < 1 ||
          movement.elapsedMs >= movement.durationMs || movement.from[0] !== row.location[0] || movement.from[1] !== row.location[1] ||
          Math.max(Math.abs(movement.to[0] - movement.from[0]), Math.abs(movement.to[1] - movement.from[1])) !== 1) {
        throw new Error('Invalid authoritative NPC movement')
      }
      poseMovement = { from: [...movement.from] as Position, to: [...movement.to] as Position,
        elapsedMs: movement.elapsedMs, durationMs: movement.durationMs }
    }
    return { id: row.id, location: [...row.location] as Position, movement: poseMovement }
  })
}
