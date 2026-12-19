// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import type Entity from '../shared/entity/Entity'
import type GameWorld from '../shared/GameWorld'
import type GameMap from './Map'
import type Scene from './Scene'
import type Sprite from './Sprite'
import type { VisualClass } from '../shared/entity/components/Visual'
import Prototype from '../shared/entity/Prototype'
import Wall from '../shared/entity/components/Wall'
import Flags from '../shared/Flags'
import {
  OriginalWallOcclusion,
  parseOriginalWallOcclusionProfile,
  type OriginalWallOcclusionProfile,
  type OriginalOcclusionWall,
  type OriginalWallOcclusionResult,
  type OriginalWallSides,
} from '../shared/render/OriginalWallOcclusion'

const DESCRIPTOR = 'rules/OriginalWallOcclusion.json'
const SHA = /^[0-9a-f]{64}$/
function invalid(detail: string): never {
  throw new Error(`Invalid original wall occlusion ${detail}`)
}
const hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex')
function record(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Reflect.ownKeys(value).length === keys.length &&
    keys.every(key => {
      const field = Object.getOwnPropertyDescriptor(value, key)
      return field && Object.hasOwn(field, 'value')
    })
  )
}
function bytes(value: unknown, maximum: number): Uint8Array {
  try {
    const prototype = Object.getPrototypeOf(Uint8Array.prototype)
    if (Object.getOwnPropertyDescriptor(prototype, Symbol.toStringTag)!.get!.call(value) !== 'Uint8Array')
      return invalid('byte supplier')
    const length = Object.getOwnPropertyDescriptor(prototype, 'byteLength')!.get!.call(value) as number
    if (length > maximum) return invalid('file bound')
    const copy = new Uint8Array(length)
    Uint8Array.prototype.set.call(copy, value as Uint8Array)
    return copy
  } catch {
    return invalid('byte supplier')
  }
}
function contained(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    !/[\\\x00-\x1f\x7f:]/.test(value) &&
    value.split('/').every(part => part && part !== '.' && part !== '..')
  )
}
export interface WallOcclusionContent {
  readonly identity: string
  readonly mode: 'constant-alpha'
  readonly profile: OriginalWallOcclusionProfile
}
/** An absent opt-in retains the old renderer. An invalid present opt-in never
 * becomes silent absence: read raw bytes instead of loadJsonFile's null fallback.
 * The immutable identity covers this visual profile only, not server state. */
export async function loadWallOcclusionContent(reader: {
  loadFile(path: string): Promise<string | Uint8Array | null>
}): Promise<WallOcclusionContent | null> {
  const read = reader.loadFile.bind(reader),
    raw = await read(DESCRIPTOR)
  if (raw === null) return null
  const descriptorBytes = typeof raw === 'string' ? new TextEncoder().encode(raw) : bytes(raw, 16384)
  if (descriptorBytes.length > 16384) invalid('descriptor bound')
  let value: unknown
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(descriptorBytes))
  } catch {
    return invalid('descriptor JSON')
  }
  if (
    !record(value, ['format', 'version', 'profile', 'mode', 'tables']) ||
    value.format !== 'openarcanum-original-wall-occlusion' ||
    value.version !== 1 ||
    value.profile !== 'native-wall-occlusion-v1' ||
    value.mode !== 'constant-alpha' ||
    !record(value.tables, ['path', 'sha256']) ||
    !contained(value.tables.path) ||
    typeof value.tables.sha256 !== 'string' ||
    !SHA.test(value.tables.sha256)
  )
    invalid('descriptor')
  const path = value.tables.path as string,
    expected = value.tables.sha256 as string
  const supplied = await read(path)
  if (supplied === null || typeof supplied === 'string') invalid('missing table bytes')
  const source = bytes(supplied, 5328)
  if (source.length !== 5328 || hash(source) !== expected) invalid('table hash or length')
  const profile = parseOriginalWallOcclusionProfile(source)
  return Object.freeze({
    identity: hash(JSON.stringify(['openarcanum-wall-visual-v1', hash(descriptorBytes), expected])),
    mode: 'constant-alpha',
    profile,
  })
}

interface Binding {
  readonly entity: Entity
  readonly lease: ReturnType<GameWorld['entityManager']['captureEntityAllocation']>
  readonly wall: Entity['wall']
  legacyPrototype: Prototype | null
}
const LEGACY_WALL_STAGES = Object.freeze([
  'North',
  'NorthEast',
  'East',
  'SouthEast',
  'South',
  'SouthWest',
  'West',
  'NorthWest',
])
function legacyWallRotation(art: VisualClass | undefined): number | null {
  if (
    art?.type !== 'Wall' ||
    art.rawId !== undefined ||
    Object.hasOwn(art, 'rawId') ||
    art.artIdentityVersion !== undefined ||
    Object.hasOwn(art, 'artIdentityVersion') ||
    !Object.hasOwn(art, 'stage')
  )
    return null
  const stage: unknown = Object.getOwnPropertyDescriptor(art, 'stage')?.value
  if (typeof stage !== 'string') return null
  const rotation = LEGACY_WALL_STAGES.indexOf(stage)
  return rotation === -1 ? null : rotation
}
function wallRotation(art: VisualClass | undefined): number {
  // Component proxies expose inherited fields through get(), without a has()
  // trap. Read the effective value and separately detect own undefined values.
  const rawId = art?.rawId
  if (art && (rawId !== undefined || Object.hasOwn(art, 'rawId'))) {
    if (typeof rawId === 'number' && Number.isInteger(rawId) && rawId >= 0 && rawId <= 0xffffffff && rawId >>> 28 === 1)
      return (rawId >>> 11) & 7
  } else {
    // Legacy Converter/arcanum/artid.cpp stores AWallArtId.direction (bits
    // 11..13) as getDirectionName(AMovementDirection). These eight names retain
    // that rotation even though the legacy resource/category path is lossy.
    // Numeric zero was omitted by that serializer: absent stage is ambiguous
    // after prototype inheritance and must not be reconstructed as North.
    const rotation = legacyWallRotation(art)
    if (rotation !== null) return rotation
  }
  throw new Error('Wall occlusion requires the original Wall ART identity or an explicit legacy Wall stage')
}
function flagsAdmissionError(entity: Entity, detail: string): never {
  const identity = typeof entity.id === 'string' ? entity.id.slice(0, 96) : '<invalid>'
  const source = typeof entity.sourcePath === 'string' ? entity.sourcePath.slice(0, 160) : '<none>'
  throw new Error(
    `Wall occlusion requires Wall flags or an empty legacy Wall prototype: ${detail}; object=${identity}; source=${source}`,
  )
}
/** World-owned visual adapter. Native table interpretation is shared; this
 * adapter uses the current modern loaded Wall bucket order and string IDs.
 * Current snapshot/frame PC position is a modern presentation policy, separate
 * from native queued/captured-LOCATION refresh chronology and Find admission. */
export default class WallOcclusion {
  private scene: Scene | null
  private world: GameWorld | null
  private map: GameMap | null = null
  private kernel: OriginalWallOcclusion | null = null
  private bindings = new Map<string, Binding>()
  private sideFlags = new Map<string, OriginalWallSides>()
  private applied = new Set<Sprite>()
  private result: OriginalWallOcclusionResult | null = null
  private error: string | null = null
  private disposed = false
  constructor(
    scene: Scene,
    private readonly content: WallOcclusionContent,
    world: GameWorld,
  ) {
    this.scene = scene
    this.world = world
  }
  private live(): GameWorld {
    const world = this.world
    if (
      this.disposed ||
      !world ||
      !this.scene ||
      this.scene.client.world !== world ||
      this.scene.gameEngine.world !== world
    )
      throw new Error('Wall occlusion world expired')
    return world
  }
  activate(map: GameMap): void {
    const world = this.live()
    if (map.world !== world || world.maps.get(map.id) !== map)
      throw new Error('Wall occlusion requires a canonical map')
    this.reset()
    this.map = map
    this.kernel = new OriginalWallOcclusion(this.content.profile)
  }
  reset(): void {
    for (const sprite of this.applied) if (!sprite.iso.destroyed) sprite.setWallOcclusion(null)
    this.applied.clear()
    this.bindings.clear()
    this.sideFlags.clear()
    this.kernel?.dispose()
    this.kernel = null
    this.result = null
    this.error = null
    this.scene?.roofLayer?.setWallOcclusionFades([])
    this.map = null
  }
  private describe(entity: Entity): OriginalOcclusionWall {
    const map = this.map!,
      world = this.live(),
      identity = entity.id
    if (
      entity.manager !== world.entityManager ||
      world.entityManager.entities.get(identity) !== entity ||
      entity.map !== map ||
      entity.base.type !== 'Wall'
    )
      throw new Error('Wall occlusion allocation changed')
    let binding = this.bindings.get(identity)
    if (!binding) {
      binding = {
        entity,
        lease: world.entityManager.captureEntityAllocation(entity),
        wall: entity.wall,
        legacyPrototype: null,
      }
      this.bindings.set(identity, binding)
    }
    if (binding.entity !== entity || !binding.lease.isCurrent()) throw new Error('Wall occlusion allocation expired')
    if (binding.wall !== entity.wall) throw new Error('Wall occlusion Wall component changed')
    const art = entity.visual?.classes.current,
      rotation = wallRotation(art)
    const location = entity.base.location,
      wall = entity.wall
    let wallFlags = 0
    if (wall === undefined) {
      const prototypeId = entity.base.prototype,
        prototype = world.entityManager.prototypes.get(String(prototypeId))
      if (legacyWallRotation(art) === null) flagsAdmissionError(entity, 'missing typed flags for a nonlegacy visual')
      if (!Number.isSafeInteger(prototypeId) || prototypeId <= 0 || prototypeId > 0xffffffff)
        flagsAdmissionError(entity, 'prototype ID is not a positive uint32 number')
      if (!(prototype instanceof Prototype))
        flagsAdmissionError(entity, 'canonical Manager prototype is missing or not a Prototype')
      if (prototype.manager !== world.entityManager) flagsAdmissionError(entity, 'prototype belongs to another Manager')
      // loadPrototype registers its key without assigning Prototype.id. The
      // source Base.prototype is the numeric identity retained by that path.
      if (prototype.base?.prototype !== prototypeId)
        flagsAdmissionError(entity, 'prototype Base.prototype does not match the numeric registry key')
      if (prototype.base.type !== 'Wall') flagsAdmissionError(entity, 'prototype Base.type is not Wall')
      if (prototype.wall !== undefined || prototype.components.includes(Wall))
        flagsAdmissionError(entity, 'prototype retains a Wall component')
      if (entity.components.includes(Wall))
        flagsAdmissionError(entity, 'instance retains a Wall component without its alias')
      if (binding.legacyPrototype && binding.legacyPrototype !== prototype)
        throw new Error('Wall occlusion legacy Wall prototype changed')
      binding.legacyPrototype = prototype
      // The legacy converter emits all four known Wall masks only when set,
      // then removes empty components (entity_base.cpp1011..1038 and
      // resource_converter.cpp680..686/816..821). Absence on both instance
      // and canonical prototype therefore supplies zero for these masks only;
      // it does not recover or assert the complete original source DWORD.
    } else {
      if (!(wall instanceof Wall) || !(wall.flags instanceof Flags))
        flagsAdmissionError(entity, 'present Wall component or flags has the wrong runtime type')
      for (const [name, bit] of [
        ['TransDisallow', 1],
        ['TransLeft', 2],
        ['TransRight', 4],
        ['TransAll', 8],
      ] as const)
        if (wall.flags.has(name)) wallFlags |= bit
    }
    const sides = this.sideFlags.get(identity)
    if (sides !== undefined) wallFlags = (wallFlags & ~6) | sides
    return Object.freeze({
      id: identity,
      rotation,
      wallFlags,
      location: Object.freeze([location.y, location.x] as const),
      sectorId: `${location.sectorY},${location.sectorX}`,
    })
  }
  refresh(runtimeLocation: readonly [number, number]): OriginalWallOcclusionResult | null {
    this.live()
    const map = this.map,
      kernel = this.kernel
    if (!map || !kernel) return null
    if (this.error) return null
    if (map.world !== this.world || this.world?.maps.get(map.id) !== map)
      throw new Error('Wall occlusion active map changed')
    try {
      const result = kernel.refresh([runtimeLocation[1], runtimeLocation[0]], {
        query: point => {
          const x = point[1],
            y = point[0]
          if (x >= map.width * 64 || y >= map.height * 64) return []
          const tile = map.getTile(x, y)
          if (!tile) throw new Error('Wall occlusion ray leaves loaded terrain')
          const walls = tile.Wall as Record<string, Entity> | undefined
          return Object.values(walls || {})
            .filter(
              entity => !entity.base.flags.has('Destroyed') && !(entity.scriptOff ?? entity.base.flags.has('Off')),
            )
            .map(entity => this.describe(entity))
        },
        readWall: identity => {
          const binding = this.bindings.get(identity)
          if (!binding) throw new Error('Wall occlusion lost a tracked allocation')
          return this.describe(binding.entity)
        },
        // Nonnegative, bounded map geometry. Native4395E0 proof is separate
        // from this modern host's four-by-four roof-cell addressing.
        normalizeRoof: point => Object.freeze([point[0] - (point[0] % 4) + 2, point[1] - (point[1] % 4) + 2] as const),
      })
      for (const change of result.changes) this.sideFlags.set(change.id, change.sideFlags)
      for (const row of result.walls) this.sideFlags.set(row.id, row.sideFlags)
      const active = new Set<Sprite>()
      for (const [identity, sides] of this.sideFlags) {
        const binding = this.bindings.get(identity)
        if (!binding?.lease.isCurrent()) throw new Error('Wall occlusion allocation expired')
        // Cached anchors still require current map/type/ART facts. A live
        // allocation alone does not authorize reusing an old visual binding.
        this.describe(binding.entity)
        const sprite = binding.entity.visual?.classes.current?.sprite
        if (sprite && !sprite.iso.destroyed) {
          // A setter can change presentation before failing. Register it for
          // baseline cleanup before invoking it, including first-time sprites.
          this.applied.add(sprite)
          sprite.setWallOcclusion(sides)
          active.add(sprite)
        }
      }
      for (const sprite of this.applied) if (!active.has(sprite) && !sprite.iso.destroyed) sprite.setWallOcclusion(null)
      this.applied = active
      this.result = result
      this.scene?.roofLayer?.setWallOcclusionFades(
        result.roofs.map(roof => [roof.location[1], roof.location[0]] as const),
      )
      const tracked = new Set(result.walls.map(row => row.id))
      for (const identity of this.bindings.keys())
        if (!tracked.has(identity)) {
          this.bindings.delete(identity)
          this.sideFlags.delete(identity)
        }
      return result
    } catch (error) {
      // Runtime coverage/allocation failure retains baseline graphics and one
      // bounded diagnostic; it cannot crash every subsequent render frame.
      const detail = error instanceof Error ? error.message : String(error)
      this.reset()
      this.error = detail.slice(0, 512)
      return null
    }
  }
  snapshot() {
    return Object.freeze({
      identity: this.content.identity,
      mode: this.content.mode,
      disposed: this.disposed,
      mapId: this.map?.id || null,
      policy: 'modern-current-pc-loaded-wall-buckets',
      error: this.error,
      walls: this.result?.walls || Object.freeze([]),
      roofs: this.result?.roofs || Object.freeze([]),
    })
  }
  dispose(): void {
    if (this.disposed) return
    this.reset()
    this.world = null
    this.scene = null
    this.disposed = true
  }
}
