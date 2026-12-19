// SPDX-License-Identifier: GPL-3.0-or-later
// Original 439D30/43A1A0/43A030 and Roof ART accessors, independently checked
// against the retail PE. This is local presentation state, not a sector writer.
export type OriginalRoofPoint = readonly [number, number]
export interface OriginalRoofShades {
  readonly full: number
  readonly partial: number
  readonly transparent: number
}
export interface OriginalRoofOcclusionProfile {
  readonly format: 'openarcanum-original-roof-occlusion-profile'
  readonly version: 1
  readonly coverage: readonly number[]
  readonly shades: OriginalRoofShades
}
export interface OriginalRoofHost {
  /** Original axes, normalized to the 4x4 cell center. FFFFFFFF is a covered
   * empty cell. Unloaded/unproved sectors must return covered:false. */
  readRoof(location: OriginalRoofPoint): { readonly covered: true; readonly aid: number } | { readonly covered: false }
}
export interface OriginalRoofCell {
  readonly location: OriginalRoofPoint
  readonly sourceAid: number
  readonly aid: number
}
export interface OriginalRoofChange extends OriginalRoofCell {
  readonly previousAid: number
}
export interface OriginalRoofSnapshot {
  readonly enabled: boolean
  readonly cells: readonly OriginalRoofCell[]
}
export interface OriginalRoofResult extends OriginalRoofSnapshot {
  readonly changes: readonly OriginalRoofChange[]
}
export interface OriginalRoofFadeRequest {
  readonly location: OriginalRoofPoint
  readonly enabled: boolean
}

const profiles = new WeakSet<object>()
const MAX_CELLS = 65536,
  MAX_READS = MAX_CELLS * 8,
  MAX_REQUESTS = 8192
const EMPTY = 0xffffffff,
  FILL = 0x2000,
  FADE = 0x1000
const frozen = Object.freeze
const invalid = (message: string): never => {
  throw new Error(`Original roof occlusion: ${message}`)
}
function uint(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 0 || value > 0xffffffff) invalid(`Invalid ${label}`)
  return value
}
function point(value: OriginalRoofPoint): OriginalRoofPoint {
  if (!Array.isArray(value) || value.length !== 2) invalid('Invalid original LOCATION')
  return frozen([uint(value[0], 'LOCATION X'), uint(value[1], 'LOCATION Y')] as const)
}
const key = (location: OriginalRoofPoint) => `${location[0]},${location[1]}`
/** LOCATION_MAKE combines signed 64-bit expressions with OR. At the uint32
 * edge, X carry/borrow can change the high word; independent axis wrap differs. */
function pack(x: bigint, y: bigint): OriginalRoofPoint {
  const value = BigInt.asUintN(64, x | (y << 32n))
  return frozen([Number(value & 0xffffffffn), Number(value >> 32n)] as const)
}
export function normalizeOriginalRoofLocation(value: OriginalRoofPoint): OriginalRoofPoint {
  const location = point(value)
  return frozen([location[0] - (location[0] % 4) + 2, location[1] - (location[1] % 4) + 2] as const)
}
export function originalRoofPiece(aid: number): number {
  uint(aid, 'Roof ART identity')
  return aid >>> 28 === 10 ? ((aid >>> 14) & 31) + (aid & 1 ? 9 : 0) : -1
}
export function originalRoofFill(aid: number): boolean {
  return originalRoofPiece(aid) !== -1 && (aid & FILL) !== 0
}
export function originalRoofFade(aid: number): boolean {
  return originalRoofPiece(aid) !== -1 && (aid & FADE) !== 0
}

export function parseOriginalRoofOcclusionProfile(
  input: Uint8Array,
  shades: OriginalRoofShades,
): OriginalRoofOcclusionProfile {
  const typed = Object.getPrototypeOf(Uint8Array.prototype)
  const kind = Object.getOwnPropertyDescriptor(typed, Symbol.toStringTag)!.get!.call(input)
  if (kind !== 'Uint8Array' || Object.getOwnPropertyDescriptor(typed, 'byteLength')!.get!.call(input) !== 208)
    invalid('Expected208 original coverage bytes')
  const buffer = Object.getOwnPropertyDescriptor(typed, 'buffer')!.get!.call(input)
  try {
    Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength')!.get!.call(buffer)
  } catch {
    invalid('Shared/detached coverage bytes are unsupported')
  }
  const copy = new Uint8Array(208)
  Uint8Array.prototype.set.call(copy, input)
  if (!shades || typeof shades !== 'object') invalid('Missing source shade bytes')
  const captured = { full: shades.full, partial: shades.partial, transparent: shades.transparent }
  for (const value of Object.values(captured))
    if (!Number.isInteger(value) || value < 0 || value > 255) invalid('Invalid source shade byte')
  const profile: OriginalRoofOcclusionProfile = frozen({
    format: 'openarcanum-original-roof-occlusion-profile',
    version: 1,
    coverage: frozen(Array.from(copy)),
    shades: frozen(captured),
  })
  profiles.add(profile)
  return profile
}
function profile(value: OriginalRoofOcclusionProfile): void {
  if (!profiles.has(value)) invalid('Unbranded roof profile')
}

/** Native 439140 ART alpha bytes, before the independently specified window /
 * ART/video clipping path. These are not an unqualified bilinear shader plan. */
export function originalRoofShadeCorners(
  value: OriginalRoofOcclusionProfile,
  piece: number,
): readonly [number, number, number, number] {
  profile(value)
  if (!Number.isInteger(piece) || piece < 0 || piece > 12) invalid('Invalid Roof segment')
  const { full: f, partial: p, transparent: t } = value.shades
  const corners: readonly (readonly [number, number, number, number])[] = [
    [t, p, p, t],
    [p, f, p, t],
    [t, p, f, p],
    [p, f, f, p],
    [p, p, t, t],
    [f, f, p, p],
    [p, p, f, f],
    [t, t, p, p],
    [f, f, f, f],
    [p, t, t, p],
    [f, p, t, p],
    [p, t, p, f],
    [f, p, p, f],
  ]
  return frozen(corners[piece]!)
}
function desiredFill(piece: number, x: number, y: number): boolean {
  switch (piece) {
    case 0:
      return y > 1 && x < 3
    case 1:
      return x < 3
    case 2:
      return y > 1
    case 3:
      return x < 3 || y > 1
    case 4:
      return x < 3 && y < 3
    case 5:
      return x < 3 || y < 3
    case 6:
      return x > 1 || y > 1
    case 7:
      return x > 1 && y > 1
    case 8:
      return true
    case 9:
      return x > 1 && y < 3
    case 10:
      return y < 3
    case 11:
      return x > 1
    case 12:
      return x > 1 || y < 3
    default:
      return invalid('Unsupported Roof segment')
  }
}
const blocked: Readonly<Record<number, readonly number[]>> = frozen({
  1: frozen([0, 1, 4]),
  3: frozen([0, 2, 7]),
  5: frozen([9, 11, 7]),
  7: frozen([4, 10, 9]),
})
interface Source {
  readonly location: OriginalRoofPoint
  readonly aid: number
}
interface Context {
  readonly host: OriginalRoofHost
  readonly sources: Map<string, Source>
  readonly cells: Map<string, OriginalRoofCell>
  readonly changes: OriginalRoofChange[]
  readonly observed: Map<string, number>
  readonly capture: boolean
  reads: number
}

/** Bounded synchronous, read-only host callbacks. A successful operation
 * publishes its private override map atomically. Callback faults roll back
 * local pending state, not host side effects. Limits are modern admission;
 * original recursion/sector-cache allocation behavior is not reproduced. */
export class OriginalRoofOcclusion {
  readonly #profile: OriginalRoofOcclusionProfile
  #sources = new Map<string, Source>()
  #cells = new Map<string, OriginalRoofCell>()
  #enabled = true
  #busy = false
  #disposed = false
  constructor(value: OriginalRoofOcclusionProfile) {
    profile(value)
    this.#profile = value
  }
  #live(): void {
    if (this.#disposed) invalid('Disposed roof state')
    if (this.#busy) invalid('Host callback reentry')
  }
  setEnabled(enabled: boolean): void {
    this.#live()
    if (typeof enabled !== 'boolean') invalid('Invalid enabled state')
    this.#enabled = enabled
  }
  #context(host: OriginalRoofHost, capture: boolean): Context {
    if (!host || typeof host.readRoof !== 'function') invalid('Missing synchronous source host')
    return {
      host,
      capture,
      sources: capture ? new Map(this.#sources) : this.#sources,
      cells: capture ? new Map(this.#cells) : this.#cells,
      changes: [],
      observed: new Map(),
      reads: 0,
    }
  }
  #read(context: Context, value: OriginalRoofPoint): OriginalRoofCell {
    if (++context.reads > MAX_READS) invalid('Source read limit exceeded')
    const location = normalizeOriginalRoofLocation(value),
      id = key(location),
      result = context.host.readRoof(location)
    if (!result || result.covered !== true) return invalid(`Uncovered roof cell ${id}`)
    const sourceAid = uint(result.aid, 'source Roof ART identity'),
      piece = originalRoofPiece(sourceAid)
    if (sourceAid !== EMPTY && (piece < 0 || piece > 12)) invalid('Invalid source Roof ART identity/segment')
    const source = context.sources.get(id),
      observed = context.observed.get(id)
    if ((source && source.aid !== sourceAid) || (observed !== undefined && observed !== sourceAid))
      invalid(`Source Roof ART changed at ${id}`)
    context.observed.set(id, sourceAid)
    if (context.capture && !source) {
      if (context.sources.size >= MAX_CELLS) invalid('Source cell limit exceeded')
      context.sources.set(id, frozen({ location, aid: sourceAid }))
    }
    return context.cells.get(id) || frozen({ location, sourceAid, aid: sourceAid })
  }
  #write(context: Context, previous: OriginalRoofCell, aid: number): void {
    if (context.changes.length >= MAX_CELLS) invalid('Roof write limit exceeded')
    const row = frozen({ location: previous.location, sourceAid: previous.sourceAid, aid: aid >>> 0 })
    context.changes.push(frozen({ ...row, previousAid: previous.aid }))
    if (row.aid === row.sourceAid) context.cells.delete(key(row.location))
    else context.cells.set(key(row.location), row)
  }
  #snapshot(cells: Map<string, OriginalRoofCell>): OriginalRoofSnapshot {
    return frozen({
      enabled: this.#enabled,
      cells: frozen(
        Array.from(cells.values()).sort((a, b) => a.location[1] - b.location[1] || a.location[0] - b.location[0]),
      ),
    })
  }
  #change(host: OriginalRoofHost, operation: (context: Context) => void): OriginalRoofResult {
    this.#live()
    this.#busy = true
    try {
      const context = this.#context(host, true)
      operation(context)
      const result = frozen({ ...this.#snapshot(context.cells), changes: frozen(context.changes) })
      this.#sources = context.sources
      this.#cells = context.cells
      return result
    } finally {
      this.#busy = false
    }
  }
  refresh(value: OriginalRoofPoint, host: OriginalRoofHost): OriginalRoofResult {
    const location = point(value)
    return this.#change(host, context => {
      const initial = this.#read(context, location)
      if (initial.aid === EMPTY) return
      const fill = desiredFill(originalRoofPiece(initial.aid), location[0] % 4, location[1] % 4)
      if (fill === originalRoofFill(initial.aid)) return
      const pending: { location: OriginalRoofPoint; direction: number }[] = [
        { location: normalizeOriginalRoofLocation(location), direction: -1 },
      ]
      while (pending.length) {
        if (pending.length > MAX_READS) invalid('Flood stack limit exceeded')
        const current = pending.pop()!,
          row = this.#read(context, current.location)
        if (
          row.aid === EMPTY ||
          originalRoofFill(row.aid) === fill ||
          blocked[current.direction]?.includes(originalRoofPiece(row.aid))
        )
          continue
        this.#write(context, row, ((row.aid & ~FILL) | (fill ? FILL : 0)) >>> 0)
        const x = BigInt(current.location[0]),
          y = BigInt(current.location[1])
        // Reverse push preserves native recursive write order, including the
        // final -Y tail-recursion branch, without consuming the JS call stack.
        pending.push(
          { location: pack(x, y - 4n), direction: 7 },
          { location: pack(x, y + 4n), direction: 3 },
          { location: pack(x - 4n, y), direction: 1 },
          { location: pack(x + 4n, y), direction: 5 },
        )
      }
    })
  }
  applyFades(requests: readonly OriginalRoofFadeRequest[], host: OriginalRoofHost): OriginalRoofResult {
    if (!Array.isArray(requests) || requests.length > MAX_REQUESTS) invalid('Invalid bounded fade requests')
    const captured = requests.map(request => {
      if (!request || typeof request.enabled !== 'boolean') invalid('Invalid fade request')
      return frozen({ location: point(request.location), enabled: request.enabled })
    })
    return this.#change(host, context => {
      for (const request of captured) {
        const row = this.#read(context, request.location)
        if (originalRoofFade(row.aid) === request.enabled) continue
        // The original fade-on wrapper attempts an unchanged FFFFFFFF write
        // for a covered empty cell. Preserve the ordered attempt in changes.
        const aid = row.aid === EMPTY ? EMPTY : ((row.aid & ~FADE) | (request.enabled ? FADE : 0)) >>> 0
        this.#write(context, row, aid)
      }
    })
  }
  aid(value: OriginalRoofPoint, host: OriginalRoofHost): number {
    const location = point(value)
    this.#live()
    this.#busy = true
    try {
      return this.#read(this.#context(host, false), location).aid
    } finally {
      this.#busy = false
    }
  }
  covers(value: OriginalRoofPoint, groundType: number, checkFaded: boolean, host: OriginalRoofHost): boolean {
    const location = point(value)
    uint(groundType, 'ground ART type')
    if (typeof checkFaded !== 'boolean') invalid('Invalid faded coverage option')
    this.#live()
    if (!this.#enabled || groundType !== 0) return false
    this.#busy = true
    try {
      const row = this.#read(this.#context(host, false), pack(BigInt(location[0]) + 3n, BigInt(location[1]) + 3n))
      if (row.aid === EMPTY || originalRoofFill(row.aid)) return false
      const piece = originalRoofPiece(row.aid),
        x = Number((BigInt(location[0]) + 3n) % 4n),
        y = Number((BigInt(location[1]) + 3n) % 4n)
      return this.#profile.coverage[piece * 16 + y * 4 + x] !== 0 && (checkFaded || !originalRoofFade(row.aid))
    } finally {
      this.#busy = false
    }
  }
  snapshot(): OriginalRoofSnapshot {
    this.#live()
    return this.#snapshot(this.#cells)
  }
  reset(): void {
    this.#live()
    this.#sources.clear()
    this.#cells.clear()
  }
  dispose(): void {
    if (this.#disposed) return
    this.#live()
    this.#sources.clear()
    this.#cells.clear()
    this.#disposed = true
  }
}
