// SPDX-License-Identifier: GPL-3.0-or-later
/** Numeric4273B0 only. Handles and query lifetime belong to the real caller. */
export interface OriginalActorSceneryLocation {
  readonly low: number
  readonly high: number
}
export interface OriginalActorSceneryHost<Handle extends object> {
  withObjects<T>(at: OriginalActorSceneryLocation, mask: 1 | 2, body: (rows: readonly Handle[]) => T): T
  currentArt(handle: Handle): number
  validatePortal(handle: Handle): void
  locationInDirection(at: OriginalActorSceneryLocation, direction: number): OriginalActorSceneryLocation | null
}
const freeze = Object.freeze
function word(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff)
    throw Error('Original scenery: DWORD artwork required')
  return value
}
/** Actual502880, including families with fixed zero and the two shift9 cases. */
export function originalActorSceneryArtRotation(value: number): number {
  const aid = word(value),
    family = aid >>> 28
  if (family === 0 || family === 5 || family === 6 || family === 8 || family === 10 || family === 11) return 0
  return (aid >>> (family === 9 || family === 14 ? 9 : 11)) & 7
}
/** Actual4273B0. Complete current Wall list precedes Portal2 or the reverse
 * facing neighbor Wall1 list. A hard piece beats any earlier soft piece. */
export function queryOriginalActorScenery<Handle extends object>(
  at: OriginalActorSceneryLocation,
  direction: number,
  host: OriginalActorSceneryHost<Handle>,
): Readonly<{ matched: 0 | 1; target: Handle | null }> {
  if (!Number.isInteger(direction) || direction < 0 || direction > 7)
    throw Error('Original scenery: admitted direction0..7 required')
  const result = (matched: 0 | 1, target: Handle | null = null) => freeze({ matched, target })
  if ((direction & 1) === 0) return result(0)
  const walls = (point: OriginalActorSceneryLocation, expected: number) =>
    host.withObjects(point, 1, rows => {
      let soft = false
      for (let i = 0; i < rows.length; i++) {
        const aid = word(host.currentArt(rows[i]!)),
          rotation = originalActorSceneryArtRotation(aid),
          facing = rotation & 1 ? rotation : rotation + 1
        if (facing !== expected) continue
        const piece = aid >>> 28 === 1 ? (aid >>> 14) & 63 : 0 //503A60 returns0 outside Wall ART.
        switch (piece) {
          case 9:
          case 11:
          case 12:
          case 15:
          case 16:
          case 20:
            return 'hard'
          case 10:
          case 13:
          case 14:
          case 17:
          case 18:
          case 19:
            soft = true
        }
      }
      return soft ? 'soft' : 'none'
    })
  const portal = (point: OriginalActorSceneryLocation) =>
    host.withObjects(point, 2, rows => {
      const first = rows[0] ?? null
      if (first !== null) host.validatePortal(first)
      return first
    })
  const current = walls(at, direction)
  if (current === 'hard') return result(0)
  if (current === 'soft') return result(1, portal(at))
  const next = host.locationInDirection(at, direction)
  if (next === null) return result(0)
  const shifted = walls(next, (direction + 4) & 7)
  if (shifted === 'hard') return result(0)
  if (shifted === 'soft') return result(1, portal(next))
  return result(0)
}
