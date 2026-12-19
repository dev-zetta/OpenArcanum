// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  exactKeys,
  validPosition,
  position,
  type AuthorityEntity,
  type AuthorityMap,
  type Position,
} from './AuthorityTypes'
import { authorityMaps, authorityMapId } from './AuthorityWorldScope'
import AuthorityGroundLedger, {
  type AuthorityGroundTile,
  type AuthorityGroundEvent,
  type AuthorityGroundResolveContext,
  type AuthorityGroundLedgerSnapshot,
} from './AuthorityGroundLedger'
import type InventoryOwnership from './InventoryOwnership'
import type { ItemRecord, OwnershipSnapshot, OwnershipTransaction } from './InventoryOwnership'
import type AuthorityItemTransactions from './AuthorityItemTransactions'

const FLAGS =
  'Destroyed Off Flat Text SeeThrough ShootThrough Translucent Shrunk DontDraw Invisible NoBlock ClickThrough Inventory Dynamic ProvidesCover HasOverlays HasUnderlays Wading WaterWalking Stoned DontLight TextFloater Invulnerable Extinct TrapPc TrapSpotted DisallowWading MultiplayerLock Frozen AnimatedDead Teleported'.split(
    ' ',
  )
const safeId = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part !== '.' && part !== '..')
const samePose = (a: AuthorityGroundTile, b: AuthorityGroundTile) =>
  a.mapId === b.mapId && a.location[0] === b.location[0] && a.location[1] === b.location[1]
const sector = (pose: AuthorityGroundTile) => ({
  mapId: pose.mapId,
  sector: [Math.floor(pose.location[0] / 64), Math.floor(pose.location[1] / 64)] as const,
})
function fail(detail: string): never {
  throw new Error(`Owned ground order: ${detail}`)
}
function bits(names: readonly string[]): number {
  let value = 0
  for (const name of names) {
    const bit = FLAGS.indexOf(name)
    if (bit < 0) fail(`unsupported flag ${name}`)
    value = (value | (2 ** bit)) >>> 0
  }
  return value
}
interface Pending {
  readonly poses: Map<string, AuthorityGroundTile>
  readonly offsets?: Map<string, readonly [number, number]>
  readonly destroyed?: ReadonlySet<string>
  readonly draft?: ScriptTransactionDraft
}

/** Modern authored whole-Generic transfers. This is an explicitly partial
 * owned item universe, never a native loaded-world/Near query capability.
 * Native bootstrap and its overlays must receive their own source admission. */
export default class OwnedGroundOrder {
  readonly ledger: AuthorityGroundLedger
  private readonly records = new Map<string, ItemRecord>()
  private readonly checks: (() => void)[] = []
  private readonly pending = new WeakMap<object, Pending>()
  private readonly drafts = new WeakSet<ScriptTransactionDraft>()
  private readonly maps: ReadonlyMap<string, AuthorityMap>
  private disposed = false

  constructor(
    value: unknown,
    readonly ownership: InventoryOwnership,
    private readonly manager: Manager,
    private readonly transactions: AuthorityItemTransactions,
  ) {
    if (
      !exactKeys(value, ['format', 'version', 'items']) ||
      value.format !== 'openarcanum-owned-ground-order' ||
      value.version !== 1 ||
      !Array.isArray(value.items) ||
      value.items.length < 1 ||
      value.items.length > 4096 ||
      !value.items.every(safeId) ||
      new Set(value.items).size !== value.items.length ||
      !(manager instanceof Manager) ||
      manager.gameEngine.options.headless !== true ||
      manager.systems.size
    )
      fail('explicit owned item declaration and authoritative Manager required')
    ownership.validateCurrent()
    this.maps = new Map(authorityMaps(ownership.bindingMap).map(map => [authorityMapId(map)!, map]))
    const initial: {
      id: string
      pose: AuthorityGroundTile
      ground: boolean
      flags: readonly string[]
      prototype: number
    }[] = []
    for (const id of value.items) {
      const record = ownership.items.get(id),
        entity = record?.entity
      if (
        !record ||
        !entity ||
        record.nativeItem ||
        record.mutableGold ||
        record.dynamicItem ||
        record.dynamicGold ||
        record.generatedOwner ||
        !record.movable ||
        !record.groundCapable ||
        !ownership.groundSupported(entity) ||
        entity.base.type !== 'Generic' ||
        !record.initialLocation ||
        !this.maps.has(authorityMapId(entity.map)!) ||
        manager.entities.get(entity.id) !== (entity as unknown as Entity)
      )
        fail('item is outside the reviewed authored Generic transfer universe')
      this.records.set(id, record)
      const base = entity.base,
        item = entity.item,
        visual = entity.visual,
        runtimeId = entity.id,
        sourcePath = entity.sourcePath,
        prototype = manager.prototypes.get(String(base.prototype)),
        prototypeId = base.prototype
      this.checks.push(() => {
        if (
          this.disposed ||
          ownership.items.get(id) !== record ||
          record.entity !== entity ||
          entity.id !== runtimeId ||
          entity.sourcePath !== sourcePath ||
          entity.base !== base ||
          entity.item !== item ||
          entity.visual !== visual ||
          base.type !== 'Generic' ||
          base.prototype !== prototypeId ||
          manager.prototypes.get(String(prototypeId)) !== prototype
        )
          fail('retained item allocation/source changed')
      })
      initial.push({
        id,
        pose: this.livePose(entity),
        ground: entity.ground === true,
        flags: [...base.flags],
        prototype: prototypeId,
      })
    }
    // Every current authored transferable Generic is declared. Other item
    // families retain their separate existing services and cannot share piles.
    for (const [id, record] of ownership.items)
      if (
        record.groundCapable &&
        record.entity.base.type === 'Generic' &&
        record.entity.item.groundTransferSupported === true &&
        !record.nativeItem &&
        !this.records.has(id)
      )
        fail('owned transfer declaration omits an item')
    const loadedSectors = [...this.maps].flatMap(([mapId, map]) => {
      const region = map.loadedSectorRegion
      if (!region || region.width * region.height > 4096) fail('explicit loaded geometry required')
      return Array.from({ length: region.width * region.height }, (_, i) => ({
        mapId,
        sector: [region.x + (i % region.width), region.y + Math.floor(i / region.width)] as const,
      }))
    })
    const events: AuthorityGroundEvent[] = []
    for (const row of initial) {
      events.push({ kind: 'find-attach', id: row.id, sector: sector(row.pose) })
      if (row.ground) events.push({ kind: 'loaded-insert', id: row.id, tile: row.pose })
    }
    this.ledger = new AuthorityGroundLedger({
      manager,
      maps: this.maps,
      resolve: (id, context) => this.resolve(id, context),
      initializer: {
        profile: 'owned-explicit-history-v1',
        identity: createHash('sha256')
          .update(JSON.stringify(['owned-transfer-items-v1', value, initial]))
          .digest('hex'),
        loadedSectors,
        events,
        assertCurrent: () => this.assertSources(),
      },
    })
  }
  private assertSources(): void {
    for (const check of this.checks) check()
  }
  private livePose(entity: AuthorityEntity): AuthorityGroundTile {
    const mapId = authorityMapId(entity.map),
      location = position(entity)
    if (!mapId || !validPosition(location)) fail('invalid retained physical pose')
    return { mapId, location }
  }
  private resolve(id: string, context: AuthorityGroundResolveContext) {
    const record = this.records.get(id)
    if (!record) return null
    this.assertSources()
    const entity = record.entity,
      pending = context.phase === 'candidate' && context.token ? this.pending.get(context.token) : undefined
    let flags = [...entity.base.flags]
    const destroyed = pending?.destroyed ? pending.destroyed.has(id) : this.ownership.isDestroyed(id, pending?.draft)
    if (pending?.destroyed || destroyed) {
      flags = record.initialBaseFlags!.filter(flag => !destroyed || flag !== 'Inventory')
      if (destroyed && !flags.includes('Destroyed')) flags.push('Destroyed')
    }
    let baseFlags = bits(flags)
    if (typeof entity.scriptOff === 'boolean') baseFlags = (entity.scriptOff ? baseFlags | 2 : baseFlags & ~2) >>> 0
    const offset = entity.base.offset,
      screenOffset = pending?.offsets?.get(id) ?? ([offset?.x ?? 0, offset?.y ?? 0] as const)
    return {
      entity,
      facts: { id, type: 14, baseFlags, screenOffset, currentArtId: entity.visual?.getCurrent().rawId ?? null },
      pose: pending?.poses.get(id) ?? this.livePose(entity),
      assertCurrent: () => this.assertSources(),
    }
  }
  supports(id: string): boolean {
    return !this.disposed && this.records.has(id)
  }
  canShare(first: string, second: string): boolean {
    return this.supports(first) && this.supports(second)
  }
  private checkMembership(snapshot: AuthorityGroundLedgerSnapshot, ownership: OwnershipSnapshot): void {
    const states = new Map(ownership.items.map(row => [row.id, row])),
      tombstones = new Map(ownership.destroyed.map(row => [row.id, row]))
    const loaded = new Map(snapshot.loaded.flatMap(row => row.ids.map(id => [id, row.tile] as const)))
    const find = new Map(snapshot.find.flatMap(row => row.ids.map(id => [id, row.sector] as const)))
    for (const [id, record] of this.records) {
      const row = states.get(id),
        tombstone = tombstones.get(id)
      if (!row) fail('saved ownership omits a declared item')
      const savedPose = row.nativePose
      if (!savedPose) fail('saved ownership omits retained physical pose')
      const mapId = savedPose.mapId ?? authorityMapId(record.initialMap)!,
        location = savedPose.location
      if (!location || !validPosition(location)) fail('saved owned physical pose is invalid')
      const pose = { mapId, location },
        member = loaded.get(id),
        attachment = find.get(id),
        expectedSector = sector(pose)
      if (
        !attachment ||
        attachment.mapId !== mapId ||
        attachment.sector[0] !== expectedSector.sector[0] ||
        attachment.sector[1] !== expectedSector.sector[1] ||
        (member && !samePose(member, pose)) ||
        (!tombstone && (row.parent === null ? !member : !!member))
      )
        fail('ordered membership disagrees with saved ownership')
    }
  }
  validateCurrent(): void {
    this.assertSources()
    this.ledger.validateCurrent()
    this.checkMembership(this.ledger.snapshot(), this.ownership.checkpointStates())
  }
  snapshot(): AuthorityGroundLedgerSnapshot {
    this.validateCurrent()
    return this.ledger.snapshot()
  }
  orderIds(mapId: string, location: Position): readonly string[] {
    return this.ledger.queryLoaded({ mapId, location }, 1 << 14, 3)
  }
  orderRows<T extends { id: string; location: Position; mapId?: string }>(rows: readonly T[]): T[] {
    const active = authorityMapId(this.ownership.map)!,
      rank = new Map<string, number>()
    for (const row of rows)
      for (const [index, id] of this.orderIds(row.mapId ?? active, row.location).entries()) rank.set(id, index)
    return [...rows].sort(
      (a, b) =>
        (a.mapId ?? active).localeCompare(b.mapId ?? active) ||
        a.location[1] - b.location[1] ||
        a.location[0] - b.location[0] ||
        (rank.get(a.id) ?? 4096) - (rank.get(b.id) ?? 4096) ||
        a.id.localeCompare(b.id),
    )
  }
  prepareTransfer(
    id: string,
    map: AuthorityMap,
    location: Position,
    dropping: boolean,
  ): { transaction: OwnershipTransaction; discard(): void } {
    this.validateCurrent()
    const token = {},
      pose = { mapId: authorityMapId(map)!, location: [...location] as Position }
    const entity = this.records.get(id)?.entity,
      offset = entity?.base.offset
    if (!entity) fail('transfer omits a declared allocation')
    const nextOffset: readonly [number, number] = dropping ? [0, 0] : [offset?.x ?? 0, offset?.y ?? 0]
    this.pending.set(token, { poses: new Map([[id, pose]]), offsets: new Map([[id, nextOffset]]) })
    try {
      if (!dropping) this.ledger.stage(token, { kind: 'loaded-unlink', id })
      this.ledger.stage(token, { kind: 'find-relocate', id, sector: sector(pose) })
      if (dropping) this.ledger.stage(token, { kind: 'loaded-insert', id, tile: pose })
      const transaction = this.ledger.prepare(token, this.manager.entities)
      return {
        transaction,
        discard: () => {
          this.ledger.discard(token)
          this.pending.delete(token)
        },
      }
    } catch (error) {
      this.ledger.discard(token)
      this.pending.delete(token)
      throw error
    }
  }
  stageDestruction(id: string, map: AuthorityMap, location: Position, draft: ScriptTransactionDraft): void {
    if (!this.supports(id)) return
    let pending = this.pending.get(draft)
    const previous = this.ledger.membership(id, pending ? draft : undefined)
    if (!pending) {
      pending = { poses: new Map(), offsets: new Map(), draft }
      this.pending.set(draft, pending)
    }
    const pose = { mapId: authorityMapId(map)!, location: [...location] as Position }
    pending.poses.set(id, pose)
    pending.offsets!.set(id, [0, 0])
    // The offset reset is an explicit relocation even at equal LOCATION and
    // equal offsets; unlink/reinsert can move behind an equal-key neighbour.
    if (previous.loaded) this.ledger.stage(draft, { kind: 'loaded-move', id, tile: pose })
    this.ledger.stage(draft, { kind: 'find-relocate', id, sector: sector(pose) })
    if (!this.drafts.has(draft)) {
      this.drafts.add(draft)
      let sealed: OwnershipTransaction | undefined
      this.transactions.contribute(draft, {
        allocations: () => [],
        // The coordinator calls this before registration/ownership writes.
        // Other metadata participants have an installed-registry contract, so
        // this ledger's before-world check belongs to its own contributor.
        preflight: () => {
          this.assertSources()
          sealed?.preflight(false)
        },
        seal: registration => {
          sealed = this.ledger.prepare(draft, registration.entityRegistry)
          return sealed
        },
        validateCurrent: () => this.validateCurrent(),
        discard: () => {
          this.ledger.discard(draft)
          this.pending.delete(draft)
        },
        publish: () => {
          this.ledger.discard(draft)
          this.pending.delete(draft)
        },
      })
    }
  }
  prepareRestore(
    snapshot: unknown,
    ownership: OwnershipSnapshot,
    registry: ReadonlyMap<string, Entity>,
  ): OwnershipTransaction & { discard(): void } {
    const token = {},
      poses = new Map<string, AuthorityGroundTile>(),
      offsets = new Map<string, readonly [number, number]>(),
      destroyed = new Set(ownership.destroyed.map(row => row.id))
    for (const [id, record] of this.records) {
      const row = ownership.items.find(row => row.id === id)
      if (!row) fail('saved ownership omits a declared item')
      const pose = row.nativePose
      if (
        !pose ||
        !validPosition(pose.location) ||
        !Array.isArray(pose.offset) ||
        pose.offset.length !== 2 ||
        !pose.offset.every(value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff)
      )
        fail('saved retained physical pose is invalid')
      poses.set(id, {
        mapId: pose.mapId ?? authorityMapId(record.initialMap)!,
        location: [...pose.location] as Position,
      })
      offsets.set(id, [...pose.offset] as Position)
    }
    this.pending.set(token, { poses, offsets, destroyed })
    try {
      const transaction = this.ledger.prepareRestore(snapshot as AuthorityGroundLedgerSnapshot, registry, token)
      this.checkMembership(snapshot as AuthorityGroundLedgerSnapshot, ownership)
      return {
        preflight: after => transaction.preflight(after),
        apply: () => transaction.apply(),
        rollback: () => transaction.rollback(),
        discard: () => {
          this.ledger.discard(token)
          this.pending.delete(token)
        },
      }
    } catch (error) {
      this.ledger.discard(token)
      this.pending.delete(token)
      throw error
    }
  }
  dispose(): void {
    if (!this.disposed) {
      this.ledger.dispose()
      this.records.clear()
      this.disposed = true
    }
  }
}
