// SPDX-License-Identifier: GPL-3.0-or-later
import { authorityProfile } from '../../shared/profiler/runtime'
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import Entity from '../../shared/entity/Entity'
import Manager, { type StagedEntityRegistration } from '../../shared/entity/Manager'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  assertAuthorityRuntimeReferenceRegistrationCandidateScope,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
} from './AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder, {
  type SourceGroundFactsWrite,
  type SourceGroundRow,
  type SourceGroundTile,
  type PreparedSourceGroundOrder,
} from './AuthoritySourceGroundOrder'
import { copyAuthoritySpatialMove, type AuthoritySpatialMove } from './AuthoritySpatialOperations'
import {
  copyAuthorityItemSpatialOperation,
  type AuthorityItemSpatialOperation,
  type AuthorityItemSpatialPlan,
} from './AuthorityItemSpatialOperations'
import type { OriginalGroundOrderObject } from './OriginalGroundObjectOrder'
import type { PreparedPartyPlacement } from './AuthorityPartyPlacement'
import type { AuthorityRosterVersion } from './AuthorityRosterVersion'

export type AuthoritySpatialOperation =
  { readonly kind: 'move'; readonly movement: AuthoritySpatialMove } | AuthorityItemSpatialOperation
export interface AuthoritySpatialCandidate {
  readonly allocations: AuthorityRuntimeReferenceCandidate
  readonly registry: ReadonlyMap<string, Entity>
  /** Exact allocating-role registration only. The ordinary path remains full. */
  readonly selectedRegistration?: StagedEntityRegistration
}
type Point = readonly [number, number]
interface Prefix {
  readonly handle: OriginalObjectHandle
  pose: SourceGroundTile
  facts: OriginalGroundOrderObject
  parent?: string | null
  loaded: boolean
  find: boolean
}
const LIMIT = 65536,
  INVENTORY = 0x1000,
  DESTROYED = 1,
  DYNAMIC = 0x2000
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error(`Authority spatial journal: ${detail}`), { code: 'UNSUPPORTED_SPATIAL_JOURNAL' })
}
const equalPoint = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
const equalFacts = (a: OriginalGroundOrderObject, b: OriginalGroundOrderObject) =>
  a.type === b.type &&
  a.baseFlags === b.baseFlags &&
  equalPoint(a.screenOffset, b.screenOffset) &&
  a.currentArtId === b.currentArtId &&
  a.sceneryFlags === b.sceneryFlags
const equalSector = (a: SourceGroundTile, b: SourceGroundTile) =>
  a.mapId === b.mapId &&
  Math.floor(a.location[0] / 64) === Math.floor(b.location[0] / 64) &&
  Math.floor(a.location[1] / 64) === Math.floor(b.location[1] / 64)

// The optional allocating path consumes only operation DATA before the first
// selected read. Actor/map leaves remain real services authenticated below.
const selectedOwn = Object.getOwnPropertyDescriptor,
  selectedHasOwn = Object.hasOwn,
  selectedPrototype = Object.getPrototypeOf,
  selectedKeys = Reflect.ownKeys,
  selectedProxy = types.isProxy,
  selectedArray = Array.isArray,
  selectedApply = Reflect.apply,
  SelectedMap = Map,
  selectedMapSet = Map.prototype.set,
  selectedMapGet = Map.prototype.get,
  selectedMapHas = Map.prototype.has,
  selectedDefine = Object.defineProperty,
  selectedArrayPrototype = Array.prototype,
  selectedArrayMap = Array.prototype.map,
  selectedArrayEvery = Array.prototype.every,
  selectedArrayConstructor = Array,
  selectedSpecies = Symbol.species,
  selectedSpeciesGet = Object.getOwnPropertyDescriptor(Array, Symbol.species)!.get
function selectedData(value: unknown, key: PropertyKey): unknown {
  check(
    value && (typeof value === 'object' || typeof value === 'function') && !selectedProxy(value),
    'selected operation requires ordinary DATA receiver',
  )
  const descriptor = selectedOwn(value, key)
  check(descriptor && selectedHasOwn(descriptor, 'value'), 'selected operation requires own DATA field')
  return descriptor.value
}
function selectedOptional(value: object, key: PropertyKey): unknown {
  let current: object | null = value
  for (let depth = 0; current && depth < 32; depth++) {
    check(!selectedProxy(current), 'selected operation prototype Proxy is unsupported')
    const descriptor = selectedOwn(current, key)
    if (descriptor) {
      check(selectedHasOwn(descriptor, 'value'), 'selected operation accessor is unsupported')
      return descriptor.value
    }
    current = selectedPrototype(current)
  }
  check(current === null, 'selected operation prototype bound')
  return undefined
}
function selectedList(value: unknown, pair = false): readonly unknown[] {
  check(
    value && selectedArray(value) && !selectedProxy(value) && selectedPrototype(value) === selectedArrayPrototype,
    'selected operation requires native Array DATA',
  )
  const length = selectedData(value, 'length')
  check(
    typeof length === 'number' &&
      length <= LIMIT &&
      (!pair || length === 2) &&
      selectedKeys(value).length === length + 1,
    'selected operation requires bounded dense Array DATA',
  )
  check(
    selectedOptional(value, 'map') === selectedArrayMap &&
      selectedOptional(value, 'every') === selectedArrayEvery &&
      selectedOptional(value, 'constructor') === selectedArrayConstructor,
    'selected operation Array dispatch changed',
  )
  const species = selectedOwn(selectedArrayConstructor, selectedSpecies)
  check(
    species && !selectedHasOwn(species, 'value') && species.get === selectedSpeciesGet && species.set === undefined,
    'selected operation Array species changed',
  )
  for (let index = 0; index < length; index++) selectedData(value, index)
  return value
}
function selectedPose(value: unknown, state: boolean): void {
  selectedData(value, 'map')
  selectedList(selectedData(value, 'location'), true)
  selectedList(selectedData(value, 'offset'), true)
  if (!state) return
  selectedData(value, 'parent')
  const facts = selectedData(value, 'facts') as object
  for (let index = 0, keys = ['id', 'type', 'baseFlags', 'currentArtId']; index < keys.length; index++)
    selectedData(facts, keys[index]!)
  selectedList(selectedData(facts, 'screenOffset'), true)
  selectedOptional(facts, 'sceneryFlags')
}
function selectedOperations(input: readonly AuthoritySpatialOperation[]): void {
  const rows = selectedList(input)
  for (let index = 0; index < rows.length; index++) {
    const operation = rows[index],
      kind = selectedData(operation, 'kind')
    if (kind === 'move') {
      const movement = selectedData(operation, 'movement')
      selectedData(movement, 'actor')
      selectedData(movement, 'reason')
      selectedPose(selectedData(movement, 'from'), false)
      selectedPose(selectedData(movement, 'to'), false)
    } else {
      selectedData(operation, 'actor')
      const from = selectedData(operation, 'from')
      if (from !== null) selectedPose(from, true)
      selectedPose(selectedData(operation, 'to'), true)
      if (kind === 'world-entry') {
        const loaded = selectedData(operation, 'loadedAt')
        selectedData(loaded, 'map')
        selectedList(selectedData(loaded, 'location'), true)
      }
    }
  }
}
function selectedOption(candidate: AuthoritySpatialCandidate | undefined): StagedEntityRegistration | undefined {
  if (!candidate) return undefined
  // A Proxy cannot opt into the native shortcut without descriptor traps.
  // Keep such legacy candidates on their original complete-reader route.
  if (selectedProxy(candidate)) return undefined
  const option = selectedOwn(candidate, 'selectedRegistration')
  check(!option || selectedHasOwn(option, 'value'), 'selected registration option requires own DATA')
  if (!option || option.value === undefined) return undefined
  check(
    option.value && typeof option.value === 'object' && !selectedProxy(option.value),
    'selected registration requires a genuine native registration object',
  )
  return option.value as StagedEntityRegistration
}

/** Translates an explicit, ordered semantic plan into the maintained loaded
 * and Find links. Final allocations authenticate actors; they never supply
 * missing operation order. This coordinator does not mutate physical state.
 * Its participant applies AFTER physical/brain/registration/reference changes
 * and rolls back BEFORE any of them are rewound.
 *
 * Coverage is deliberately limited to already-loaded source sectors. A move
 * requiring a missing F12C0 node is rejected before writes (modern safety
 * policy), rather than inventing a successful native move. Explicit lifecycle
 * phases preserve the producer's copy/Find/world-entry prefix. Canonical child
 * Find poses may be outside loaded SEC coverage; that grants no loaded query.
 * `birth` remains the modern single-object compatibility boundary. None of
 * these list operations replays insertion hooks, refresh or map-close work.
 */
export default class AuthoritySpatialJournal {
  constructor(
    private readonly options: {
      manager: Manager
      maps: ReadonlyMap<string, AuthorityMap>
      references: AuthorityRuntimeReferences
      order: AuthoritySourceGroundOrder
    },
  ) {
    check(
      options.manager instanceof Manager &&
        options.references instanceof AuthorityRuntimeReferences &&
        options.order instanceof AuthoritySourceGroundOrder &&
        options.maps instanceof Map &&
        !types.isProxy(options.maps),
      'genuine world services required',
    )
  }

  prepareMoves(operations: readonly AuthoritySpatialMove[]): PreparedSourceGroundOrder {
    return this.prepare(operations.map(movement => ({ kind: 'move', movement })))
  }

  prepareWalkOffset(input: AuthoritySpatialMove, roster: AuthorityRosterVersion): PreparedSourceGroundOrder {
    const profileSpan = authorityProfile.begin('ground', 'Walk offset placement')
    try {
      const { manager, maps, references, order } = this.options
      const { actor, from, to } = copyAuthoritySpatialMove(input)
      roster.assertCurrent(manager)
      check(
        actor === roster.registry.get('0') &&
          from.map === to.map &&
          equalPoint(from.location, to.location) &&
          from.map.id &&
          maps.get(from.map.id) === from.map,
        'Walk offset requires the controlled actor on one canonical tile',
      )
      const handle = references.handleFor(actor)
      check(handle, 'Walk offset requires a live handle')
      const row = order.read(handle)
      check(
        row.loaded &&
          row.pose.mapId === from.map.id &&
          equalPoint(row.pose.location, from.location) &&
          equalPoint(row.facts.screenOffset, from.offset) &&
          (row.facts.baseFlags & DESTROYED) === 0,
        'Walk offset differs from current Ground placement',
      )
      return order.prepareLoadedWalkOffset(
        { handle, tile: row.loaded, facts: Object.freeze({ ...row.facts, screenOffset: to.offset }) },
        roster,
      )
    } finally {
      authorityProfile.end(profileSpan)
    }
  }

  prepareWalkTile(input: AuthoritySpatialMove, roster: AuthorityRosterVersion): PreparedSourceGroundOrder {
    const profileSpan = authorityProfile.begin('ground', 'Walk tile placement')
    try {
      const { manager, maps, references, order } = this.options
      const { actor, from, to } = copyAuthoritySpatialMove(input)
      roster.assertCurrent(manager)
      check(
        actor === roster.registry.get('0') &&
          from.map === to.map &&
          !equalPoint(from.location, to.location) &&
          Math.abs(from.location[0] - to.location[0]) <= 1 &&
          Math.abs(from.location[1] - to.location[1]) <= 1 &&
          Math.floor(from.location[0] / 64) === Math.floor(to.location[0] / 64) &&
          Math.floor(from.location[1] / 64) === Math.floor(to.location[1] / 64) &&
          from.map.id &&
          maps.get(from.map.id) === from.map,
        'Walk tile requires one canonical loaded sector',
      )
      const handle = references.handleFor(actor)
      check(handle, 'Walk tile requires a live handle')
      const row = order.read(handle)
      check(
        row.loaded &&
          row.pose.mapId === from.map.id &&
          equalPoint(row.pose.location, from.location) &&
          equalPoint(row.facts.screenOffset, from.offset) &&
          (row.facts.baseFlags & DESTROYED) === 0,
        'Walk tile differs from current Ground placement',
      )
      return order.prepareLoadedWalkTile(
        {
          handle,
          tile: { mapId: from.map.id, location: to.location },
          facts: Object.freeze({ ...row.facts, screenOffset: to.offset }),
        },
        roster,
      )
    } finally {
      authorityProfile.end(profileSpan)
    }
  }

  preparePlayerStep(movement: AuthoritySpatialMove, placement?: PreparedPartyPlacement): PreparedSourceGroundOrder {
    return this.#prepare([{ kind: 'move', movement }], undefined, true, placement)
  }

  /** Item producers retain unavailable entries explicitly. An admitted source
   * host must reject those entries instead of silently dropping their effects.
   * Following moves must really be deferred until after the whole item callback
   * chain (as with finalized teleports). Use prepare() for interleaved events. */
  prepareItems(
    plan: AuthorityItemSpatialPlan,
    candidate: AuthoritySpatialCandidate,
    followingMoves: readonly AuthoritySpatialMove[] = [],
  ): PreparedSourceGroundOrder {
    check(
      plan && Array.isArray(plan.unavailable) && plan.unavailable.length === 0,
      'item plan has operations without exact native fields',
    )
    return this.prepare(
      [...plan.operations, ...followingMoves.map(movement => ({ kind: 'move' as const, movement }))],
      candidate,
    )
  }

  prepare(
    input: readonly AuthoritySpatialOperation[],
    candidate?: AuthoritySpatialCandidate,
  ): PreparedSourceGroundOrder {
    return this.#prepare(input, candidate, false)
  }

  #prepare(
    input: readonly AuthoritySpatialOperation[],
    candidate: AuthoritySpatialCandidate | undefined,
    playerStep: boolean,
    placement?: PreparedPartyPlacement,
  ): PreparedSourceGroundOrder {
    const selectedRegistration = selectedOption(candidate)
    if (selectedRegistration) {
      const options = selectedData(this, 'options'),
        references = selectedData(options, 'references') as AuthorityRuntimeReferences,
        manager = selectedData(options, 'manager') as Manager,
        allocations = selectedData(candidate, 'allocations') as AuthorityRuntimeReferenceCandidate,
        registry = selectedData(candidate, 'registry') as ReadonlyMap<string, Entity>
      assertAuthorityRuntimeReferenceRegistrationCandidateScope(
        references,
        allocations,
        manager,
        registry,
        selectedRegistration,
      )
      // Retain these authenticated DATA operands through later Source suppliers,
      // including Ground.begin. The caller wrapper is never reread in this mode.
      candidate = { allocations, registry, selectedRegistration }
      selectedOperations(input)
    }
    check(
      Array.isArray(input) &&
        !types.isProxy(input) &&
        input.length <= LIMIT &&
        Reflect.ownKeys(input).length === input.length + 1,
      'bounded dense operation sequence required',
    )
    const operations = input.map(operation => {
        check(operation && !types.isProxy(operation), 'own operation data required')
        return operation.kind === 'move'
          ? Object.freeze({ kind: 'move' as const, movement: copyAuthoritySpatialMove(operation.movement) })
          : copyAuthorityItemSpatialOperation(operation)
      }),
      { manager, maps, references, order } = this.options,
      token = {},
      prefixes = new Map<AuthorityEntity, Prefix>(),
      admitted = new Set<AuthorityEntity>()
    const factsBatch: SourceGroundFactsWrite[] | null =
      !candidate && operations.length > 0 && operations.every(operation => operation.kind === 'facts') ? [] : null
    let members: Map<AuthorityEntity, AuthorityRuntimeReferenceCandidateRow> | undefined
    const tile = (map: AuthorityMap, location: Point): SourceGroundTile => {
      check(
        map && maps.get(map.id!) === map && map.entityManager === (manager as unknown),
        'operation map is outside this world',
      )
      check(
        location.every(value => Number.isInteger(value) && value >= 0) &&
          location[0] < map.width * 64 &&
          location[1] < map.height * 64,
        'operation pose is outside the canonical map',
      )
      return Object.freeze({ mapId: map.id!, location })
    }
    const loaded = (value: SourceGroundTile) => {
      order.assertCovered(value)
      return value
    }
    const facts = (row: Prefix, value: OriginalGroundOrderObject) => {
      if (factsBatch) factsBatch.push({ handle: row.handle, facts: value })
      else order.stage(token, { kind: 'facts', handle: row.handle, facts: value })
      row.facts = value
    }
    const location = (row: Prefix, pose: SourceGroundTile) => {
      order.stage(token, { kind: row.find ? 'find-relocate' : 'pose', handle: row.handle, pose })
      row.pose = pose
    }
    const current = (actor: AuthorityEntity): Prefix => {
      let prefix = prefixes.get(actor)
      if (prefix) return prefix
      check(actor instanceof Entity, 'real actor allocation required')
      const handle = references.handleFor(actor)
      check(
        handle && references.resolve(handle)?.entity === actor,
        'operation actor has no current execution allocation; birth must be explicit',
      )
      if (members) check(members.has(actor), 'operation actor is outside the genuine final universe')
      const row: SourceGroundRow = order.read(handle)
      prefix = { handle, pose: row.pose, facts: row.facts, loaded: row.loaded !== null, find: row.find !== null }
      prefixes.set(actor, prefix)
      return prefix
    }
    const from = (row: Prefix, map: AuthorityMap, point: Point, offset: Point) => {
      const previous = tile(map, point)
      check(
        row.pose.mapId === previous.mapId &&
          equalPoint(row.pose.location, previous.location) &&
          equalPoint(row.facts.screenOffset, offset),
        'operation does not continue the accepted pose and offset',
      )
    }
    const admit = (
      actor: AuthorityEntity,
      target: SourceGroundTile,
      state: AuthorityItemSpatialOperation['to'],
    ): Prefix => {
      check(
        actor instanceof Entity && members && !prefixes.has(actor),
        'admission requires a genuine final allocation and no prior operations',
      )
      const member = members.get(actor)
      check(
        member && member.row.sourceRowKey === null && !references.handleFor(actor),
        'admission cannot adopt an existing live allocation',
      )
      const row: Prefix = {
        handle: member.row.handle,
        pose: target,
        facts: state.facts,
        parent: state.parent,
        loaded: false,
        find: false,
      }
      order.stage(token, { kind: 'admit', handle: row.handle, pose: target, facts: state.facts })
      prefixes.set(actor, row)
      admitted.add(actor)
      return row
    }
    try {
      if (candidate) {
        if (selectedRegistration) {
          members = new SelectedMap<AuthorityEntity, AuthorityRuntimeReferenceCandidateRow>()
          // Keep this private selected map away from replaceable collection
          // methods; later existing has/get consumers resolve exact natives.
          selectedDefine(members, 'get', { __proto__: null, value: selectedMapGet } as PropertyDescriptor)
          selectedDefine(members, 'has', { __proto__: null, value: selectedMapHas } as PropertyDescriptor)
          for (let index = 0; index < operations.length; index++) {
            const operation = operations[index]!,
              actor = operation.kind === 'move' ? operation.movement.actor : operation.actor
            if (selectedApply(selectedMapHas, members, [actor])) continue
            const member = readAuthorityRuntimeReferenceCandidateSelectedMember(
              candidate.allocations,
              references,
              manager,
              candidate.registry,
              actor,
              'before',
              selectedRegistration,
            )
            check(member && member.actor === actor, 'selected operation actor is outside the genuine final universe')
            selectedApply(selectedMapSet, members, [actor, member])
          }
        } else {
          const rows = readAuthorityRuntimeReferenceCandidate(
            candidate.allocations,
            references,
            manager,
            candidate.registry,
          )
          members = new Map()
          for (const member of rows)
            if (member.actor) {
              check(!members.has(member.actor), 'ambiguous final actor allocation')
              members.set(member.actor, member)
            }
        }
        order.begin(token, candidate.allocations, candidate.registry)
      }
      for (const operation of operations) {
        if (operation.kind === 'move') {
          const move = operation.movement,
            row = current(move.actor),
            target = tile(move.to.map, move.to.location)
          from(row, move.from.map, move.from.location, move.from.offset)
          check((row.facts.baseFlags & DESTROYED) === 0, 'Destroyed movement returns before any native pose write')
          const next = Object.freeze({ ...row.facts, screenOffset: move.to.offset })
          if (equalSector(row.pose, target)) {
            // F12C0 uses the existing node and lower F20A0, including equal
            // LOCATION/offset. Inventory is not a new insertion filter here.
            check(row.loaded, 'loaded move is missing its required existing node')
            loaded(target)
            if (operations.length === 1 && !candidate) {
              const loadedMove = { handle: row.handle, tile: target, facts: next }
              return playerStep
                ? order.prepareLoadedPlayerStep(loadedMove, placement)
                : order.prepareLoadedMove(loadedMove)
            }
            order.stage(token, {
              kind: 'loaded-move',
              handle: row.handle,
              tile: target,
              screenOffset: move.to.offset,
              facts: next,
            })
            row.pose = target
            row.facts = next
          } else {
            // Cross-sector is a remove/free and a NEW insertion. LOCATION
            // relocates an existing Find node before offset writes/insertion.
            if (row.loaded) {
              order.stage(token, { kind: 'loaded-unlink', handle: row.handle })
              row.loaded = false
            }
            location(row, target)
            facts(row, next)
            if ((next.baseFlags & INVENTORY) === 0) {
              loaded(target)
              order.stage(token, { kind: 'loaded-insert', handle: row.handle, tile: target, facts: next })
              row.loaded = true
            }
          }
          continue
        }
        const { actor, kind, to } = operation,
          target = tile(to.map, to.location)
        if (kind === 'admit') {
          admit(actor, target, to)
          continue
        }
        if (kind === 'birth') {
          const row = admit(actor, target, to)
          order.stage(token, { kind: 'find-attach', handle: row.handle, pose: target })
          row.find = true
          if ((to.facts.baseFlags & INVENTORY) === 0) {
            loaded(target)
            order.stage(token, { kind: 'loaded-insert', handle: row.handle, tile: target, facts: to.facts })
            row.loaded = true
          }
          prefixes.set(actor, row)
          continue
        }
        const row = current(actor),
          previous = operation.from!
        from(row, previous.map, previous.location, previous.offset)
        check(
          to.facts.type === row.facts.type && previous.facts.type === row.facts.type,
          'operation cannot change allocation type',
        )
        if (kind === 'offset') {
          check(
            equalFacts(row.facts, previous.facts) && (row.parent === undefined || row.parent === previous.parent),
            'offset operation does not continue the captured facts or parent',
          )
          check(
            previous.map === to.map &&
              equalPoint(previous.location, to.location) &&
              previous.parent === to.parent &&
              equalFacts({ ...previous.facts, screenOffset: to.offset }, to.facts),
            'offset operation must preserve LOCATION parent and other facts',
          )
          check((row.facts.baseFlags & DESTROYED) === 0, 'Destroyed offset returns before any native pose write')
          //43EAF0 ->4423E0 ->F12C0 uses the existing loaded node at the SAME
          // LOCATION, then444270(mode0) and DD0A0. No Find relocation occurs.
          // Unloaded-sector/direct setters require a separate witnessed path.
          check(row.loaded, 'offset operation requires its existing loaded node')
          loaded(target)
          order.stage(token, {
            kind: 'loaded-move',
            handle: row.handle,
            tile: target,
            screenOffset: to.offset,
            facts: to.facts,
          })
          row.pose = target
          row.facts = to.facts
          continue
        }
        if (kind === 'find-attach' || kind === 'facts' || kind === 'flat' || kind === 'world-entry') {
          check(
            equalFacts(row.facts, previous.facts) && (row.parent === undefined || row.parent === previous.parent),
            'lifecycle operation does not continue the captured prefix facts or parent',
          )
          check(
            previous.map === to.map &&
              equalPoint(previous.location, to.location) &&
              equalPoint(previous.offset, to.offset),
            'lifecycle metadata cannot move an allocation',
          )
          if (kind === 'flat') {
            //4430B0 writes bit4 first, then removes/reinserts the loaded node
            //even when that bit was already equal. Find membership is untouched.
            check(
              previous.parent === to.parent &&
                equalFacts({ ...previous.facts, baseFlags: to.facts.baseFlags }, to.facts) &&
                ((previous.facts.baseFlags ^ to.facts.baseFlags) & ~4) === 0,
              'Flat operation may change only original object flag4',
            )
            check(row.loaded, 'Flat change is missing its required existing loaded node')
            loaded(target)
            facts(row, to.facts)
            order.stage(token, { kind: 'loaded-unlink', handle: row.handle })
            row.loaded = false
            order.stage(token, { kind: 'loaded-insert', handle: row.handle, tile: target, facts: to.facts })
            row.loaded = true
          } else if (kind === 'find-attach') {
            check(
              !row.find && previous.parent === to.parent && equalFacts(previous.facts, to.facts),
              'Find attach requires unchanged state and no existing Find link',
            )
            order.stage(token, { kind: 'find-attach', handle: row.handle, pose: target })
            row.find = true
          } else if (kind === 'world-entry') {
            const requested = tile(operation.loadedAt.map, operation.loadedAt.location)
            check(
              requested.mapId === target.mapId && equalPoint(requested.location, target.location),
              'world-entry requested sector context differs from current object LOCATION',
            )
            check(
              previous.parent === to.parent &&
                equalFacts({ ...previous.facts, baseFlags: (previous.facts.baseFlags | DYNAMIC) >>> 0 }, to.facts),
              'world-entry must preserve captured state except the explicit Dynamic bit',
            )
            check(row.find, 'world-entry requires completed Find creation')
            check(!row.loaded, 'world-entry cannot manufacture a second loaded node')
            loaded(requested)
            facts(row, to.facts)
            if ((to.facts.baseFlags & INVENTORY) === 0) {
              order.stage(token, { kind: 'loaded-insert', handle: row.handle, tile: target, facts: to.facts })
              row.loaded = true
            }
          } else {
            check(
              ((previous.facts.baseFlags ^ to.facts.baseFlags) & 4) === 0,
              'Flat bit changes require their loaded-list reinsert operation',
            )
            facts(row, to.facts)
          }
          row.parent = to.parent
          continue
        }
        // Off and other script changes can occur between operations; preserve
        // those captured prefix facts without inventing an insertion.
        facts(row, previous.facts)
        if (kind === 'pickup') {
          check(
            (previous.facts.baseFlags & (DESTROYED | INVENTORY)) === 0 && (to.facts.baseFlags & INVENTORY) !== 0,
            'pickup must transition an available ground object to Inventory',
          )
          check(
            equalPoint(previous.location, to.location) &&
              previous.map === to.map &&
              equalPoint(previous.offset, to.offset),
            'pickup must preserve LOCATION and offsets',
          )
          if (row.loaded) {
            order.stage(token, { kind: 'loaded-unlink', handle: row.handle })
            row.loaded = false
          }
        } else if (kind === 'drop') {
          check(
            (previous.facts.baseFlags & DESTROYED) === 0 &&
              (to.facts.baseFlags & INVENTORY) === 0 &&
              equalPoint(to.offset, [0, 0]),
            'drop requires a non-Destroyed object, clear Inventory and zero offsets',
          )
          check(!row.loaded, 'drop cannot manufacture a second loaded node')
          loaded(target)
          facts(row, Object.freeze({ ...to.facts, screenOffset: previous.offset }))
          location(row, target)
          facts(row, to.facts)
          order.stage(token, { kind: 'loaded-insert', handle: row.handle, tile: target, facts: to.facts })
          row.loaded = true
          row.parent = to.parent
          continue
        } else {
          check(
            previous.map === to.map &&
              equalPoint(previous.location, to.location) &&
              equalPoint(previous.offset, to.offset),
            'held insertion and Destroy marking cannot move an object',
          )
          if (kind === 'held-insert') check((to.facts.baseFlags & INVENTORY) !== 0, 'held insertion requires Inventory')
          else check(kind === 'destroy' && (to.facts.baseFlags & DESTROYED) !== 0, 'Destroy marking requires Destroyed')
        }
        facts(row, to.facts)
        row.parent = to.parent
      }
      for (const actor of admitted)
        check(prefixes.get(actor)!.find, 'admitted construction omitted its explicit Find attachment')
      return factsBatch ? order.prepareFacts(factsBatch) : order.prepare(token)
    } catch (error) {
      order.discard(token)
      throw error
    }
  }
}
