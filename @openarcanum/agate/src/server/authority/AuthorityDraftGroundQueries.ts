// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import Entity from '../../shared/entity/Entity'
import type Manager from '../../shared/entity/Manager'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder, { type SourceGroundTile } from './AuthoritySourceGroundOrder'
import InventoryOwnership from './InventoryOwnership'
import { copyAuthorityItemSpatialOperation, type AuthorityItemSpatialState } from './AuthorityItemSpatialOperations'
import {
  insertOriginalGroundObject,
  queryOriginalLoadedGroundObjects,
  type OriginalGroundOrderObject,
} from './OriginalGroundObjectOrder'
import type { AuthorityEntity, AuthorityMap, Position } from './AuthorityTypes'

export interface AuthorityDraftGroundObject {
  readonly id: string
  readonly prototypeId: number
  readonly typeId: number
  /** Metadata-only source objects remain metadata. A query cannot turn them
   * into execution objects or create a runtime reference handle. */
  readonly entity: AuthorityEntity | null
}
interface Entry {
  readonly key: string
  readonly object: AuthorityDraftGroundObject
  facts: OriginalGroundOrderObject
  state: AuthorityItemSpatialState | null
  mapId: string
  location: readonly [number, number]
  loaded: SourceGroundTile | null
  readonly staged: boolean
}
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error(`Draft ground query: ${detail}`), { code: 'UNSUPPORTED_DRAFT_GROUND_QUERY' })
}
const same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1]
const readPlan = InventoryOwnership.prototype.itemSpatialPlan
const readItem = InventoryOwnership.prototype.itemView
const readOwner = InventoryOwnership.prototype.inventoryOwnerRecord
const readRows = AuthoritySourceGroundOrder.prototype.queryLoadedRows
const allocationRow = AuthorityRuntimeReferences.prototype.allocationRow
const handleFor = AuthorityRuntimeReferences.prototype.handleFor
const readGround = AuthoritySourceGroundOrder.prototype.read
const assertWorld = AuthoritySourceGroundOrder.prototype.assertWorld
const groundRevision = AuthoritySourceGroundOrder.prototype.queryRevision
const referenceRevision = AuthorityRuntimeReferences.prototype.allocationRevision

/** Read the exact current draft prefix over the maintained loaded source
 * lists. Native drop callbacks query before the final registry is sealed;
 * final-state Manager/tile enumeration loses pickup/drop splice history.
 *
 * Only the same-world ledger supplies operations and staged allocations.
 * Existing native order is retained; new insertions use the shared recovered
 * F20A0 kernel. Nothing is installed, sealed, published or assigned a native
 * handle. The normal world finalizer still validates and commits the complete
 * Reference/Ground/Light candidate after the callback chain finishes. */
export default class AuthorityDraftGroundQueries {
  assertWorld(ownership: InventoryOwnership): void {
    check(this.options.ownership === ownership, 'query belongs to another inventory world')
    const { ground, maps, references } = this.options
    assertWorld.call(ground, ownership.bindingMap.entityManager as unknown as Manager, maps, references)
  }
  constructor(
    private readonly options: {
      readonly ownership: InventoryOwnership
      readonly references: AuthorityRuntimeReferences
      readonly ground: AuthoritySourceGroundOrder
      readonly maps: ReadonlyMap<string, AuthorityMap>
      assertDraft(draft: ScriptTransactionDraft): void
    },
  ) {
    check(
      options.ownership instanceof InventoryOwnership &&
        options.references instanceof AuthorityRuntimeReferences &&
        options.ground instanceof AuthoritySourceGroundOrder &&
        typeof options.assertDraft === 'function',
      'genuine world services required',
    )
    assertWorld.call(
      options.ground,
      options.ownership.bindingMap.entityManager as unknown as Manager,
      options.maps,
      options.references,
    )
  }

  query(
    mapId: string,
    location: Position,
    typeMask: 4 | 0x7fe0,
    draft: ScriptTransactionDraft,
  ): readonly AuthorityDraftGroundObject[] {
    return draft.guard(() => {
      const { ownership, references, ground, maps } = this.options
      check(this.options.assertDraft(draft) === undefined, 'foreign or expired draft')
      assertWorld.call(ground, ownership.bindingMap.entityManager as unknown as Manager, maps, references)
      const initialGroundRevision = groundRevision.call(ground),
        initialReferenceRevision = referenceRevision.call(references)
      check(typeMask === 4 || typeMask === 0x7fe0, 'unreviewed native query mask')
      const map = maps.get(mapId)
      check(
        map &&
          map.entityManager === ownership.bindingMap.entityManager &&
          Array.isArray(location) &&
          location.length === 2 &&
          location.every(value => Number.isInteger(value) && value >= 0),
        'query is outside the canonical world',
      )
      // Include excluded flags while materializing the actual list. Off writes
      // made by an earlier nested hook are applied before the final mask test.
      const baseline = readRows.call(ground, { mapId, location }, 0x3ffff, 0)
      const byActor = new Map<AuthorityEntity, Entry>(),
        byKey = new Map<string, Entry>()
      let bucket: OriginalGroundOrderObject[] = []
      const atTarget = (entry: Entry) => entry.loaded?.mapId === mapId && same(entry.loaded.location, location)
      const retain = (entry: Entry) => {
        check(!byKey.has(entry.key), 'duplicate native list identity')
        byKey.set(entry.key, entry)
        if (entry.object.entity) {
          check(!byActor.has(entry.object.entity), 'ambiguous native execution allocation')
          byActor.set(entry.object.entity, entry)
        }
        return entry
      }
      for (const row of baseline) {
        const member = allocationRow.call(references, row.handle)
        check(
          member && member.row.key === row.key && member.row.active && member.row.mapId === mapId,
          'loaded allocation changed',
        )
        const entity = member.actor,
          entry = retain({
            key: row.key,
            object: Object.freeze({
              id: entity?.sourcePath ?? member.row.sourceRowKey ?? member.row.key,
              prototypeId: member.row.prototypeId,
              typeId: member.row.typeId,
              entity,
            }),
            facts: row.facts,
            state: null,
            mapId: row.pose.mapId,
            location: row.pose.location,
            loaded: row.loaded,
            staged: false,
          })
        bucket.push(entry.facts)
      }
      const remove = (entry: Entry) => {
        bucket = bucket.filter(row => row.id !== entry.key)
      }
      const insert = (entry: Entry) => {
        if (atTarget(entry)) bucket = insertOriginalGroundObject(bucket, entry.facts)
      }
      const stateFacts = (key: string, state: AuthorityItemSpatialState) => Object.freeze({ ...state.facts, id: key })
      const plan = readPlan.call(ownership, draft)
      check(plan.unavailable.length === 0, 'item prefix has unavailable native state')
      for (const input of plan.operations) {
        const operation = copyAuthorityItemSpatialOperation(input),
          { actor, kind, to } = operation
        check(
          actor instanceof Entity && maps.get(to.map.id!) === to.map && to.map.entityManager === map.entityManager,
          'item operation belongs to another world',
        )
        const item = readItem.call(ownership, actor.sourcePath, draft),
          owner = readOwner.call(ownership, actor.sourcePath, draft)
        check(item?.entity === actor || owner?.entity === actor, 'item operation has no genuine candidate allocation')
        let entry = byActor.get(actor)
        if (!entry) {
          const handle = handleFor.call(references, actor)
          if (handle) {
            const row = readGround.call(ground, handle),
              member = allocationRow.call(references, handle)
            check(member?.actor === actor && member.row.key === row.key, 'item execution allocation changed')
            entry = retain({
              key: row.key,
              object: Object.freeze({
                id: actor.sourcePath,
                entity: actor,
                prototypeId: actor.base.prototype,
                typeId: row.facts.type,
              }),
              facts: row.facts,
              state: null,
              mapId: row.pose.mapId,
              location: row.pose.location,
              loaded: row.loaded,
              staged: false,
            })
          } else {
            check(kind === 'admit' || kind === 'birth', 'staged allocation omitted its native construction prefix')
            check(
              actor.map.entityManager.entities.get(actor.id) !== actor,
              'registered allocation has no current native reference',
            )
            const key = `staged:${actor.sourcePath}`
            entry = retain({
              key,
              object: Object.freeze({
                id: actor.sourcePath,
                entity: actor,
                prototypeId: actor.base.prototype,
                typeId: to.facts.type,
              }),
              facts: stateFacts(key, to),
              state: null,
              mapId: to.map.id!,
              location: to.location,
              loaded: null,
              staged: true,
            })
          }
        }
        const before = operation.from
        if (before) {
          check(
            entry.mapId === before.map.id &&
              same(entry.location, before.location) &&
              same(entry.facts.screenOffset, before.offset),
            'operation does not continue the current native pose',
          )
          check(!entry.state || entry.state.parent === before.parent, 'operation does not continue current parent')
          check(
            before.facts.type === entry.facts.type && to.facts.type === entry.facts.type,
            'item prefix changes native type',
          )
        } else
          check(
            (kind === 'admit' || kind === 'birth') && entry.staged && entry.state === null && !entry.loaded,
            'duplicate native construction prefix',
          )
        const priorIndex = bucket.findIndex(row => row.id === entry!.key)
        remove(entry)
        if (before && kind !== 'drop')
          check(
            before.map === to.map && same(before.location, to.location) && same(before.offset, to.offset),
            'native item metadata cannot move a loaded node',
          )
        if (kind === 'pickup') entry.loaded = null
        else if (kind === 'drop') {
          check(
            !entry.loaded && (to.facts.baseFlags & 0x1001) === 0 && same(to.offset, [0, 0]),
            'invalid native drop prefix',
          )
          entry.loaded = { mapId: to.map.id!, location: to.location }
        } else if (kind === 'birth')
          entry.loaded = (to.facts.baseFlags & 0x1000) === 0 ? { mapId: to.map.id!, location: to.location } : null
        else if (kind === 'world-entry') {
          check(
            !entry.loaded &&
              operation.kind === 'world-entry' &&
              operation.loadedAt.map === to.map &&
              same(operation.loadedAt.location, to.location),
            'world-entry loaded target differs from native LOCATION',
          )
          entry.loaded =
            (to.facts.baseFlags & 0x1000) === 0
              ? { mapId: operation.loadedAt.map.id!, location: operation.loadedAt.location }
              : null
        }
        entry.mapId = to.map.id!
        entry.location = to.location
        entry.state = to
        entry.facts = stateFacts(entry.key, to)
        // Facts, destruction and held insertion update a node in place. They
        // must not append an equal-key node or replay native insertion order.
        if (kind === 'drop' || kind === 'birth' || kind === 'world-entry') insert(entry)
        else if (atTarget(entry)) {
          check(priorIndex >= 0, 'metadata update has no prior loaded node')
          bucket.splice(priorIndex, 0, entry.facts)
        }
      }
      bucket = bucket.map(facts => {
        const entry = byKey.get(facts.id)!,
          entity = entry.object.entity
        if (!entity || ((1 << facts.type) & typeMask) === 0) return facts
        const off = draft.objectIsOff(entity === ownership.actor ? ownership.actor.id : entity.sourcePath)
        return Object.freeze({ ...facts, baseFlags: (off ? facts.baseFlags | 2 : facts.baseFlags & ~2) >>> 0 })
      })
      const result = Object.freeze(
        queryOriginalLoadedGroundObjects(bucket, typeMask, 3).map(key => byKey.get(key)!.object),
      )
      assertWorld.call(ground, ownership.bindingMap.entityManager as unknown as Manager, maps, references)
      check(
        groundRevision.call(ground) === initialGroundRevision &&
          referenceRevision.call(references) === initialReferenceRevision,
        'loaded or allocation generation changed during query',
      )
      check(this.options.assertDraft(draft) === undefined, 'foreign or expired draft')
      const terminal = readPlan.call(ownership, draft)
      check(
        terminal.nonce === plan.nonce &&
          terminal.operations.length === plan.operations.length &&
          terminal.operations.every((operation, index) => operation === plan.operations[index]) &&
          terminal.unavailable.length === 0,
        'native item prefix changed during query',
      )
      return result
    })
  }
}
