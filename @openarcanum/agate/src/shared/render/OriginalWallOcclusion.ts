// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Source-table interpreter for 00437E50 and the wall-request delegates.
 * Coordinates are original LOCATION axes, never the engine's transposed axes.
 * This is transient presentation state, not an object/sector registration grant.
 * Query order belongs to the host. Tracking uses modern string IDs rather than
 * pretending those IDs are native handles. No source Wall/Visual flags change.
 */
export type OriginalWallPoint = readonly [number, number]
export type OriginalWallSides = 0 | 2 | 4 | 6
export interface OriginalWallCell {
  readonly sourceFlags: number
  readonly offset: OriginalWallPoint
}
export interface OriginalWallPattern {
  readonly sourceFlags: number
  readonly flags: number
  readonly cellA: number
  readonly cellB: number
  readonly edgeA: number
  readonly edgeB: number
  readonly direction: number
  readonly suppress: readonly number[]
  readonly quadrantSuppress: readonly (readonly number[])[]
}
export interface OriginalWallOcclusionProfile {
  readonly format: 'openarcanum-original-wall-occlusion-profile'
  readonly version: 1
  readonly byteLength: 5328
  readonly enabled: boolean
  /** Includes the sixteen preceding bytes needed by signed negative remainders. */
  readonly quadrantWindow: readonly number[]
  readonly quadrantMasks: readonly number[]
  readonly cells: readonly OriginalWallCell[]
  readonly patterns: readonly OriginalWallPattern[]
  readonly directions: readonly OriginalWallPoint[]
}
export interface OriginalOcclusionWall {
  readonly id: string
  readonly rotation: number
  readonly wallFlags: number
  readonly location: OriginalWallPoint
  readonly sectorId: string
}
export interface OriginalWallOcclusionHost {
  /** Detached, ordered normal Wall query; host applies its own declared filter. */
  query(location: OriginalWallPoint): readonly OriginalOcclusionWall[]
  /** Read current scalar facts even for a previously tracked, now unqueried wall. */
  readWall(id: string): OriginalOcclusionWall
  normalizeRoof(location: OriginalWallPoint): OriginalWallPoint
}
export interface OriginalWallSideState {
  readonly id: string
  readonly sideFlags: OriginalWallSides
  readonly protected: boolean
  readonly sectorId: string
  readonly roofLocation: OriginalWallPoint
}
export interface OriginalWallChange {
  readonly id: string
  readonly sideFlags: OriginalWallSides
  readonly clearRenderFlags: 16777216
  readonly invalidate: true
}
export interface OriginalWallRoofRequest {
  readonly location: OriginalWallPoint
  readonly enabled: boolean
}
export interface OriginalWallOcclusionResult {
  readonly recomputed: boolean
  readonly enabled: boolean
  readonly anchor: OriginalWallPoint
  readonly mask: number
  readonly walls: readonly OriginalWallSideState[]
  readonly roofs: readonly { readonly location: OriginalWallPoint; readonly count: number }[]
  readonly changes: readonly OriginalWallChange[]
  readonly roofRequests: readonly OriginalWallRoofRequest[]
}

export class OriginalWallOcclusionError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_WALL_OCCLUSION'
  constructor(message: string) {
    super(message)
    this.name = 'OriginalWallOcclusionError'
  }
}
const profiles = new WeakSet<object>()
const fail = (message: string): never => {
  throw new OriginalWallOcclusionError(message)
}
const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value)
function uint(value: number, name: string): number {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) fail(`Invalid ${name}`)
  return value
}
function point(value: OriginalWallPoint, name = 'LOCATION'): OriginalWallPoint {
  if (!Array.isArray(value) || value.length !== 2) return fail(`Invalid ${name}`)
  return frozen([uint(value[0], name), uint(value[1], name)] as const)
}
function text(value: string, name: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512 || value.includes('\0'))
    fail(`Invalid ${name}`)
  return value
}

/** Parses private source bytes; contains no baked-in retail layout arrays. */
export function parseOriginalWallOcclusionProfile(input: Uint8Array): OriginalWallOcclusionProfile {
  let bytes: Uint8Array
  try {
    // Intrinsic typed-array operations reject Proxy receivers before user getters.
    const prototype = Object.getPrototypeOf(Uint8Array.prototype)
    const kind = Object.getOwnPropertyDescriptor(prototype, Symbol.toStringTag)!.get!.call(input)
    if (kind !== 'Uint8Array') return fail('Wall profile requires an intrinsic byte array')
    const length = Object.getOwnPropertyDescriptor(prototype, 'byteLength')!.get!.call(input) as number
    if (length !== 5328) return fail('Wall profile must contain exactly 5328 bytes')
    bytes = new Uint8Array(length)
    Uint8Array.prototype.set.call(bytes, input)
  } catch (error) {
    if (error instanceof OriginalWallOcclusionError) throw error
    return fail('Wall profile requires an intrinsic byte array')
  }
  const view = new DataView(bytes.buffer),
    base = 0x5a3e80
  const u32 = (address: number) => view.getUint32(address - base, true)
  const i32 = (address: number) => view.getInt32(address - base, true)
  const index = (value: number, maximum: number, name: string) => {
    if (value < 0 || value >= maximum) fail(`Invalid wall profile ${name}`)
    return value
  }
  const enabled = u32(0x5a3e90)
  if (enabled !== 0 && enabled !== 1) fail('Invalid wall profile enabled word')
  const cells: OriginalWallCell[] = []
  for (let n = 0; n < 27; n++) {
    const a = 0x5a3ea8 + n * 12
    cells.push(frozen({ sourceFlags: u32(a), offset: frozen([i32(a + 4), i32(a + 8)] as const) }))
  }
  const targets = (address: number, count: number) => {
    const out: number[] = []
    for (let n = 0; n < count; n++) {
      const value = i32(address + n * 4)
      if (value !== -1) index(value, 34, 'suppression index')
      out.push(value)
    }
    return frozen(out)
  }
  const patterns: OriginalWallPattern[] = []
  for (let n = 0; n < 34; n++) {
    const a = 0x5a3ff0 + n * 144
    const sourceFlags = u32(a)
    patterns.push(
      frozen({
        sourceFlags,
        flags: sourceFlags & 0xffff,
        cellA: index(i32(a + 4), 27, 'cell A'),
        cellB: index(i32(a + 8), 27, 'cell B'),
        edgeA: u32(a + 12),
        edgeB: u32(a + 16),
        direction: index(i32(a + 20), 8, 'direction'),
        suppress: targets(a + 24, 10),
        quadrantSuppress: frozen(Array.from({ length: 4 }, (_, q) => targets(a + 64 + q * 20, 5))),
      }),
    )
  }
  const directions = frozen(
    Array.from({ length: 8 }, (_, n) => frozen([i32(0x5a5310 + n * 4), i32(0x5a5330 + n * 4)] as const)),
  )
  const profile: OriginalWallOcclusionProfile = frozen({
    format: 'openarcanum-original-wall-occlusion-profile',
    version: 1,
    byteLength: 5328,
    enabled: enabled !== 0,
    quadrantWindow: frozen(Array.from(bytes.slice(0, 36))),
    quadrantMasks: frozen(Array.from(bytes.slice(36, 40))),
    cells: frozen(cells),
    patterns: frozen(patterns),
    directions,
  })
  profiles.add(profile)
  return profile
}

interface Tracked {
  id: string
  request: number
  sideFlags: OriginalWallSides
  protected: boolean
  sectorId: string
  roofLocation: OriginalWallPoint
}
interface Roof {
  location: OriginalWallPoint
  count: number
}
interface State {
  anchor: OriginalWallPoint
  mask: number
  walls: Map<string, Tracked>
  roofs: Map<string, Roof>
}
const key = (p: OriginalWallPoint) => `${p[0]},${p[1]}`
const empty = (): State => ({ anchor: frozen([0, 0] as const), mask: 0, walls: new Map(), roofs: new Map() })
function clone(state: State): State {
  return {
    anchor: state.anchor,
    mask: state.mask,
    walls: new Map<string, Tracked>(Array.from(state.walls, ([id, row]) => [id, { ...row }] as const)),
    roofs: new Map<string, Roof>(Array.from(state.roofs, ([id, row]) => [id, { ...row }] as const)),
  }
}
// Native LOCATION_MAKE is a signed 64-bit OR, not independent wrapping axes.
function pack(x: bigint, y: bigint): OriginalWallPoint {
  const value = BigInt.asUintN(64, x | (y << 32n))
  return frozen([Number(value & 0xffffffffn), Number(value >> 32n)] as const)
}
function wall(input: OriginalOcclusionWall): OriginalOcclusionWall {
  if (input === null || typeof input !== 'object') return fail('Invalid detached Wall row')
  const rotation = input.rotation
  if (!Number.isInteger(rotation) || rotation < 0 || rotation > 7) fail('Invalid Wall rotation')
  return frozen({
    id: text(input.id, 'Wall ID'),
    rotation,
    wallFlags: uint(input.wallFlags, 'Wall flags'),
    location: point(input.location),
    sectorId: text(input.sectorId, 'sector ID'),
  })
}

/**
 * Atomic local state publication on success; host callbacks must be synchronous,
 * read-only and nonreentrant. This does not roll back host side effects. Native
 * fixed-array capacities (256 walls/64 roof cells) are fail-closed bounds here.
 */
export class OriginalWallOcclusion {
  readonly #profile: OriginalWallOcclusionProfile
  #enabled: boolean
  #state: State = empty()
  #busy = false
  #disposed = false
  constructor(profile: OriginalWallOcclusionProfile) {
    if (!profiles.has(profile)) fail('Unbranded wall profile')
    this.#profile = profile
    this.#enabled = profile.enabled
  }
  #live(): void {
    if (this.#disposed) fail('Wall occlusion is disposed')
    if (this.#busy) fail('Wall occlusion callback reentry')
  }
  setEnabled(enabled: boolean): void {
    this.#live()
    if (typeof enabled !== 'boolean') fail('Invalid enabled state')
    this.#enabled = enabled
  }
  #result(
    state: State,
    recomputed: boolean,
    changes: OriginalWallChange[] = [],
    roofRequests: OriginalWallRoofRequest[] = [],
  ): OriginalWallOcclusionResult {
    return frozen({
      recomputed,
      enabled: this.#enabled,
      anchor: state.anchor,
      mask: state.mask,
      walls: frozen(
        Array.from(state.walls.values())
          .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
          .map(row =>
            frozen({
              id: row.id,
              sideFlags: row.sideFlags,
              protected: row.protected,
              sectorId: row.sectorId,
              roofLocation: row.roofLocation,
            }),
          ),
      ),
      roofs: frozen(Array.from(state.roofs.values()).map(row => frozen({ ...row }))),
      changes: frozen(changes),
      roofRequests: frozen(roofRequests),
    })
  }
  snapshot(): OriginalWallOcclusionResult {
    this.#live()
    return this.#result(this.#state, false)
  }

  refresh(location: OriginalWallPoint, host: OriginalWallOcclusionHost): OriginalWallOcclusionResult {
    this.#live()
    const captured = point(location)
    if (!this.#enabled) return this.#result(this.#state, false)
    this.#busy = true
    try {
      const query = (p: OriginalWallPoint): readonly OriginalOcclusionWall[] => {
        const rows = host.query(p)
        if (!Array.isArray(rows) || rows.length > 4096) return fail('Invalid bounded Wall query')
        const ids = new Set<string>(),
          out: OriginalOcclusionWall[] = []
        for (const row of rows) {
          const capturedWall = wall(row)
          if (ids.has(capturedWall.id)) fail('Duplicate Wall in query')
          ids.add(capturedWall.id)
          out.push(capturedWall)
        }
        return frozen(out)
      }
      let x = BigInt(captured[0]),
        y = BigInt(captured[1])
      let rx = Number((x - 2n) % 4n),
        ry = Number((y - 2n) % 4n)
      if (rx === 0) {
        for (const row of query(captured)) {
          if (row.rotation === 4 || row.rotation === 5) {
            x--
            rx = 3
          } else if (row.rotation === 2 || row.rotation === 3) {
            y--
            ry = 3
          }
        }
      } else if (ry === 0) {
        for (const row of query(captured))
          if (row.rotation === 2 || row.rotation === 3) {
            y--
            ry = 3
          }
      }
      x -= BigInt(rx)
      y -= BigInt(ry)
      const anchor = pack(x, y),
        mask = this.#profile.quadrantWindow[20 + rx + ry * 4]
      if (
        anchor[0] === this.#state.anchor[0] &&
        anchor[1] === this.#state.anchor[1] &&
        (this.#state.mask & mask) !== 0
      ) {
        return this.#result(this.#state, false)
      }
      const state = clone(this.#state),
        changes: OriginalWallChange[] = [],
        roofRequests: OriginalWallRoofRequest[] = []
      state.anchor = anchor
      state.mask = mask
      for (const row of state.walls.values()) row.request = (row.request & ~2) | 1
      const flags = this.#profile.patterns.map(row => row.flags),
        cellFlags = Array<number>(27).fill(0)
      const lists: (readonly OriginalOcclusionWall[])[][] = Array.from({ length: 34 }, () => [])
      const suppress = (targets: readonly number[]) => {
        for (const target of targets) {
          if (target === -1) break
          flags[target] |= 0x10000
        }
      }
      for (let n = 0; n < 34; n++) {
        if ((flags[n] & 0x10000) !== 0) continue
        const pattern = this.#profile.patterns[n],
          cell = this.#profile.cells[pattern.cellA],
          step = this.#profile.directions[pattern.direction]
        let qx = x + BigInt(cell.offset[0]) + BigInt(step[0]),
          qy = y + BigInt(cell.offset[1]) + BigInt(step[1])
        for (let j = 0; j < 3; j++) {
          const rows = query(pack(qx, qy))
          lists[n].push(rows)
          if (n < 22 && rows.length === 0) {
            flags[n] |= 0x20000
            if ((flags[n] & 1) === 0) break
          }
          qx += BigInt(step[0])
          qy += BigInt(step[1])
        }
        if (n < 22 && (flags[n] & 0x20000) === 0) {
          suppress(pattern.suppress)
          for (let q = 0; q < 4; q++)
            if ((mask & this.#profile.quadrantMasks[q]) !== 0) suppress(pattern.quadrantSuppress[q])
        }
      }
      const request = (row: OriginalOcclusionWall, type: number) => this.#request(state, row, type, host, roofRequests)
      for (let n = 0; n < 34; n++) {
        if ((flags[n] & 0x10000) !== 0 || (flags[n] & 1) === 0) continue
        let found = false
        for (const rows of lists[n])
          if (rows.length !== 0) {
            request(rows[0], 0)
            found = true
          }
        if (found) {
          const pattern = this.#profile.patterns[n]
          cellFlags[pattern.cellA] |= pattern.edgeA
          cellFlags[pattern.cellB] |= pattern.edgeB
        }
      }
      for (let n = 0; n < 27; n++) {
        if (cellFlags[n] === 0) continue
        const cell = this.#profile.cells[n]
        for (const row of query(pack(x + BigInt(cell.offset[0]), y + BigInt(cell.offset[1])))) {
          const rotation = row.rotation & ~1
          const type = cellFlags[n] & (rotation === 0 || rotation === 4 ? 3 : 0x30)
          if (type !== 0) request(row, type)
        }
      }
      this.#flush(state, host, changes, roofRequests)
      this.#state = state
      return this.#result(state, true, changes, roofRequests)
    } finally {
      this.#busy = false
    }
  }

  #request(
    state: State,
    row: OriginalOcclusionWall,
    type: number,
    host: OriginalWallOcclusionHost,
    roofRequests: OriginalWallRoofRequest[],
  ): void {
    let tracked = state.walls.get(row.id)
    if (tracked === undefined) {
      if (state.walls.size >= 256) fail('Wall tracking capacity exceeded')
      const roofLocation = point(host.normalizeRoof(row.location), 'roof LOCATION'),
        roofKey = key(roofLocation)
      let roof = state.roofs.get(roofKey)
      if (roof === undefined) {
        if (state.roofs.size >= 64) fail('Roof tracking capacity exceeded')
        roof = { location: roofLocation, count: 0 }
        state.roofs.set(roofKey, roof)
      }
      if (roof.count++ === 0) roofRequests.push(frozen({ location: roofLocation, enabled: true }))
      tracked = {
        id: row.id,
        request: 0,
        sideFlags: (row.wallFlags & 6) as OriginalWallSides,
        protected: (row.wallFlags & 1) !== 0,
        sectorId: row.sectorId,
        roofLocation,
      }
      state.walls.set(row.id, tracked)
    }
    tracked.request = type === 1 || type === 16 ? 6 : type === 2 || type === 32 ? 10 : 14
  }
  #flush(
    state: State,
    host: OriginalWallOcclusionHost,
    changes: OriginalWallChange[],
    roofRequests: OriginalWallRoofRequest[],
  ): void {
    for (const tracked of Array.from(state.walls.values()).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
      const current = wall(host.readWall(tracked.id))
      if (current.id !== tracked.id) fail('Wall identity changed during flush')
      tracked.protected = (current.wallFlags & 1) !== 0
      if ((tracked.request & 1) !== 0) {
        if (!tracked.protected)
          changes.push(frozen({ id: tracked.id, sideFlags: 0, clearRenderFlags: 16777216, invalidate: true }))
        const roofKey = key(tracked.roofLocation),
          roof = state.roofs.get(roofKey)!
        if (--roof.count === 0) {
          state.roofs.delete(roofKey)
          roofRequests.push(frozen({ location: roof.location, enabled: false }))
        }
        state.walls.delete(tracked.id)
      } else if ((tracked.request & 2) !== 0) {
        if (tracked.protected) tracked.sideFlags = (current.wallFlags & 6) as OriginalWallSides
        else {
          const sides = (tracked.request & 12) === 12 ? 6 : (tracked.request & 12) === 4 ? 2 : 4
          tracked.sideFlags = sides
          // Native compares the new side bits with the entire cleared word.
          if (sides !== (current.wallFlags & ~6) >>> 0)
            changes.push(frozen({ id: tracked.id, sideFlags: sides, clearRenderFlags: 16777216, invalidate: true }))
        }
        tracked.request &= ~2
      }
    }
  }
  reset(host: OriginalWallOcclusionHost): OriginalWallOcclusionResult {
    this.#live()
    this.#busy = true
    try {
      const state = clone(this.#state),
        changes: OriginalWallChange[] = [],
        roofs: OriginalWallRoofRequest[] = []
      for (const row of state.walls.values()) row.request = (row.request & ~2) | 1
      this.#flush(state, host, changes, roofs)
      state.anchor = frozen([0, 0] as const)
      state.mask = 0
      this.#state = state
      return this.#result(state, true, changes, roofs)
    } finally {
      this.#busy = false
    }
  }
  dispose(): void {
    this.#live()
    this.#state = empty()
    this.#disposed = true
  }
}
