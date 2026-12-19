// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Flags from '../../shared/Flags'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder, { type SourceGroundRow } from './AuthoritySourceGroundOrder'
import AuthorityStaticReferenceQueries, { type AuthorityStaticReferenceQuery } from './AuthorityStaticReferenceQueries'
import {
  readOriginalSourceHistory,
  readOriginalSourceHistorySpellFlags,
  type OriginalSourceHistory,
} from './OriginalSourceHistory'
import type { OriginalRuntimeInitialRows } from './OriginalRuntimeReferences'
import AuthorityResources, { readAuthorityResourceActor } from './AuthorityResources'
import DoorInteractions, { readOriginalPortalAdmissionState } from './DoorInteractions'
import { activeAuthorityMap, sameAuthorityWorld } from './AuthorityWorldScope'
import {
  originalSpellRangeAllows,
  originalSpellRayAllows,
  originalSpellProjectileTraversal,
  type OriginalSpellAdmissionHost,
  type OriginalSpellLocation,
  type OriginalSpellTraversal,
} from './OriginalSpellAdmission'
import {
  originalSpellLocationXY,
  originalSpellLocationAt,
  originalSpellLocationInDirection,
  originalSpellRotationBetween,
  originalSpellStraightPath,
  type OriginalSpellGeometryContext,
} from './OriginalSpellGeometry'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'

export interface AuthorityOriginalSpellAdmissionWorldOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly references: AuthorityRuntimeReferences
  readonly order: AuthoritySourceGroundOrder
  readonly history: OriginalSourceHistory
  readonly initialRows: OriginalRuntimeInitialRows
  readonly resources: AuthorityResources
  readonly doors: DoorInteractions
  /** Explicit map-bound geometry policy. No native viewport global is inferred. */
  readonly geometry: OriginalSpellGeometryContext
}
export interface AuthorityOriginalSpellRangeInput {
  /** Native454700 LOCATION argument (current retained parent in4564E0).
   * This is not the held source item's preserved old physical LOCATION. */
  readonly from: OriginalSpellLocation
  readonly target: AuthorityEntity | null
  readonly targetLocation: OriginalSpellLocation
  readonly range: number
}
export interface AuthorityOriginalSpellRayInput {
  readonly parent: AuthorityEntity | null
  readonly target: AuthorityEntity | null
  readonly targetLocation: OriginalSpellLocation
}
interface ReadSet {
  readonly checks: (() => void)[]
  readonly rows: Set<string>
  readonly queries: Set<string>
}
const assertDraft = ScriptEngine.prototype.assertDraft
const groundRead = AuthoritySourceGroundOrder.prototype.read,
  groundPair = AuthoritySourceGroundOrder.prototype.assertReferences
const handlesFor = AuthorityRuntimeReferences.prototype.handleFor,
  allocationRow = AuthorityRuntimeReferences.prototype.allocationRow
const resolve = AuthorityRuntimeReferences.prototype.resolve
const queryAt = AuthorityStaticReferenceQueries.prototype.queryLocation,
  queryHandles = AuthorityStaticReferenceQueries.prototype.handles,
  cleanup = AuthorityStaticReferenceQueries.prototype.cleanupQuery
const NULL = Object.freeze({ low: 0, high: 0 })
const spellNames = projectOriginalFlags('SPELL_FLAGS', -1),
  spellBits = new Map(spellNames.map((name, index) => [name, 2 ** index]))
function fail(detail: string): never {
  throw Object.assign(new Error(`Authority original spell admission: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_SPELL_ADMISSION_WORLD',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact own-data input required',
  )
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'input accessor unsupported')
    result[key] = descriptor.value
  }
  return result
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
    'native unsigned word required',
  )
  return value
}
function handle(value: unknown): OriginalObjectHandle {
  const row = data(value, ['low', 'high'])
  return Object.freeze({ low: word(row.low), high: word(row.high) })
}
const equal = (a: OriginalObjectHandle, b: OriginalObjectHandle) => a.low === b.low && a.high === b.high
const key = (value: OriginalObjectHandle) => `${value.low}:${value.high}`
const rowValue = (row: SourceGroundRow) =>
  JSON.stringify([
    row.key,
    row.sourceRowKey,
    row.incarnation,
    row.executable,
    row.pose.mapId,
    row.pose.location,
    row.facts.type,
    row.facts.baseFlags,
    row.facts.currentArtId,
    row.facts.screenOffset,
  ])

/** Genuine committed loaded-list/metadata adapter for initial spell admission.
 * Query subjects are native handles throughout; source-only objects never
 * become executable Entities. A draft may change resources but must not mix
 * uninstalled NPC Off/pose changes with these committed spatial buckets.
 * Reached reads/buckets are guarded again before transaction installation.
 * This owns no cast/run/effect, sector loader or generic movement backend. */
export default class AuthorityOriginalSpellAdmissionWorld {
  #options: AuthorityOriginalSpellAdmissionWorldOptions | null
  readonly #queries: AuthorityStaticReferenceQueries
  readonly #geometry: OriginalSpellGeometryContext
  constructor(options: AuthorityOriginalSpellAdmissionWorldOptions) {
    const fields = data(options, [
      'manager',
      'map',
      'player',
      'scripts',
      'references',
      'order',
      'history',
      'initialRows',
      'resources',
      'doors',
      'geometry',
    ])
    this.#options = Object.freeze({ ...fields }) as unknown as AuthorityOriginalSpellAdmissionWorldOptions
    const geometry = data(fields.geometry, ['mode', 'origin', 'limits', 'zoom']),
      origin = data(geometry.origin, ['x', 'y']),
      limits = data(geometry.limits, ['x', 'y'])
    this.#geometry = Object.freeze({
      ...geometry,
      origin: Object.freeze({ ...origin }),
      limits: Object.freeze({ ...limits }),
    }) as unknown as OriginalSpellGeometryContext
    originalSpellLocationXY(NULL, this.#geometry)
    const o = this.#options
    check(
      o.manager instanceof Manager &&
        o.map.entityManager === (o.manager as unknown) &&
        Number.isInteger(o.map.width) &&
        Number.isInteger(o.map.height) &&
        this.#geometry.limits.x === BigInt(o.map.height) * 64n &&
        this.#geometry.limits.y === BigInt(o.map.width) * 64n,
      'explicit geometry must match native map axes and limits',
    )
    groundPair.call(o.order, o.references)
    this.#queries = new AuthorityStaticReferenceQueries({
      references: o.references,
      order: o.order,
      currentMap: () => this.#live().map.id!,
    })
    this.#live()
    readAuthorityResourceActor(o.resources, o.player)
    // Authenticate even a map with no reached Portal. A genuine owner may
    // return NULL for this non-Portal without granting a synthetic open state.
    readOriginalPortalAdmissionState(o.doors, o.player)
  }
  #live(): AuthorityOriginalSpellAdmissionWorldOptions {
    const o = this.#options
    check(o, 'world adapter disposed')
    check(
      o.map.entityManager === (o.manager as unknown) &&
        activeAuthorityMap(o.map) === o.map &&
        sameAuthorityWorld(o.map, readAuthorityScriptsBindingMap(o.scripts, o.player)),
      'map/Manager world changed',
    )
    groundPair.call(o.order, o.references)
    check(
      readOriginalSourceHistory(o.history, o.initialRows, o.manager).some(row => row.mapId === o.map.id),
      'map lacks genuine source history',
    )
    return o
  }
  #read(subject: OriginalObjectHandle): SourceGroundRow {
    const o = this.#live(),
      row = groundRead.call(o.order, subject),
      member = allocationRow.call(o.references, subject)
    check(
      member?.row.active &&
        member.row.key === row.key &&
        member.row.incarnation === row.incarnation &&
        row.pose.mapId === o.map.id &&
        row.executable === (member.actor !== null),
      'ground subject belongs to another allocation/map',
    )
    return row
  }
  #entity(subject: OriginalObjectHandle): AuthorityEntity | null {
    this.#read(subject)
    return allocationRow.call(this.#live().references, subject)?.actor as AuthorityEntity | null
  }
  #handle(entity: unknown): OriginalObjectHandle | null {
    if (entity === null) return null
    const o = this.#live(),
      ecs = entity as Entity
    check(
      ecs instanceof Entity &&
        ecs.manager === o.manager &&
        o.manager.entities.get(ecs.id) === ecs &&
        (ecs.map as unknown) === o.map,
      'genuine current-map Entity required',
    )
    const value = handlesFor.call(o.references, entity as AuthorityEntity),
      resolved = value && resolve.call(o.references, value)
    check(value && resolved?.entity === entity, 'Entity has no current executable reference')
    this.#read(value)
    return value
  }
  #stageGuard(draft: ScriptTransactionDraft): void {
    const o = this.#live()
    assertDraft.call(o.scripts.engine, draft)
    // Every selected current-map critter can affect omission by Off or pending
    // travel, including one absent from the materialized query's result.
    for (const ecs of o.manager.entities.values()) {
      const actor = ecs as unknown as AuthorityEntity
      if (actor.map !== o.map || (actor.base.type !== 'Pc' && actor.base.type !== 'Npc')) continue
      const value = handlesFor.call(o.references, actor)
      if (!value) continue
      const row = this.#read(value),
        id = actor.id === '0' ? '0' : actor.sourcePath,
        pose = draft.stationaryObjectPose(id)
      check(
        draft.objectIsOff(id) === !!(row.facts.baseFlags & 2) &&
          pose.mapId === o.map.id &&
          pose.location[0] === row.pose.location[0] &&
          pose.location[1] === row.pose.location[1],
        'staged Off/movement requires a candidate spatial-query backend',
      )
    }
  }
  #spellFlags(subject: OriginalObjectHandle): number {
    const o = this.#live(),
      row = this.#read(subject),
      entity = this.#entity(subject)
    if (!entity) {
      check(row.sourceRowKey, 'source-only object has no source-row join')
      return readOriginalSourceHistorySpellFlags(o.history, o.initialRows, o.manager, row.sourceRowKey)
    }
    const flags = entity.spell?.flags
    check(
      flags instanceof Flags && types.isSet(flags._set) && !types.isProxy(flags._set),
      'executable object requires genuine current Spell flags',
    )
    let value = 0
    for (const name of Set.prototype.values.call(flags._set)) {
      const bit = spellBits.get(name)
      check(bit !== undefined, 'unknown native Spell flag')
      value = (value | bit) >>> 0
    }
    return value
  }
  #portalOpen(subject: OriginalObjectHandle): boolean {
    const o = this.#live(),
      row = this.#read(subject),
      entity = this.#entity(subject),
      aid = word(row.facts.currentArtId)
    check(row.facts.type === 1 && aid >>> 28 === 3, 'actual Portal AID required')
    if (!entity) {
      check(row.sourceRowKey, 'source-only Portal requires exact source provenance')
      return ((aid >>> 14) & 31) !== 0
    }
    const state = readOriginalPortalAdmissionState(o.doors, entity)
    check(state && state.rawId === aid, 'executable Portal has no genuine current source-door state')
    return state.open
  }
  #host(
    reads: ReadSet,
    draft?: ScriptTransactionDraft,
  ): OriginalSpellAdmissionHost<OriginalObjectHandle, AuthorityStaticReferenceQuery> {
    const o = this.#live(),
      row = (subject: OriginalObjectHandle) => {
        const current = this.#read(subject),
          name = key(subject)
        if (!reads.rows.has(name)) {
          reads.rows.add(name)
          const expected = rowValue(current)
          reads.checks.push(() =>
            check(rowValue(this.#read(subject)) === expected, 'reached ground facts changed before installation'),
          )
        }
        return current
      }
    return {
      sameActor: equal,
      objectType: subject => row(subject).facts.type,
      objectFlags: subject => row(subject).facts.baseFlags,
      objectLocation: subject => {
        const at = row(subject).pose.location
        return Object.freeze({ low: at[1], high: at[0] })
      },
      objectOffsetX: subject => row(subject).facts.screenOffset[0],
      objectOffsetY: subject => row(subject).facts.screenOffset[1],
      currentArt: subject => word(row(subject).facts.currentArtId),
      spellFlags: subject => {
        row(subject)
        const result = this.#spellFlags(subject)
        reads.checks.push(() => check(this.#spellFlags(subject) === result, 'reached Spell flags changed'))
        return result
      },
      portalOpen: subject => {
        row(subject)
        const result = this.#portalOpen(subject)
        reads.checks.push(() => check(this.#portalOpen(subject) === result, 'reached Portal state changed'))
        return result
      },
      isDead: subject => {
        row(subject)
        const entity = this.#entity(subject)
        check(entity, 'source-only critter life is unsupported')
        const result = readAuthorityResourceActor(o.resources, entity, draft).life === 'dead'
        reads.checks.push(() =>
          check(
            (readAuthorityResourceActor(o.resources, entity).life === 'dead') === result,
            'reached critter life changed',
          ),
        )
        return result
      },
      inventoryOwner: () => fail('held item-target owner lookup is outside the selected critter-target profile'),
      artRotation: aid => {
        check(aid >>> 28 === 1 || aid >>> 28 === 3, 'wall/Portal native AID required')
        return (aid >>> 11) & 7
      },
      wallPiece: aid => {
        check(aid >>> 28 === 1, 'native Wall AID required')
        return (aid >>> 14) & 63
      },
      portalDamage: aid => {
        check(aid >>> 28 === 3, 'native Portal AID required')
        return aid & 0x200
      },
      pathMakeStraight: (a, b) => originalSpellStraightPath(a, b, this.#geometry),
      locationXY: at => originalSpellLocationXY(at, this.#geometry),
      locationAt: point => {
        const at = originalSpellLocationAt(point, this.#geometry)
        check(at, 'native unprojection failed without an output')
        return at
      },
      rotationBetween: originalSpellRotationBetween,
      locationInDirection: (at, direction) => originalSpellLocationInDirection(at, direction, this.#geometry),
      queryLocation: (at, mask) => {
        this.#live()
        const token = queryAt.call(this.#queries, at, mask),
          signature = JSON.stringify([at.low, at.high, mask])
        try {
          if (!reads.queries.has(signature)) {
            const expected = JSON.stringify(queryHandles.call(this.#queries, token))
            reads.queries.add(signature)
            reads.checks.push(() => {
              this.#live()
              const current = queryAt.call(this.#queries, at, mask)
              try {
                check(
                  JSON.stringify(queryHandles.call(this.#queries, current)) === expected,
                  'reached loaded bucket changed before installation',
                )
              } finally {
                cleanup.call(this.#queries, current)
              }
            })
          }
          return token
        } catch (error) {
          cleanup.call(this.#queries, token)
          throw error
        }
      },
      handles: token => queryHandles.call(this.#queries, token),
      cleanupQuery: token => cleanup.call(this.#queries, token),
    }
  }
  #operation<T>(
    draft: ScriptTransactionDraft | undefined,
    action: (host: OriginalSpellAdmissionHost<OriginalObjectHandle, AuthorityStaticReferenceQuery>) => T,
  ): T {
    const o = this.#live()
    if (draft) assertDraft.call(o.scripts.engine, draft)
    const execute = () => {
      if (draft) this.#stageGuard(draft)
      const reads: ReadSet = { checks: [], rows: new Set(), queries: new Set() },
        result = action(this.#host(reads, draft))
      if (draft) {
        const review = () => {
          this.#live()
          for (const verify of reads.checks) verify()
        }
        // Read-only transaction participant: there is no native write to undo.
        draft.enlist({
          preflightApply: review,
          apply: review,
          rollback() {},
          discard() {
            reads.checks.length = 0
          },
          publish() {
            reads.checks.length = 0
          },
        })
      }
      return result
    }
    return draft ? draft.guard(execute) : execute()
  }
  /** Pair an existing full source-world adapter without running or granting
   * a range/ray decision. Retains all normal private lifetime/source guards. */
  assertBindings(
    manager: Manager,
    map: AuthorityMap,
    player: AuthorityEntity,
    scripts: AuthorityScripts,
    resources: AuthorityResources,
  ): void {
    const o = this.#live()
    check(
      o.manager === manager &&
        o.map === map &&
        o.player === player &&
        o.scripts === scripts &&
        o.resources === resources,
      'admission belongs to another source world',
    )
  }
  rangeAllows(input: AuthorityOriginalSpellRangeInput, draft?: ScriptTransactionDraft): boolean {
    return this.#operation(draft, host => {
      const value = data(input, ['from', 'target', 'targetLocation', 'range'])
      return originalSpellRangeAllows(
        {
          from: handle(value.from),
          target: this.#handle(value.target),
          targetLocation: handle(value.targetLocation),
          range: value.range as number,
        },
        host,
      )
    })
  }
  rayAllows(input: AuthorityOriginalSpellRayInput, draft?: ScriptTransactionDraft): boolean {
    return this.#operation(draft, host => {
      const value = data(input, ['parent', 'target', 'targetLocation'])
      return originalSpellRayAllows(
        {
          parent: this.#handle(value.parent),
          target: this.#handle(value.target),
          targetLocation: handle(value.targetLocation),
        },
        host,
      )
    })
  }
  traversal(
    input: {
      readonly location: OriginalSpellLocation
      readonly rotation: number
      readonly originalRotation?: number
      readonly flags: 0xc | 0x1c
    },
    draft?: ScriptTransactionDraft,
  ): OriginalSpellTraversal<OriginalObjectHandle> {
    return this.#operation(draft, host => originalSpellProjectileTraversal(input, host))
  }
  diagnostics(): ReturnType<AuthorityStaticReferenceQueries['diagnostics']> {
    return this.#queries.diagnostics()
  }
  dispose(): void {
    if (!this.#options) return
    this.#queries.dispose()
    this.#options = null
  }
}
