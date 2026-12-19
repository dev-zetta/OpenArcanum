import { originalPointLightQuery, originalPortalLightSample } from './OriginalPointLighting'
// SPDX-License-Identifier: GPL-3.0-or-later
import AuthoritySourceGroundOrder from './AuthoritySourceGroundOrder'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalActorAnimation from './AuthorityOriginalActorAnimation'
import {
  readAuthorityOriginalActorAnimationWord,
  assertAuthorityOriginalActorAnimationBindings,
} from './AuthorityOriginalActorAnimation'
import { types } from 'node:util'
import { createHash } from 'node:crypto'
import {
  decodeOriginalScriptSlots,
  projectOriginalFlags,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import {
  captureOriginalObjectOverlayEnvelope,
  resolveOriginalObjectOverlayWords,
  type OriginalObjectOverlayWords,
} from '@openarcanum/original-formats/maps/OriginalObjectOverlays'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Flags from '../../shared/Flags'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthorityResources, { readAuthorityResourceActor } from './AuthorityResources'
import AuthorityOriginalPcMotion, {
  assertAuthorityOriginalPcMotionBindings,
  readAuthorityOriginalPcMotionOffset as motionOffset,
  readAuthorityOriginalPcMotionAid as motionAid,
} from './AuthorityOriginalPcMotion'
import type AuthorityOriginalNpcMotion from './AuthorityOriginalNpcMotion'
import {
  assertAuthorityOriginalNpcMotionBindings,
  readAuthorityOriginalNpcSourceOffset,
  peekAuthorityOriginalNpcCurrentAid,
} from './AuthorityOriginalNpcMotion'
import DoorInteractions, { readOriginalPortalAdmissionState } from './DoorInteractions'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesInitialManager,
  captureOriginalGroundSourcesPlanningLifetime,
  assertOriginalGroundSourcesPlanningLifetime,
  disposeOriginalGroundSourcesPlanningLifetime,
  type OriginalGroundSourcesPlanningLifetime,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import { activeAuthorityMap, sameAuthorityWorld } from './AuthorityWorldScope'
import {
  originalSpellRangeAllows,
  originalSpellRayAllows,
  originalSpellProjectileTraversal,
  traceOriginalSpellProjectileRay,
  traceOriginalSpellSoundRay,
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
import type {
  AuthorityOriginalSpellRangeInput,
  AuthorityOriginalSpellRayInput,
} from './AuthorityOriginalSpellAdmissionWorld'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import {
  assertOriginalRouteTerrainCatalog,
  readOriginalRouteTerrainSoundDamping,
  type OriginalRouteTerrainCatalog,
} from './OriginalItemBirthTerrain'

export interface AuthorityEditorSpellAdmissionWorldOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly references: AuthorityRuntimeReferences
  readonly resources: AuthorityResources
  readonly doors: DoorInteractions
  readonly geometry: OriginalSpellGeometryContext
  readonly sources: OriginalGroundSources
  /** Capture before legitimate startup registrations replace the initial registry. */
  readonly baseline?: AuthorityEditorSpellSourceBaseline
}
/** Opaque initial-source proof. Disposing it releases the compact admission
 * receipt; a constructed Editor has already copied its own compact state. */
export interface AuthorityEditorSpellSourceBaseline {
  readonly profile: 'editor-source-spell-baseline-v1'
  dispose(): void
}
interface SourceBaselineState {
  sources: OriginalGroundSources | null
  manager: WeakRef<Manager> | null
  readonly rows: Map<string, Source>
  readonly coverage: Set<string>
}
const sourceBaselines = new WeakMap<object, SourceBaselineState>()
interface Source {
  readonly actor: WeakRef<Entity>
  readonly allocation: ReturnType<Manager['captureEntityAllocation']>
  readonly spellFlags: number
  readonly currentAid: number
  readonly sceneryFlags: number | null
  readonly overlays: OriginalObjectOverlayWords | null
  readonly trapUseUnbound: boolean | null
  readonly portalUnlock: 'unbound' | 'bound' | 'unavailable'
}
/** Internal atomic-planner supplement. These weak joins are for the genuine
 * Route image builder only; the pure path kernel receives scalar row indices. */
export interface AuthorityEditorNpcPlanningSupplementRow {
  readonly actor: WeakRef<Entity>
  readonly sourcePath: string
  readonly spellFallback: number
  /** Actual retained effective SCRIPTS_IDX slot3; never Engine-only absence. */
  readonly portalUnlock: 'unbound' | 'bound' | 'unavailable'
  readonly sceneryBootstrap: Readonly<{
    flags: number
    fore: readonly number[]
    back: readonly number[]
    underlay: readonly number[]
  }> | null
}
export interface AuthorityEditorNpcPlanningSupplement {
  readonly profile: 'editor-npc-planning-supplement-v1'
  readonly rows: readonly AuthorityEditorNpcPlanningSupplementRow[]
  dispose(): void
}
export type AuthorityEditorNpcPlanningBindings = Pick<
  AuthorityEditorSpellAdmissionWorldOptions,
  'manager' | 'map' | 'player' | 'scripts' | 'references' | 'resources' | 'doors' | 'sources'
>
interface EditorNpcMotionBinding {
  readonly owner: AuthorityOriginalNpcMotion
  readonly actor: AuthorityEntity
}
const EditorMotionMap = Map,
  editorMotionGet = Map.prototype.get,
  editorMotionHas = Map.prototype.has,
  editorMotionSet = Map.prototype.set,
  editorMotionEach = Map.prototype.forEach
function extendEditorMotionRoster(
  before: ReadonlyMap<AuthorityEntity, EditorNpcMotionBinding>,
  row: EditorNpcMotionBinding,
) {
  const after = new EditorMotionMap<AuthorityEntity, EditorNpcMotionBinding>()
  editorMotionEach.call(before, (value: EditorNpcMotionBinding, key: AuthorityEntity) =>
    editorMotionSet.call(after, key, value),
  )
  editorMotionSet.call(after, row.actor, row)
  return after
}
interface EditorPlanningImageState {
  readonly owner: WeakRef<AuthorityEditorSpellAdmissionWorld>
  readonly options: WeakRef<AuthorityEditorSpellAdmissionWorldOptions>
  readonly sources: WeakRef<Map<string, Source>>
  readonly pcMotion: WeakRef<AuthorityOriginalPcMotion> | null
  readonly npcMotions: WeakRef<Map<AuthorityEntity, EditorNpcMotionBinding>>
  readonly joins: readonly Readonly<{ path: string; source: WeakRef<Source> }>[]
  readonly sourceLife: OriginalGroundSourcesPlanningLifetime
}
const editorPlanningImages = new WeakMap<object, EditorPlanningImageState>(),
  planningWeakGet = WeakMap.prototype.get,
  planningWeakSet = WeakMap.prototype.set,
  planningWeakDelete = WeakMap.prototype.delete
const planningMapGet = Map.prototype.get,
  planningMapEntries = Map.prototype.entries,
  planningMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  planningMapNext = Object.getPrototypeOf(new Map().entries()).next as (this: object) => IteratorResult<unknown>,
  planningDeref = WeakRef.prototype.deref
function editorPlanningImage(
  rows: readonly AuthorityEditorNpcPlanningSupplementRow[],
): AuthorityEditorNpcPlanningSupplement {
  // This escaping closure is made in a scope with no owner/source/lease roots.
  const value: AuthorityEditorNpcPlanningSupplement = Object.freeze({
    profile: 'editor-npc-planning-supplement-v1',
    rows,
    dispose() {
      const state = planningWeakGet.call(editorPlanningImages, value) as EditorPlanningImageState | undefined
      if (state) disposeOriginalGroundSourcesPlanningLifetime(state.sourceLife)
      planningWeakDelete.call(editorPlanningImages, value)
    },
  })
  return value
}
function planningIndices(value: readonly number[], length: number): readonly number[] {
  check(Array.isArray(value) && !types.isProxy(value), 'own bounded planning row indices required')
  const size = Object.getOwnPropertyDescriptor(value, 'length')?.value
  check(Number.isInteger(size) && size >= 0 && size <= length, 'bounded planning row count required')
  const result: number[] = [],
    seen = new Set<number>()
  for (let i = 0; i < size; i++) {
    const index = own(value, String(i))
    check(
      typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < length && !seen.has(index),
      'unique planning row index required',
    )
    seen.add(index)
    result.push(index)
  }
  return result
}
interface Row {
  readonly entity: Entity & AuthorityEntity
  readonly handle: OriginalObjectHandle
  readonly key: string
  readonly incarnation: number
  readonly type: number
  readonly flags: number
  readonly location: readonly [number, number]
  readonly offset: readonly [number, number]
  readonly aid: number | null
}
interface Reads {
  readonly checks: (() => void)[]
  readonly tail: (() => void)[]
  readonly rows: Set<string>
  readonly buckets: Set<string>
}
interface TileEdge {
  readonly object: object
  readonly next: object | null
  readonly key: string
  readonly descriptor: PropertyDescriptor | undefined
}
interface Query {
  readonly profile: 'editor-source-occupancy-query-v1'
}
const TYPE_NAMES =
  'Wall Portal Container Scenery Projectile Weapon Ammo Armor Gold Food Scroll Key KeyRing Written Generic Pc Npc Trap'.split(
    ' ',
  )
// Base FLAGS defines bits0..30; bit31 is reserved and remains unsupported.
const BASE_NAMES = projectOriginalFlags('FLAGS', 0x7fffffff),
  SPELL_NAMES = projectOriginalFlags('SPELL_FLAGS', -1)
const captureAllocation = Manager.prototype.captureEntityAllocation
const assertDraft = ScriptEngine.prototype.assertDraft,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  allocationRow = AuthorityRuntimeReferences.prototype.allocationRow,
  revision = AuthorityRuntimeReferences.prototype.allocationRevision
const NULL = Object.freeze({ low: 0, high: 0 }),
  MAX_BUCKET = 4096
function fail(detail: string): never {
  throw Object.assign(new Error(`Editor source spell admission: ${detail}`), {
    code: 'UNSUPPORTED_EDITOR_SPELL_ADMISSION_WORLD',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function own(value: unknown, key: PropertyKey): unknown {
  check(value && typeof value === 'object' && !types.isProxy(value), 'nonproxy own data required')
  const d = Object.getOwnPropertyDescriptor(value, key)
  check(d && Object.hasOwn(d, 'value'), 'own data field required')
  return d.value
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact own-data declaration required',
  )
  return Object.fromEntries(keys.map(key => [key, own(value, key)]))
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
    'native unsigned word required',
  )
  return value
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'native signed word required',
  )
  return value
}
function handle(value: unknown): OriginalObjectHandle {
  const d = data(value, ['low', 'high'])
  return Object.freeze({ low: word(d.low), high: word(d.high) })
}
const hkey = (h: OriginalObjectHandle) => `${h.low}:${h.high}`
const equal = (a: OriginalObjectHandle, b: OriginalObjectHandle) => a.low === b.low && a.high === b.high
function bits(flags: Flags, names: readonly string[]): number {
  check(
    flags instanceof Flags && types.isSet(flags._set) && !types.isProxy(flags._set),
    'genuine current flag set required',
  )
  let result = 0
  for (const name of Set.prototype.values.call(flags._set)) {
    const index = names.indexOf(name)
    check(index >= 0, 'unknown current native flag')
    result = (result | (2 ** index)) >>> 0
  }
  return result
}
const rowSignature = (r: Row) => JSON.stringify([r.key, r.incarnation, r.type, r.flags, r.location, r.offset, r.aid])
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** This is the only initial-world assertion. A later legitimate registration
 * may replace Manager.entities while retaining each admitted allocation. */
export function captureAuthorityEditorSpellSourceBaseline(
  sources: OriginalGroundSources,
  manager: Manager,
  profile: 'editor-occupancy' | 'aggregate-occupancy' = 'editor-occupancy',
): AuthorityEditorSpellSourceBaseline {
  check(manager instanceof Manager && !types.isProxy(manager), 'genuine initial Manager required')
  assertOriginalGroundSources(sources)
  assertOriginalGroundSourcesInitialManager(sources, manager)
  const supported =
    profile === 'aggregate-occupancy'
      ? sources.maps.every(row => row.proof.census.version === 2)
      : sources.maps.every(row => row.proof.census.version === 1)
  check(sources.maps.length > 0 && supported, 'explicit editor-MOB or selected alpha aggregate source profile required')
  const byPath = new Map([...manager.entities.values()].map(actor => [actor.sourcePath, actor])),
    rows = new Map<string, Source>(),
    coverage = new Set<string>()
  for (const map of sources.maps) {
    for (const sector of map.proof.census.sectors)
      coverage.add(JSON.stringify([map.mapId, sector.sector.y, sector.sector.x]))
    for (const object of map.proof.objects) {
      const actor = byPath.get(object.census.relativePath)
      check(
        actor instanceof Entity &&
          actor.map.id === map.mapId &&
          actor.base.prototype === object.census.prototypeId &&
          !rows.has(actor.sourcePath),
        'complete genuine editor source allocations required',
      )
      const spell = object.effectiveFields.SPELL_FLAGS,
        aid = object.effectiveFields.CURRENT_AID,
        scenery = object.effectiveFields.SCENERY_FLAGS
      check(typeof spell === 'number' && typeof aid === 'number', 'source native spell/AID facts required')
      check(actor.base.type !== 'Scenery' || typeof scenery === 'number', 'source native Scenery flags required')
      rows.set(
        actor.sourcePath,
        Object.freeze({
          actor: new WeakRef(actor),
          allocation: captureAllocation.call(manager, actor),
          spellFlags: spell >>> 0,
          currentAid: aid >>> 0,
          sceneryFlags: actor.base.type === 'Scenery' ? (scenery as number) >>> 0 : null,
          overlays:
            actor.base.type === 'Scenery'
              ? resolveOriginalObjectOverlayWords(captureOriginalObjectOverlayEnvelope(object.record, object.prototype))
              : null,
          trapUseUnbound:
            actor.base.type === 'Trap'
              ? (decodeOriginalScriptSlots(object.effectiveFields.SCRIPTS_IDX)['1']?.scriptId ?? null) === null
              : null,
          portalUnlock:
            actor.base.type === 'Portal'
              ? (decodeOriginalScriptSlots(object.effectiveFields.SCRIPTS_IDX)['3']?.scriptId ?? null) === null
                ? 'unbound'
                : 'bound'
              : 'unavailable',
        }),
      )
    }
  }
  const value: AuthorityEditorSpellSourceBaseline = Object.freeze({
    profile: 'editor-source-spell-baseline-v1',
    dispose() {
      const state = sourceBaselines.get(value)
      if (!state) return
      sourceBaselines.delete(value)
      state.sources = null
      state.manager = null
      state.rows.clear()
      state.coverage.clear()
    },
  })
  sourceBaselines.set(value, { sources, manager: new WeakRef(manager), rows, coverage })
  return value
}
function sourceBaseline(value: unknown, sources: OriginalGroundSources, manager: Manager): SourceBaselineState {
  const state = value && typeof value === 'object' && !types.isProxy(value) ? sourceBaselines.get(value) : undefined
  check(
    state && state.sources === sources && state.manager?.deref() === manager,
    'uncaptured foreign or disposed editor source baseline',
  )
  return state
}

/** Explicit current-occupancy policy for byte-verified source maps.
 * It uses current canonical ECS tile membership and sourcePath/key ordering,
 * never a census-derived native loaded-list/Find/cache/TEMP_ID chronology.
 * Native range, geometry and ray/traversal kernels remain unchanged. The
 * separately branded native admission owner retains its stronger contract. */
export default class AuthorityEditorSpellAdmissionWorld {
  readonly profile = 'editor-source-occupancy-spell-admission-v1' as const
  readonly identity: string
  #options: AuthorityEditorSpellAdmissionWorldOptions | null
  readonly #geometry: OriginalSpellGeometryContext
  readonly #sources = new Map<string, Source>()
  readonly #coverage = new Set<string>()
  readonly #queries = new Map<Query, readonly OriginalObjectHandle[]>()
  #getTile: AuthorityMap['getTile'] | null
  readonly #tileEdges: TileEdge[] = []
  #pcMotion: AuthorityOriginalPcMotion | null = null
  #actorAnimations = new Map<AuthorityEntity, AuthorityOriginalActorAnimation>()
  #npcMotions = new EditorMotionMap<AuthorityEntity, EditorNpcMotionBinding>()
  #operations = 0
  #created = 0
  #cleaned = 0
  constructor(options: AuthorityEditorSpellAdmissionWorldOptions) {
    check(options && typeof options === 'object' && !types.isProxy(options), 'nonproxy editor options required')
    const keys = ['manager', 'map', 'player', 'scripts', 'references', 'resources', 'doors', 'geometry', 'sources'],
      d = data(options, Object.hasOwn(options, 'baseline') ? [...keys, 'baseline'] : keys),
      { baseline: _baseline, ...runtime } = d
    this.#options = Object.freeze(runtime) as unknown as AuthorityEditorSpellAdmissionWorldOptions
    const g = data(d.geometry, ['mode', 'origin', 'limits', 'zoom']),
      origin = data(g.origin, ['x', 'y']),
      limits = data(g.limits, ['x', 'y'])
    this.#geometry = Object.freeze({
      ...g,
      origin: Object.freeze({ ...origin }),
      limits: Object.freeze({ ...limits }),
    }) as unknown as OriginalSpellGeometryContext
    originalSpellLocationXY(NULL, this.#geometry)
    const o = this.#options
    check(
      o.manager instanceof Manager &&
        o.references instanceof AuthorityRuntimeReferences &&
        o.map.entityManager === (o.manager as unknown) &&
        this.#geometry.limits.x === BigInt(o.map.height) * 64n &&
        this.#geometry.limits.y === BigInt(o.map.width) * 64n,
      'real Manager/map and matching native axes required',
    )
    const captured = Object.hasOwn(d, 'baseline')
      ? null
      : captureAuthorityEditorSpellSourceBaseline(o.sources, o.manager)
    try {
      const selected = captured ?? d.baseline,
        state = sourceBaseline(selected, o.sources, o.manager),
        registry = o.manager.entities,
        reference = revision.call(o.references)
      assertOriginalGroundSources(o.sources)
      for (const [path, row] of state.rows) {
        const actor = row.actor.deref(),
          h = actor && handleFor.call(o.references, actor as Entity & AuthorityEntity),
          member = h && allocationRow.call(o.references, h)
        check(
          actor &&
            row.allocation.isCurrent() &&
            actor.manager === o.manager &&
            actor.sourcePath === path &&
            o.manager.entities.get(actor.id) === actor &&
            member &&
            member.row.active &&
            member.actor === (actor as unknown),
          'captured editor source allocation differs from current References',
        )
        this.#sources.set(path, row)
      }
      check(
        sourceBaseline(selected, o.sources, o.manager) === state &&
          o.manager.entities === registry &&
          revision.call(o.references) === reference,
        'editor source baseline or current reference prefix changed during admission',
      )
      for (const sector of state.coverage) this.#coverage.add(sector)
    } finally {
      captured?.dispose()
    }
    let tileFunction: unknown
    for (const key of ['getTile', 'getSectorFromLocation']) {
      let object: object | null = o.map
      for (let depth = 0; object; depth++) {
        check(depth < 8 && !types.isProxy(object), 'bounded trusted map method chain required')
        const descriptor = Object.getOwnPropertyDescriptor(object, key),
          next = Object.getPrototypeOf(object) as object | null
        this.#tileEdges.push({ object, next, key, descriptor })
        if (descriptor) {
          check(
            Object.hasOwn(descriptor, 'value') && typeof descriptor.value === 'function',
            'known map method must be data',
          )
          if (key === 'getTile') tileFunction = descriptor.value
          break
        }
        object = next
      }
    }
    check(typeof tileFunction === 'function' && !types.isProxy(tileFunction), 'canonical tile lookup required')
    this.#getTile = tileFunction as AuthorityMap['getTile']
    this.identity = createHash('sha256')
      .update(
        JSON.stringify([
          this.profile,
          o.sources.identity,
          o.references.identity,
          o.map.id,
          'current-ecs-tile/sourcePath/allocation-key-v1',
        ]),
      )
      .digest('hex')
    this.#live()
    this.#handle(o.player)
    readAuthorityResourceActor(o.resources, o.player)
    readOriginalPortalAdmissionState(o.doors, o.player)
  }
  #live(requireActiveMap = true): AuthorityEditorSpellAdmissionWorldOptions {
    const o = this.#options
    check(o, 'disposed editor admission')
    assertOriginalGroundSources(o.sources)
    for (const edge of this.#tileEdges) {
      const d = Object.getOwnPropertyDescriptor(edge.object, edge.key),
        e = edge.descriptor
      check(
        Object.getPrototypeOf(edge.object) === edge.next &&
          (!e
            ? !d
            : !!d &&
              d.value === e.value &&
              d.get === e.get &&
              d.set === e.set &&
              d.writable === e.writable &&
              d.enumerable === e.enumerable &&
              d.configurable === e.configurable),
        'canonical map method descriptor changed',
      )
    }
    check(
      o.map.entityManager === (o.manager as unknown) &&
        (!requireActiveMap || activeAuthorityMap(o.map) === o.map) &&
        sameAuthorityWorld(o.map, readAuthorityScriptsBindingMap(o.scripts, o.player)) &&
        o.manager.entities.get(o.player.id) === (o.player as unknown),
      'canonical world/Manager/tile binding changed',
    )
    return o
  }
  /** Trusted one-time composition after verified clip loading. The real
   * motion owner, not a caller callback or separately injected Aid, supplies
   * this controlled PC's current native word and accepted private offset. */
  bindPcMotion(motion: AuthorityOriginalPcMotion): void {
    const o = this.#live()
    check(
      this.#operations === 0 && this.#queries.size === 0,
      'quiescent editor admission required for PC motion binding',
    )
    assertAuthorityOriginalPcMotionBindings(motion, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      scripts: o.scripts,
      resources: o.resources,
      references: o.references,
    })
    check(!this.#pcMotion || this.#pcMotion === motion, 'editor PC motion is already bound')
    this.#pcMotion = motion
  }
  bindNpcMotion(motion: AuthorityOriginalNpcMotion, actor: AuthorityEntity): void {
    check(!this.#actorAnimations.has(actor), 'actor already has an animation word provider')
    const o = this.#live()
    check(this.#operations === 0 && this.#queries.size === 0, 'quiescent editor admission required for NPC binding')
    assertAuthorityOriginalNpcMotionBindings(motion, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      actor,
      scripts: o.scripts,
      resources: o.resources,
      references: o.references,
    })
    check(!editorMotionHas.call(this.#npcMotions, actor), 'editor NPC motion is already bound for this actor')
    check(!this.#actorAnimations.has(actor), 'editor actor already has an animation word provider')
    this.#npcMotions = extendEditorMotionRoster(this.#npcMotions, Object.freeze({ owner: motion, actor }))
  }
  bindActorAnimation(owner: AuthorityOriginalActorAnimation, actor: AuthorityEntity): void {
    const o = this.#live()
    check(
      this.#operations === 0 &&
        this.#queries.size === 0 &&
        actor !== o.player &&
        !editorMotionHas.call(this.#npcMotions, actor) &&
        !this.#actorAnimations.has(actor),
      'quiescent unbound editor actor required',
    )
    assertAuthorityOriginalActorAnimationBindings(
      owner,
      {
        manager: o.manager,
        map: o.map,
        player: o.player,
        scripts: o.scripts,
        resources: o.resources,
        references: o.references,
      },
      actor,
    )
    this.#actorAnimations.set(actor, owner)
  }
  #row(subject: OriginalObjectHandle): Row {
    const o = this.#live(),
      member = allocationRow.call(o.references, subject),
      entity = member?.actor
    check(
      member &&
        member.row.active &&
        entity instanceof Entity &&
        entity.manager === o.manager &&
        o.manager.entities.get(entity.id) === entity &&
        entity.map === (o.map as unknown),
      'current executable occupancy allocation required',
    )
    const source = this.#sources.get(entity.sourcePath)
    check(!source || (source.actor.deref() === entity && source.allocation.isCurrent()), 'source allocation replaced')
    const actor = entity as Entity & AuthorityEntity,
      type = TYPE_NAMES.indexOf(String(actor.base.type)),
      current = actor.visual?.classes.current,
      raw = current?.rawId,
      offset = actor.base.offset
    let aid = raw === undefined ? null : word(raw),
      screenOffset: readonly [number, number] | null = null
    if (actor === o.player && this.#pcMotion) {
      aid = motionAid(this.#pcMotion, actor)
      screenOffset = motionOffset(this.#pcMotion, actor)
      check(aid !== null && screenOffset !== null, 'bound controlled PC motion facts required')
    }
    const motions = this.#npcMotions,
      motion = editorMotionGet.call(motions, actor) as EditorNpcMotionBinding | undefined
    if (motion) {
      aid = peekAuthorityOriginalNpcCurrentAid(motion.owner, actor)
      screenOffset = readAuthorityOriginalNpcSourceOffset(motion.owner, actor)
      check(this.#npcMotions === motions, 'editor motion roster changed during Source projection')
      check(aid !== null && screenOffset !== null, 'bound NPC motion facts required')
    }
    const registered = this.#actorAnimations.get(actor)
    if (registered) {
      aid = readAuthorityOriginalActorAnimationWord(registered, actor)
      check(aid !== null, 'registered actor word unavailable')
    }
    let flags = bits(actor.base.flags, BASE_NAMES)
    if (typeof actor.scriptOff === 'boolean') flags = (actor.scriptOff ? flags | 2 : flags & ~2) >>> 0
    check(!source || raw !== undefined, 'source current AID projection removed')
    check(type >= 0, 'native object type required')
    check(offset, 'current screen offset requires an explicit field')
    return {
      entity: actor,
      handle: subject,
      key: member.row.key,
      incarnation: member.row.incarnation,
      type,
      flags,
      location: Object.freeze([signed(actor.base.location.x), signed(actor.base.location.y)]),
      offset: Object.freeze([signed(screenOffset?.[0] ?? offset.x), signed(screenOffset?.[1] ?? offset.y)]),
      aid,
    }
  }
  #handle(entity: unknown): OriginalObjectHandle | null {
    if (entity === null) return null
    const o = this.#live()
    check(
      entity instanceof Entity && !types.isProxy(entity) && entity.manager === o.manager,
      'genuine world Entity required',
    )
    const h = handleFor.call(o.references, entity as unknown as AuthorityEntity)
    check(h, 'current executable reference required')
    this.#row(h)
    return h
  }
  #bucket(at: OriginalSpellLocation, mask: 3 | 0x3801f): readonly OriginalObjectHandle[] {
    const o = this.#live(),
      x = at.high,
      y = at.low
    check(
      this.#coverage.has(JSON.stringify([o.map.id, Math.floor(x / 64), Math.floor(y / 64)])),
      'query lies outside complete supplied editor SEC coverage',
    )
    check(this.#getTile, 'tile owner disposed')
    const tile = Reflect.apply(this.#getTile, o.map, [x, y])
    check(tile && typeof tile === 'object' && !types.isProxy(tile), 'actual loaded ECS tile required')
    const rows: Row[] = [],
      seen = new Set<string>()
    for (let type = 0; type < TYPE_NAMES.length; type++)
      if (mask & (1 << type)) {
        const d = Object.getOwnPropertyDescriptor(tile, TYPE_NAMES[type]!)
        if (!d) continue
        check(
          Object.hasOwn(d, 'value') &&
            d.value &&
            typeof d.value === 'object' &&
            !types.isProxy(d.value) &&
            [Object.prototype, null].includes(Object.getPrototypeOf(d.value)),
          'plain canonical ECS tile membership required',
        )
        const ids = Reflect.ownKeys(d.value)
        check(ids.length <= MAX_BUCKET, 'modern occupancy bucket bound')
        for (const id of ids) {
          check(typeof id === 'string', 'tile key must be a string')
          const actor = own(d.value, id),
            h = this.#handle(actor)
          check(h, 'nonnull tile allocation required')
          const row = this.#row(h),
            key = hkey(h)
          check(
            row.entity.id === id &&
              row.type === type &&
              row.location[0] === x &&
              row.location[1] === y &&
              !seen.has(key),
            'tile membership/type/LOCATION differs from current allocation',
          )
          seen.add(key)
          if (!(row.flags & 3)) rows.push(row)
        }
      }
    check(rows.length <= MAX_BUCKET, 'modern aggregate occupancy bound')
    rows.sort((a, b) => compare(a.entity.sourcePath, b.entity.sourcePath) || compare(a.key, b.key))
    return Object.freeze(rows.map(row => Object.freeze({ ...row.handle })))
  }
  #spellFlags(subject: OriginalObjectHandle): number {
    const row = this.#row(subject),
      flags = row.entity.spell?.flags
    if (flags) return bits(flags, SPELL_NAMES)
    const source = this.#sources.get(row.entity.sourcePath)
    check(source, 'missing current Spell flags have no genuine immutable source fact')
    return source.spellFlags
  }
  #portalOpen(subject: OriginalObjectHandle): boolean {
    const row = this.#row(subject)
    check(row.type === 1 && row.aid !== null && row.aid >>> 28 === 3, 'native current Portal AID required')
    const state = readOriginalPortalAdmissionState(this.#live().doors, row.entity)
    check(state && state.rawId === row.aid, 'actual current source Portal owner required')
    return state.open
  }
  #stageGuard(draft: ScriptTransactionDraft): void {
    const o = this.#live()
    assertDraft.call(o.scripts.engine, draft)
    for (const entity of o.manager.entities.values())
      if (entity.map === (o.map as unknown) && (entity.base.type === 'Pc' || entity.base.type === 'Npc')) {
        const h = this.#handle(entity)!,
          r = this.#row(h),
          id = entity.id === '0' ? '0' : entity.sourcePath,
          pose = draft.stationaryObjectPose(id)
        check(
          draft.objectIsOff(id) === !!(r.flags & 2) &&
            pose.mapId === o.map.id &&
            pose.location[0] === r.location[0] &&
            pose.location[1] === r.location[1],
          'staged Off/movement has no committed modern occupancy yet',
        )
      }
  }
  #host(reads: Reads, draft?: ScriptTransactionDraft): OriginalSpellAdmissionHost<OriginalObjectHandle, Query> {
    const o = this.#live(),
      row = (subject: OriginalObjectHandle) => {
        const r = this.#row(subject),
          key = hkey(subject)
        if (!reads.rows.has(key)) {
          reads.rows.add(key)
          const expected = rowSignature(r)
          reads.tail.push(() =>
            check(rowSignature(this.#row(subject)) === expected, 'reached occupancy facts changed before installation'),
          )
        }
        return r
      }
    return {
      sameActor: equal,
      objectType: s => row(s).type,
      objectFlags: s => row(s).flags,
      objectLocation: s => {
        const p = row(s).location
        return { low: p[1], high: p[0] }
      },
      objectOffsetX: s => row(s).offset[0],
      objectOffsetY: s => row(s).offset[1],
      currentArt: s => word(row(s).aid),
      spellFlags: s => {
        row(s)
        const n = this.#spellFlags(s)
        reads.tail.push(() => check(this.#spellFlags(s) === n, 'reached current Spell flags changed'))
        return n
      },
      portalOpen: s => {
        row(s)
        const n = this.#portalOpen(s)
        reads.tail.push(() => check(this.#portalOpen(s) === n, 'reached Portal state changed'))
        return n
      },
      isDead: s => {
        const r = row(s),
          n = readAuthorityResourceActor(o.resources, r.entity, draft).life === 'dead'
        reads.checks.push(() =>
          check(
            (readAuthorityResourceActor(o.resources, this.#row(s).entity).life === 'dead') === n,
            'reached canonical life changed',
          ),
        )
        return n
      },
      inventoryOwner: () => fail('held item-target lookup is outside selected critter-target admission'),
      artRotation: aid => {
        check(aid >>> 28 === 1 || aid >>> 28 === 3, 'native Wall/Portal AID required')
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
      locationXY: a => originalSpellLocationXY(a, this.#geometry),
      locationAt: p => {
        const a = originalSpellLocationAt(p, this.#geometry)
        check(a, 'native unprojection did not write LOCATION')
        return a
      },
      rotationBetween: originalSpellRotationBetween,
      locationInDirection: (a, d) => originalSpellLocationInDirection(a, d, this.#geometry),
      queryLocation: (at, mask) => {
        check(this.#queries.size < 4096, 'modern acquired-query bound')
        const handles = this.#bucket(at, mask),
          signature = JSON.stringify([at.low, at.high, mask])
        if (!reads.buckets.has(signature)) {
          reads.buckets.add(signature)
          const expected = JSON.stringify(handles)
          reads.checks.push(() =>
            check(JSON.stringify(this.#bucket(at, mask)) === expected, 'reached ECS occupancy bucket changed'),
          )
        }
        const token: Query = Object.freeze({ profile: 'editor-source-occupancy-query-v1' })
        this.#queries.set(token, handles)
        this.#created++
        return token
      },
      handles: token => {
        const rows = this.#queries.get(token)
        check(rows, 'foreign or released modern occupancy query')
        for (const h of rows) this.#row(h)
        return rows
      },
      cleanupQuery: token => {
        check(this.#queries.delete(token), 'foreign or released modern occupancy query')
        this.#cleaned++
      },
    }
  }
  #operation<T>(
    draft: ScriptTransactionDraft | undefined,
    action: (host: OriginalSpellAdmissionHost<OriginalObjectHandle, Query>, reads: Reads) => T,
  ): T {
    const o = this.#live()
    if (draft) assertDraft.call(o.scripts.engine, draft)
    const execute = () => {
      const registry = o.manager.entities,
        allocation = revision.call(o.references),
        reads: Reads = { checks: [], tail: [], rows: new Set(), buckets: new Set() },
        terminal = () => {
          check(
            this.#live() === o && o.manager.entities === registry && revision.call(o.references) === allocation,
            'world/reference prefix changed during admission',
          )
        }
      if (draft) this.#stageGuard(draft)
      const review = () => {
        for (let index = 0; index < reads.checks.length; index++) reads.checks[index]!()
        for (let index = 0; index < reads.tail.length; index++) reads.tail[index]!()
        terminal()
      }
      let result: T | undefined,
        failed = false,
        fault: unknown
      try {
        result = action(this.#host(reads, draft), reads)
      } catch (error) {
        failed = true
        fault = error
      }
      // One defining close owns both success and failure. In particular a
      // failing action must not bypass its already-reached DATA/lifetime tail.
      try {
        review()
      } catch (error) {
        if (failed) throw new AggregateError([fault, error], 'Editor admission action and independent close failed')
        throw error
      }
      if (failed) throw fault
      if (draft)
        draft.enlist({
          preflightApply: review,
          apply: review,
          rollback() {},
          discard() {
            reads.checks.length = 0
            reads.tail.length = 0
          },
          publish() {
            reads.checks.length = 0
            reads.tail.length = 0
          },
        })
      return result as T
    }
    this.#operations++
    try {
      return draft ? draft.guard(execute) : execute()
    } finally {
      this.#operations--
    }
  }
  /** Reached pair only: no occupancy query and no whole-map draft query. The
   * caller authenticates its draft/aliases and retains this actual row review. */
  readSpeechFacing(
    speaker: AuthorityEntity,
    listener: AuthorityEntity,
  ): Readonly<{
    speakerType: number
    speakerWord: number
    speakerLocation: OriginalSpellLocation
    listenerLocation: OriginalSpellLocation
  }> {
    return this.#operation(undefined, host => {
      const from = this.#handle(speaker),
        to = this.#handle(listener)
      check(from && to, 'current speech actors required')
      return Object.freeze({
        speakerType: host.objectType(from),
        speakerWord: host.currentArt(from),
        speakerLocation: Object.freeze(host.objectLocation(from)),
        listenerLocation: Object.freeze(host.objectLocation(to)),
      })
    })
  }
  assertBindings(
    manager: Manager,
    map: AuthorityMap,
    player: AuthorityEntity,
    scripts: AuthorityScripts,
    resources: AuthorityResources,
    scope: 'active' | 'retained' = 'active',
  ): void {
    const o = this.#live(scope !== 'retained')
    check(
      o.manager === manager &&
        o.map === map &&
        o.player === player &&
        o.scripts === scripts &&
        o.resources === resources,
      'admission belongs to another editor source world',
    )
  }
  /** These source facts are for genuine ordered actor-route queries. They do
   * not expose the separately sorted projectile occupancy bucket. */
  assertNpcRouteBindings(
    expected: Pick<
      AuthorityEditorSpellAdmissionWorldOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references' | 'sources' | 'doors'
    > & { readonly motion: AuthorityOriginalNpcMotion; readonly actor: AuthorityEntity },
  ): void {
    const o = this.#live()
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'sources', 'doors'] as const)
      check(o[key] === expected[key], 'route adapter belongs to another Editor source world')
    const motion = editorMotionGet.call(this.#npcMotions, expected.actor) as EditorNpcMotionBinding | undefined
    check(
      motion?.owner === expected.motion && motion.actor === expected.actor,
      'route adapter has another NPC Motion owner',
    )
  }
  /** No Source/References/Visual/map callbacks occur here. Full current
   * allocation review is a separate boundary operation below. Immutable
   * initial facts do not admit metadata-only or newly allocated actors. */
  captureNpcPlanningSupplement(expected: AuthorityEditorNpcPlanningBindings): AuthorityEditorNpcPlanningSupplement {
    check(this.#actorAnimations.size === 0, 'registered actor word providers require a genuine planning supplement')
    const o = this.#options
    check(o, 'disposed editor planning owner')
    const keys = ['manager', 'map', 'player', 'scripts', 'references', 'resources', 'doors', 'sources'] as const,
      supplied = data(expected, keys)
    for (const key of keys) check(o[key] === supplied[key], 'foreign editor planning tuple')
    const sourceLife = captureOriginalGroundSourcesPlanningLifetime(o.sources, o.manager)
    let image: AuthorityEditorNpcPlanningSupplement | undefined
    try {
      const rows: AuthorityEditorNpcPlanningSupplementRow[] = [],
        joins: { path: string; source: WeakRef<Source> }[] = [],
        iterator = planningMapEntries.call(this.#sources)
      for (let next = planningMapNext.call(iterator); !next.done; next = planningMapNext.call(iterator)) {
        const [path, source] = next.value as [string, Source]
        check(Object.isFrozen(source), 'immutable private editor source required')
        const overlays = source.overlays
        if (overlays)
          check(
            Object.isFrozen(overlays) &&
              Object.isFrozen(overlays.fore) &&
              Object.isFrozen(overlays.back) &&
              Object.isFrozen(overlays.underlay),
            'immutable native Scenery overlay source required',
          )
        const scenery =
          source.sceneryFlags === null
            ? null
            : Object.freeze({
                flags: source.sceneryFlags,
                fore: overlays?.fore ?? Object.freeze([]),
                back: overlays?.back ?? Object.freeze([]),
                underlay: overlays?.underlay ?? Object.freeze([]),
              })
        check(
          !scenery || (scenery.fore.length === 7 && scenery.back.length === 7 && scenery.underlay.length === 4),
          'complete private Scenery lanes required',
        )
        rows.push(
          Object.freeze({
            actor: source.actor,
            sourcePath: path,
            spellFallback: source.spellFlags,
            portalUnlock: source.portalUnlock,
            sceneryBootstrap: scenery,
          }),
        )
        joins.push(Object.freeze({ path, source: new WeakRef(source) }))
      }
      image = editorPlanningImage(Object.freeze(rows))
      planningWeakSet.call(
        editorPlanningImages,
        image,
        Object.freeze({
          owner: new WeakRef(this),
          options: new WeakRef(o),
          sources: new WeakRef(this.#sources),
          pcMotion: this.#pcMotion ? new WeakRef(this.#pcMotion) : null,
          npcMotions: new WeakRef(this.#npcMotions),
          joins: Object.freeze(joins),
          sourceLife,
        }),
      )
      this.#assertNpcPlanningSupplement(image)
      return image
    } catch (error) {
      if (image) planningWeakDelete.call(editorPlanningImages, image)
      disposeOriginalGroundSourcesPlanningLifetime(sourceLife)
      throw error
    }
  }
  /** Callback-free reproject/assert. This checks private identities and the
   * already immutable source cells, never a cached live-allocation verdict. */
  assertNpcPlanningSupplement(image: AuthorityEditorNpcPlanningSupplement): void {
    this.#assertNpcPlanningSupplement(image)
  }
  #assertNpcPlanningSupplement(image: AuthorityEditorNpcPlanningSupplement): void {
    const state = planningWeakGet.call(editorPlanningImages, image) as EditorPlanningImageState | undefined
    check(
      state &&
        planningDeref.call(state.owner) === this &&
        planningDeref.call(state.options) === this.#options &&
        planningDeref.call(state.sources) === this.#sources &&
        this.#options &&
        (state.pcMotion ? planningDeref.call(state.pcMotion) : null) === this.#pcMotion &&
        planningDeref.call(state.npcMotions) === this.#npcMotions,
      'foreign disposed or rebound editor planning image',
    )
    assertOriginalGroundSourcesPlanningLifetime(state.sourceLife, this.#options.sources, this.#options.manager)
    check(
      planningMapSize.call(this.#sources) === state.joins.length && image.rows.length === state.joins.length,
      'editor planning source cardinality changed',
    )
    for (let i = 0; i < state.joins.length; i++) {
      const join = state.joins[i],
        source = planningDeref.call(join.source) as Source | undefined,
        row = image.rows[i],
        scenery = row.sceneryBootstrap
      check(
        source &&
          planningMapGet.call(this.#sources, join.path) === source &&
          source.actor === row.actor &&
          row.sourcePath === join.path &&
          source.spellFlags === row.spellFallback &&
          source.portalUnlock === row.portalUnlock,
        'editor planning source join changed',
      )
      check(
        source.sceneryFlags === null
          ? scenery === null
          : !!scenery &&
              source.overlays !== null &&
              scenery.flags === source.sceneryFlags &&
              scenery.fore === source.overlays?.fore &&
              scenery.back === source.overlays.back &&
              scenery.underlay === source.overlays.underlay,
        'editor planning immutable Scenery source changed',
      )
    }
  }
  /** Full genuine review OUTSIDE pure image capture/search. Only rows reached
   * by the image consumer are checked, preserving unavailable-row laziness.
   * Ground/References own the complete current membership/physical image. */
  reviewNpcPlanningSupplement(image: AuthorityEditorNpcPlanningSupplement, selected: readonly number[]): void {
    this.#assertNpcPlanningSupplement(image)
    const indices = planningIndices(selected, image.rows.length),
      o = this.#live()
    for (const index of indices) {
      const row = image.rows[index],
        source = planningMapGet.call(this.#sources, row.sourcePath) as Source | undefined,
        actor = planningDeref.call(row.actor) as Entity | undefined
      check(
        source &&
          actor &&
          source.actor === row.actor &&
          source.allocation.isCurrent() &&
          actor.manager === o.manager &&
          actor.sourcePath === row.sourcePath &&
          actor.map === (o.map as unknown) &&
          o.manager.entities.get(actor.id) === actor,
        'editor planning source allocation changed',
      )
      const subject = handleFor.call(o.references, actor as Entity & AuthorityEntity),
        member = subject && allocationRow.call(o.references, subject)
      check(
        member?.row.active && member.actor === (actor as unknown) && source.allocation.isCurrent(),
        'editor planning source differs from genuine current References',
      )
    }
    this.#assertNpcPlanningSupplement(image)
  }
  #npcRouteEntity(subject: OriginalObjectHandle): Entity & AuthorityEntity {
    const o = this.#live(),
      member = allocationRow.call(o.references, subject),
      actor = member?.actor
    check(
      member &&
        member.row.active &&
        actor instanceof Entity &&
        !types.isProxy(actor) &&
        actor.manager === o.manager &&
        o.manager.entities.get(actor.id) === actor &&
        actor.map === (o.map as unknown),
      'current executable route allocation required',
    )
    const source = this.#sources.get(actor.sourcePath)
    check(
      !source || (source.actor.deref() === actor && source.allocation.isCurrent()),
      'route source allocation replaced',
    )
    return actor as Entity & AuthorityEntity
  }
  readNpcRouteSpellFlags(subject: OriginalObjectHandle): number {
    const actor = this.#npcRouteEntity(subject),
      flags = actor.spell?.flags
    if (flags) return bits(flags, SPELL_NAMES)
    const source = this.#sources.get(actor.sourcePath)
    check(source, 'missing route Spell flags have no genuine immutable source fact')
    return source.spellFlags
  }
  readNpcRouteScenerySourceFlags(subject: OriginalObjectHandle): Readonly<{ initial: number; current: number }> {
    const actor = this.#npcRouteEntity(subject),
      source = this.#sources.get(actor.sourcePath)
    check(
      actor.base.type === 'Scenery' &&
        source?.sceneryFlags !== null &&
        source?.sceneryFlags !== undefined &&
        actor.scenery?.flags,
      'actual initial source Scenery allocation/flags required',
    )
    const names = projectOriginalFlags('SCENERY_FLAGS', 0x7ff)
    return Object.freeze({ initial: source.sceneryFlags, current: bits(actor.scenery.flags, names) })
  }
  /** Initial literal native lanes only. This is one conjunct, not a claim
   * that deferred/current native fire goals are absent. */
  readNpcRouteSceneryBootstrapFacts(subject: OriginalObjectHandle): Readonly<{
    initialFlags: number
    currentFlags: number
    fore: readonly number[]
    back: readonly number[]
    underlay: readonly number[]
  }> {
    const actor = this.#npcRouteEntity(subject),
      source = this.#sources.get(actor.sourcePath)
    check(
      actor.base.type === 'Scenery' &&
        source?.sceneryFlags !== null &&
        source?.sceneryFlags !== undefined &&
        source.overlays &&
        actor.scenery?.flags,
      'actual initial source Scenery allocation/overlays/flags required',
    )
    const current = bits(actor.scenery.flags, projectOriginalFlags('SCENERY_FLAGS', 0x7ff))
    return Object.freeze({
      initialFlags: source.sceneryFlags,
      currentFlags: current,
      fore: source.overlays.fore,
      back: source.overlays.back,
      underlay: source.overlays.underlay,
    })
  }
  /** Native absent SCRIPT_IDX1 only, from the real initial source record and
   * prototype. This is not attachment.flags or a missing compiled program. */
  assertNpcRouteTrapUseAbsent(subject: OriginalObjectHandle): void {
    const actor = this.#npcRouteEntity(subject),
      source = this.#sources.get(actor.sourcePath)
    check(
      actor.base.type === 'Trap' && source?.trapUseUnbound === true,
      'reached Trap requires genuine source-absent Use1 metadata; compiled-header/action interception is not enrolled',
    )
  }
  readNpcRoutePortalState(subject: OriginalObjectHandle): Readonly<{ rawId: number; open: boolean }> {
    const actor = this.#npcRouteEntity(subject)
    check(actor.base.type === 'Portal', 'actual Portal allocation required')
    const raw = actor.visual?.getCurrent()?.rawId
    check(raw !== undefined && word(raw) >>> 28 === 3, 'native current Portal AID required')
    const state = readOriginalPortalAdmissionState(this.#live().doors, actor)
    check(state && state.rawId === raw, 'actual current source Portal owner required')
    return Object.freeze({ rawId: raw, open: state.open })
  }
  /** Genuine current selected Critter point/offset and captured native geometry.
   * This supplies no brightness, cache write or replacement Source sampler. */
  sourceAttackPointLightInputs(
    input: Parameters<AuthorityEditorSpellAdmissionWorld['sourceAttackRay']>[0],
    draft: ScriptTransactionDraft,
  ) {
    return this.#operation(draft, (_base, reads) => {
      const d = data(input, ['parent', 'target', 'targetLocation', 'ground', 'image']),
        o = this.#live(),
        from = this.#handle(d.parent),
        to = this.#handle(d.target)
      check(from && to, 'actual Source actor and selected light target required')
      const native = sourceAttackRayImageFunctions(),
        ground = d.ground as AuthoritySourceGroundOrder,
        image = d.image as import('./AuthorityOriginalNpcPlanningImage').AuthorityOriginalNpcPlanningReservation,
        review = () => native.assertAuthorityOriginalAttackRayImage(image, this, ground, draft, from, to)
      review()
      reads.checks.push(review)
      const fact = native.readAuthorityOriginalAttackRayFact(image, this, ground, draft, to, 'base'),
        at = handle(d.targetLocation)
      check(
        at.low === fact.location.low && at.high === fact.location.high,
        'actual current Source light target LOCATION required',
      )
      const query = originalPointLightQuery(at, fact.offset, this.#geometry)
      check(query, 'native point query did not produce a sector rectangle')
      const firstX = Math.floor(query.firstX / 64),
        lastX = Math.floor(query.lastX / 64),
        firstY = Math.floor(query.firstY / 64),
        lastY = Math.floor(query.lastY / 64)
      check((lastX - firstX + 1) * (lastY - firstY + 1) <= 4096, 'native point query sector bound exceeded')
      for (let y = firstY; y <= lastY; y++)
        for (let x = firstX; x <= lastX; x++)
          check(
            this.#coverage.has(JSON.stringify([o.map.id, y, x])),
            'point light rectangle lies outside complete source SEC coverage',
          )
      return Object.freeze({
        geometry: this.#geometry,
        at: Object.freeze({ ...at }),
        offset: Object.freeze([...fact.offset]) as readonly [number, number],
      })
    })
  }
  /** Exact4ADE00 with current native Ground facts and loaded-list order.
   * Source-only basic facts remain read-only. Reached life/Spell/Portal facts
   * still require the existing defining Source adapters; no action is granted. */
  sourceAttackRay(
    input: Readonly<{
      parent: AuthorityEntity
      target: AuthorityEntity
      targetLocation: OriginalSpellLocation
      ground: AuthoritySourceGroundOrder
      image: import('./AuthorityOriginalNpcPlanningImage').AuthorityOriginalNpcPlanningReservation
    }>,
    draft: ScriptTransactionDraft,
  ): OriginalSpellTraversal<OriginalObjectHandle> {
    return this.#operation(draft, (base, reads) => {
      const d = data(input, ['parent', 'target', 'targetLocation', 'ground', 'image']),
        o = this.#live(),
        from = this.#handle(d.parent),
        to = this.#handle(d.target)
      check(from && to, 'actual Source actor and selected target handles required')
      const at = handle(d.targetLocation),
        ground = d.ground as AuthoritySourceGroundOrder,
        image = d.image as import('./AuthorityOriginalNpcPlanningImage').AuthorityOriginalNpcPlanningReservation,
        native = sourceAttackRayImageFunctions(),
        tokens = new AttackRayMap<Query, readonly OriginalObjectHandle[]>(),
        review = () => native.assertAuthorityOriginalAttackRayImage(image, this, ground, draft, from, to),
        fact = (h: OriginalObjectHandle, facet: 'base' | 'flags' | 'spell' | 'portal' | 'life' = 'base') =>
          native.readAuthorityOriginalAttackRayFact(image, this, ground, draft, h, facet)
      review()
      check(fact(to).type === 15 || fact(to).type === 16, 'actual selected Native Critter target required')
      // The operation closes immediately after this fixed action returns and
      // again at preflight/apply. Register through captured native dispatch;
      // a replaced public Array.push cannot remove the only immediate close.
      attackRayApply(attackRayPush, reads.checks, [
        () => {
          review()
          check(attackRayApply(attackRaySize, tokens, []) === 0, 'Source attack ray leaked a loaded query')
        },
      ])
      const actual = fact(to).location
      check(
        at.low === actual.low && at.high === actual.high,
        'captured native target LOCATION differs from current Source target',
      )
      // Every mutable ray operand comes from the same immutable, genuinely
      // owned scene. Geometry codecs close only over the frozen native axes.
      // No callback-bearing live Entity/Ground provider runs inside the kernel.
      const host: OriginalSpellAdmissionHost<OriginalObjectHandle, Query> = {
        ...base,
        objectType: h => fact(h).type,
        objectFlags: h => fact(h, 'flags').flags,
        objectLocation: h => fact(h).location,
        objectOffsetX: h => fact(h).offset[0],
        objectOffsetY: h => fact(h).offset[1],
        currentArt: h => word(fact(h).currentArt),
        spellFlags: h => fact(h, 'spell').spellFlags!,
        portalOpen: h => fact(h, 'portal').portalOpen!,
        isDead: h => fact(h, 'life').dead!,
        inventoryOwner: () => fail('held Native ray target requires its genuine owner'),
        queryLocation: (tile, mask) => {
          const rows = native.queryAuthorityOriginalAttackRayGround(image, this, ground, draft, tile, mask),
            handles: OriginalObjectHandle[] = []
          for (const h of rows) if ((fact(h, 'flags').flags & 3) === 0) handles.push(h)
          const token: Query = attackRayFreeze({ profile: 'editor-source-occupancy-query-v1' })
          attackRayApply(attackRaySet, tokens, [token, attackRayFreeze(handles)])
          return token
        },
        handles: token => {
          const handles = attackRayApply(attackRayGet, tokens, [token]) as readonly OriginalObjectHandle[] | undefined
          check(handles, 'foreign or released Source attack ray query')
          return handles
        },
        cleanupQuery: token => {
          check(attackRayApply(attackRayDelete, tokens, [token]), 'foreign or released Source attack ray query')
        },
      }
      return traceOriginalSpellProjectileRay(from, at, host)
    })
  }
  rangeAllows(input: AuthorityOriginalSpellRangeInput, draft?: ScriptTransactionDraft): boolean {
    return this.#operation(draft, host => {
      const d = data(input, ['from', 'target', 'targetLocation', 'range'])
      return originalSpellRangeAllows(
        {
          from: handle(d.from),
          target: this.#handle(d.target),
          targetLocation: handle(d.targetLocation),
          range: d.range as number,
        },
        host,
      )
    })
  }
  /** A selected defender callback reads maintained Ground order and committed
   * poses. Its ephemeral World claim cannot create a Native planning writer. */
  defenderAttackPointLightInputs(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
    this.#live() // Brand before any supplied World, grant or draft.
    const scene = defenderRayScene(world, this, grant, draft)
    return this.#pointLightInputs(scene, draft, () =>
      check(defenderRayScene(world, this, grant, draft) === scene, 'defender point claim changed'),
    )
  }
  pcItemUsePointLightInputs(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
    this.#live()
    const read = (pcItemLightSceneReader ??= (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcItemLightScene),
      scene = read(world, this, grant, draft)
    return this.#pointLightInputs(
      scene,
      draft,
      () => check(read(world, this, grant, draft) === scene, 'PC item point claim changed'),
      true,
    )
  }
  #pointLightInputs(
    scene: import('./AuthorityOriginalSpellWorld').AuthorityOriginalDefenderRayScene,
    draft: ScriptTransactionDraft,
    selected: () => void,
    portal = false,
  ) {
    selected()
    return this.#operation(draft, (_base, reads) => {
      const o = this.#live()
      check(
        scene.references === o.references && scene.mapId === o.map.id,
        'defender light belongs to another physical world',
      )
      const from = this.#handle(scene.actor),
        to = this.#handle(scene.target)
      check(from && to, 'actual defender light References required')
      const ground = scene.ground,
        epoch = defenderGroundEpoch.call(ground),
        generation = revision.call(o.references),
        source = defenderGroundRead.call(ground, from),
        target = defenderGroundRead.call(ground, to),
        prefix = () => {
          check(
            this.#live() === o &&
              defenderGroundEpoch.call(ground) === epoch &&
              revision.call(o.references) === generation,
            'defender light Ground/Reference generation changed',
          )
          for (const [row, actor] of [
            [source, scene.actor],
            [target, scene.target],
          ] as const) {
            const now = defenderGroundRead.call(ground, row.handle),
              member = allocationRow.call(o.references, row.handle)
            check(
              row.executable &&
                now.executable &&
                now.key === row.key &&
                now.incarnation === row.incarnation &&
                now.facts === row.facts &&
                now.pose.mapId === scene.mapId &&
                now.pose.location[0] === row.pose.location[0] &&
                now.pose.location[1] === row.pose.location[1] &&
                member?.row.active &&
                member.row.key === row.key &&
                member.actor === actor &&
                actor.map === o.map,
              'consumed defender light allocation or pose changed',
            )
          }
        }
      prefix()
      reads.tail.push(prefix)
      const targetAt = scene.targetLocation
      check(
        target.pose.location[0] === targetAt.high && target.pose.location[1] === targetAt.low,
        'defender light target LOCATION changed',
      )
      let at = targetAt,
        offset = target.facts.screenOffset
      if (portal) {
        const aid = target.facts.currentArtId
        check(target.facts.type === 1 && aid !== null, 'PC item light requires its actual Portal current ART')
        const sample = originalPortalLightSample(targetAt, aid, this.#geometry)
        at = sample.at
        offset = sample.offset
      }
      const query = originalPointLightQuery(at, offset, this.#geometry)
      check(query, 'native defender point query required')
      const firstX = Math.floor(query.firstX / 64),
        lastX = Math.floor(query.lastX / 64),
        firstY = Math.floor(query.firstY / 64),
        lastY = Math.floor(query.lastY / 64)
      check((lastX - firstX + 1) * (lastY - firstY + 1) <= 4096, 'defender point query sector bound exceeded')
      for (let y = firstY; y <= lastY; y++)
        for (let x = firstX; x <= lastX; x++)
          check(
            this.#coverage.has(JSON.stringify([o.map.id, y, x])),
            'defender point rectangle lies outside complete source SEC coverage',
          )
      selected()
      prefix()
      return Object.freeze({
        geometry: this.#geometry,
        at: Object.freeze({ ...at }),
        offset: Object.freeze([...offset]) as readonly [number, number],
      })
    })
  }
  defenderAttackRay(
    world: AuthorityOriginalSpellWorld,
    grant: object,
    draft: ScriptTransactionDraft,
  ): OriginalSpellTraversal<ReturnType<AuthoritySourceGroundOrder['read']>> {
    const scene = defenderRayScene(world, this, grant, draft)
    return this.#operation(draft, (base, reads) => {
      const o = this.#live()
      check(
        scene.references === o.references && scene.mapId === o.map.id,
        'defender ray belongs to another physical world',
      )
      const from = this.#handle(scene.actor),
        to = this.#handle(scene.target)
      check(from && to, 'actual defender ray References required')
      type Row = ReturnType<AuthoritySourceGroundOrder['read']>
      const ground = scene.ground,
        epoch = defenderGroundEpoch.call(ground),
        generation = revision.call(o.references),
        queries = new Map<object, readonly Row[]>(),
        reached = new Set<Row>(),
        prefix = () => {
          check(
            this.#live() === o &&
              defenderGroundEpoch.call(ground) === epoch &&
              revision.call(o.references) === generation,
            'defender ray Ground/Reference generation changed',
          )
        },
        permission = () => {
          check(defenderRayScene(world, this, grant, draft) === scene, 'defender ray claim changed')
          prefix()
        },
        unchanged = (row: Row) => {
          prefix()
          const now = defenderGroundRead.call(ground, row.handle)
          check(
            now.key === row.key &&
              now.incarnation === row.incarnation &&
              now.executable === row.executable &&
              now.facts === row.facts &&
              now.pose.mapId === row.pose.mapId &&
              now.pose.location[0] === row.pose.location[0] &&
              now.pose.location[1] === row.pose.location[1],
            'consumed defender ray row changed',
          )
        },
        retain = (row: Row) => {
          if (!reached.has(row)) {
            reached.add(row)
            reads.tail.push(() => unchanged(row))
          }
          return row
        },
        row = (value: Row) => {
          permission()
          check(reached.has(value), 'defender ray requires a genuinely reached Ground row')
          unchanged(value)
          return value
        },
        actor = (value: Row) => {
          const current = row(value),
            member = allocationRow.call(o.references, current.handle)
          check(
            current.executable &&
              member?.row.active &&
              member.row.key === current.key &&
              member.actor &&
              member.actor.map === o.map,
            'reached defender ray fact requires its actual allocation',
          )
          return member.actor
        },
        close = () => {
          prefix()
          check(queries.size === 0, 'defender ray leaked a loaded query')
        }
      permission()
      reads.checks.push(close)
      const source = retain(defenderGroundRead.call(ground, from)),
        target = retain(defenderGroundRead.call(ground, to)),
        at = scene.targetLocation
      check(
        target.pose.location[0] === at.high && target.pose.location[1] === at.low,
        'defender ray target LOCATION changed',
      )
      const host: OriginalSpellAdmissionHost<Row, object> = {
        ...base,
        sameActor: (a, b) => a.handle.low === b.handle.low && a.handle.high === b.handle.high,
        objectType: value => row(value).facts.type,
        objectFlags: value => row(value).facts.baseFlags,
        objectLocation: value => {
          const p = row(value).pose.location
          return { low: p[1], high: p[0] }
        },
        objectOffsetX: value => row(value).facts.screenOffset[0],
        objectOffsetY: value => row(value).facts.screenOffset[1],
        currentArt: value => {
          const r = row(value),
            aid = r.facts.currentArtId
          check(
            aid !== null && ((r.facts.type === 0 && aid >>> 28 === 1) || (r.facts.type === 1 && aid >>> 28 === 3)),
            'defender ray requires its actual Wall/Portal current ART',
          )
          return aid
        },
        spellFlags: value => {
          const current = actor(value),
            valueNow = this.#spellFlags(value.handle)
          reads.checks.push(() =>
            check(
              this.#spellFlags(value.handle) === valueNow &&
                allocationRow.call(o.references, value.handle)?.actor === current,
              'defender ray Spell fact changed',
            ),
          )
          return valueNow
        },
        portalOpen: value => {
          actor(value)
          const valueNow = this.#portalOpen(value.handle)
          reads.checks.push(() =>
            check(this.#portalOpen(value.handle) === valueNow, 'defender ray Portal state changed'),
          )
          return valueNow
        },
        isDead: value => {
          const current = actor(value),
            dead = readAuthorityResourceActor(o.resources, current, draft).life === 'dead'
          reads.checks.push(() =>
            check(
              (readAuthorityResourceActor(o.resources, current).life === 'dead') === dead,
              'defender ray life fact changed',
            ),
          )
          return dead
        },
        inventoryOwner: () => fail('defender ray held object needs its genuine inventory owner'),
        queryLocation: (tile, mask) => {
          permission()
          check(
            this.#coverage.has(JSON.stringify([o.map.id, Math.floor(tile.high / 64), Math.floor(tile.low / 64)])),
            'defender ray reaches an uncovered Source SEC',
          )
          const rows = defenderGroundQuery.call(
            ground,
            { mapId: scene.mapId, location: [tile.high, tile.low] },
            mask,
            3,
          )
          check(rows.length <= MAX_BUCKET, 'defender ray bucket bound exceeded')
          rows.forEach(retain)
          const token = Object.freeze({})
          queries.set(token, rows)
          return token
        },
        handles: token => {
          permission()
          const rows = queries.get(token)
          check(rows, 'foreign or released defender ray query')
          return rows
        },
        cleanupQuery: token => {
          permission()
          check(queries.delete(token), 'foreign or released defender ray query')
        },
      }
      const result = traceOriginalSpellProjectileRay(source, at, host)
      permission()
      return result
    })
  }
  rayAllows(input: AuthorityOriginalSpellRayInput, draft?: ScriptTransactionDraft): boolean {
    return this.#operation(draft, host => {
      const d = data(input, ['parent', 'target', 'targetLocation'])
      return originalSpellRayAllows(
        { parent: this.#handle(d.parent), target: this.#handle(d.target), targetLocation: handle(d.targetLocation) },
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
  /** Perception uses this same genuine current occupancy/geometry owner.
   * No callback, supplied clear-ray boolean or caller-selected LOCATION. */
  npcAgendaPerception(
    input: Readonly<{
      parent: AuthorityEntity
      target: AuthorityEntity
      kind: 'hearing' | 'sight'
      terrain: OriginalRouteTerrainCatalog
    }>,
    draft: ScriptTransactionDraft,
  ): OriginalSpellTraversal<OriginalObjectHandle> {
    return this.#operation(draft, host => {
      const d = data(input, ['parent', 'target', 'kind', 'terrain']),
        o = this.#live(),
        from = this.#handle(d.parent),
        to = this.#handle(d.target)
      check(from && to && (d.kind === 'hearing' || d.kind === 'sight'), 'actual non-NULL perception pair/kind required')
      const at = host.objectLocation(to)
      if (d.kind === 'sight') return traceOriginalSpellProjectileRay(from, at, host)
      const terrain = d.terrain as OriginalRouteTerrainCatalog
      assertOriginalRouteTerrainCatalog(terrain)
      const source = o.sources.maps.find(row => row.mapId === o.map.id)
      check(source, 'perception map source missing')
      const soundHost = {
        ...host,
        terrainSoundDamping: (tile: OriginalSpellLocation): 0 | 0x20 => {
          check(
            this.#coverage.has(JSON.stringify([o.map.id, Math.floor(tile.high / 64), Math.floor(tile.low / 64)])),
            'sound tile lies outside complete source SEC coverage',
          )
          const row = terrain.sectors.find(
              row =>
                row.mapId === o.map.id &&
                row.sector.x === Math.floor(tile.low / 64) &&
                row.sector.y === Math.floor(tile.high / 64),
            ),
            actual =
              row &&
              source.scriptSectors.find(value => value.sector.x === row.sector.x && value.sector.y === row.sector.y)
          check(
            row && actual && actual.sourceEntry === row.sectorSourceEntry && actual.sourceSha256 === row.sectorSha256,
            'perception terrain belongs to another source SEC',
          )
          return readOriginalRouteTerrainSoundDamping(terrain, o.map.id!, [tile.high, tile.low])
        },
      }
      return Object.freeze({ cost: traceOriginalSpellSoundRay(from, at, soundHost), blocker: null, blockerType: null })
    })
  }
  diagnostics(): Readonly<{
    disposed: boolean
    activeQueries: number
    queriesCreated: number
    queriesCleaned: number
    sectorPins: 0
  }> {
    return Object.freeze({
      disposed: this.#options === null,
      activeQueries: this.#queries.size,
      queriesCreated: this.#created,
      queriesCleaned: this.#cleaned,
      sectorPins: 0,
    })
  }
  dispose(): void {
    this.#queries.clear()
    this.#sources.clear()
    this.#coverage.clear()
    this.#tileEdges.length = 0
    this.#getTile = null
    this.#pcMotion = null
    this.#actorAnimations.clear()
    this.#npcMotions = new EditorMotionMap()
    this.#options = null
  }
}

// Capture after class initialization. Other members of the Motion/Queue/World
// cycle import these declarations without reading this class during evaluation.
const capturedEditor_assertNpcRouteBindings = AuthorityEditorSpellAdmissionWorld.prototype.assertNpcRouteBindings
export function assertAuthorityOriginalNpcRouteEditorBindings(
  owner: AuthorityEditorSpellAdmissionWorld,
  expected: Parameters<AuthorityEditorSpellAdmissionWorld['assertNpcRouteBindings']>[0],
): ReturnType<AuthorityEditorSpellAdmissionWorld['assertNpcRouteBindings']> {
  return capturedEditor_assertNpcRouteBindings.call(owner, expected)
}
const capturedEditor_readNpcRouteSpellFlags = AuthorityEditorSpellAdmissionWorld.prototype.readNpcRouteSpellFlags
export function readAuthorityOriginalNpcRouteEditorSpellFlags(
  owner: AuthorityEditorSpellAdmissionWorld,
  subject: Parameters<AuthorityEditorSpellAdmissionWorld['readNpcRouteSpellFlags']>[0],
): ReturnType<AuthorityEditorSpellAdmissionWorld['readNpcRouteSpellFlags']> {
  return capturedEditor_readNpcRouteSpellFlags.call(owner, subject)
}
const capturedEditor_readNpcRoutePortalState = AuthorityEditorSpellAdmissionWorld.prototype.readNpcRoutePortalState
export function readAuthorityOriginalNpcRouteEditorPortalState(
  owner: AuthorityEditorSpellAdmissionWorld,
  subject: Parameters<AuthorityEditorSpellAdmissionWorld['readNpcRoutePortalState']>[0],
): ReturnType<AuthorityEditorSpellAdmissionWorld['readNpcRoutePortalState']> {
  return capturedEditor_readNpcRoutePortalState.call(owner, subject)
}
const capturedEditor_readNpcRouteScenerySourceFlags =
  AuthorityEditorSpellAdmissionWorld.prototype.readNpcRouteScenerySourceFlags
export function readAuthorityOriginalNpcRouteEditorScenerySourceFlags(
  owner: AuthorityEditorSpellAdmissionWorld,
  subject: Parameters<AuthorityEditorSpellAdmissionWorld['readNpcRouteScenerySourceFlags']>[0],
): ReturnType<AuthorityEditorSpellAdmissionWorld['readNpcRouteScenerySourceFlags']> {
  return capturedEditor_readNpcRouteScenerySourceFlags.call(owner, subject)
}
const capturedEditor_readNpcRouteSceneryBootstrapFacts =
  AuthorityEditorSpellAdmissionWorld.prototype.readNpcRouteSceneryBootstrapFacts
export function readAuthorityOriginalNpcRouteEditorSceneryBootstrapFacts(
  owner: AuthorityEditorSpellAdmissionWorld,
  subject: Parameters<AuthorityEditorSpellAdmissionWorld['readNpcRouteSceneryBootstrapFacts']>[0],
): ReturnType<AuthorityEditorSpellAdmissionWorld['readNpcRouteSceneryBootstrapFacts']> {
  return capturedEditor_readNpcRouteSceneryBootstrapFacts.call(owner, subject)
}
const capturedEditor_assertBindings = AuthorityEditorSpellAdmissionWorld.prototype.assertBindings
export function assertAuthorityOriginalEditorBindings(
  owner: AuthorityEditorSpellAdmissionWorld,
  manager: Parameters<AuthorityEditorSpellAdmissionWorld['assertBindings']>[0],
  map: Parameters<AuthorityEditorSpellAdmissionWorld['assertBindings']>[1],
  player: Parameters<AuthorityEditorSpellAdmissionWorld['assertBindings']>[2],
  scripts: Parameters<AuthorityEditorSpellAdmissionWorld['assertBindings']>[3],
  resources: Parameters<AuthorityEditorSpellAdmissionWorld['assertBindings']>[4],
): ReturnType<AuthorityEditorSpellAdmissionWorld['assertBindings']> {
  return capturedEditor_assertBindings.call(owner, manager, map, player, scripts, resources)
}
const capturedEditor_bindNpcMotion = AuthorityEditorSpellAdmissionWorld.prototype.bindNpcMotion
export function bindAuthorityOriginalEditorNpcMotion(
  owner: AuthorityEditorSpellAdmissionWorld,
  motion: Parameters<AuthorityEditorSpellAdmissionWorld['bindNpcMotion']>[0],
  actor: Parameters<AuthorityEditorSpellAdmissionWorld['bindNpcMotion']>[1],
): ReturnType<AuthorityEditorSpellAdmissionWorld['bindNpcMotion']> {
  return capturedEditor_bindNpcMotion.call(owner, motion, actor)
}
const capturedEditor_bindPcMotion = AuthorityEditorSpellAdmissionWorld.prototype.bindPcMotion
export function bindAuthorityOriginalEditorPcMotion(
  owner: AuthorityEditorSpellAdmissionWorld,
  motion: Parameters<AuthorityEditorSpellAdmissionWorld['bindPcMotion']>[0],
): ReturnType<AuthorityEditorSpellAdmissionWorld['bindPcMotion']> {
  return capturedEditor_bindPcMotion.call(owner, motion)
}

const capturedEditor_assertNpcRouteTrapUseAbsent =
  AuthorityEditorSpellAdmissionWorld.prototype.assertNpcRouteTrapUseAbsent
export function assertAuthorityOriginalNpcRouteEditorTrapUseAbsent(
  owner: AuthorityEditorSpellAdmissionWorld,
  subject: OriginalObjectHandle,
): void {
  capturedEditor_assertNpcRouteTrapUseAbsent.call(owner, subject)
}

const capturedEditor_captureNpcPlanningSupplement =
    AuthorityEditorSpellAdmissionWorld.prototype.captureNpcPlanningSupplement,
  capturedEditor_assertNpcPlanningSupplement = AuthorityEditorSpellAdmissionWorld.prototype.assertNpcPlanningSupplement,
  capturedEditor_reviewNpcPlanningSupplement = AuthorityEditorSpellAdmissionWorld.prototype.reviewNpcPlanningSupplement
export function captureAuthorityEditorNpcPlanningSupplement(
  owner: AuthorityEditorSpellAdmissionWorld,
  expected: AuthorityEditorNpcPlanningBindings,
): AuthorityEditorNpcPlanningSupplement {
  return capturedEditor_captureNpcPlanningSupplement.call(owner, expected)
}
export function assertAuthorityEditorNpcPlanningSupplement(image: AuthorityEditorNpcPlanningSupplement): void {
  const state = planningWeakGet.call(editorPlanningImages, image) as EditorPlanningImageState | undefined,
    owner = state && (planningDeref.call(state.owner) as AuthorityEditorSpellAdmissionWorld | undefined)
  check(owner, 'foreign disposed or retired editor planning image')
  capturedEditor_assertNpcPlanningSupplement.call(owner, image)
}
export function reviewAuthorityEditorNpcPlanningSupplement(
  image: AuthorityEditorNpcPlanningSupplement,
  selected: readonly number[],
): void {
  const state = planningWeakGet.call(editorPlanningImages, image) as EditorPlanningImageState | undefined,
    owner = state && (planningDeref.call(state.owner) as AuthorityEditorSpellAdmissionWorld | undefined)
  check(owner, 'foreign disposed or retired editor planning image')
  capturedEditor_reviewNpcPlanningSupplement.call(owner, image, selected)
}

const capturedEditor_readSpeechFacing = AuthorityEditorSpellAdmissionWorld.prototype.readSpeechFacing
export function readAuthorityOriginalEditorSpeechFacing(
  owner: AuthorityEditorSpellAdmissionWorld,
  speaker: AuthorityEntity,
  listener: AuthorityEntity,
): ReturnType<AuthorityEditorSpellAdmissionWorld['readSpeechFacing']> {
  return capturedEditor_readSpeechFacing.call(owner, speaker, listener)
}

const editorActorAnimationBind = AuthorityEditorSpellAdmissionWorld.prototype.bindActorAnimation
export function bindAuthorityOriginalEditorActorAnimation(
  owner: AuthorityEditorSpellAdmissionWorld,
  registry: AuthorityOriginalActorAnimation,
  actor: AuthorityEntity,
): void {
  Reflect.apply(editorActorAnimationBind, owner, [registry, actor])
}

const capturedEditor_npcAgendaPerception = AuthorityEditorSpellAdmissionWorld.prototype.npcAgendaPerception
export function readAuthorityOriginalNpcAgendaPerception(
  owner: AuthorityEditorSpellAdmissionWorld,
  input: Parameters<AuthorityEditorSpellAdmissionWorld['npcAgendaPerception']>[0],
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityEditorSpellAdmissionWorld['npcAgendaPerception']> {
  return capturedEditor_npcAgendaPerception.call(owner, input, draft)
}

const attackRayApply = Reflect.apply,
  attackRayPush = Array.prototype.push,
  AttackRayMap = Map,
  attackRaySet = Map.prototype.set,
  attackRayGet = Map.prototype.get,
  attackRayDelete = Map.prototype.delete,
  attackRaySize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  attackRayFreeze = Object.freeze,
  editorAttackRay = AuthorityEditorSpellAdmissionWorld.prototype.sourceAttackRay
export function traceAuthorityOriginalSourceAttackRay(
  owner: AuthorityEditorSpellAdmissionWorld,
  input: Parameters<AuthorityEditorSpellAdmissionWorld['sourceAttackRay']>[0],
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityEditorSpellAdmissionWorld['sourceAttackRay']> {
  return attackRayApply(editorAttackRay, owner, [input, draft])
}

type AttackRayImageFunctions = Pick<
  typeof import('./AuthorityOriginalNpcPlanningImage'),
  | 'queryAuthorityOriginalAttackRayGround'
  | 'readAuthorityOriginalAttackRayFact'
  | 'assertAuthorityOriginalAttackRayImage'
>
let attackRayImageFunctions: Readonly<AttackRayImageFunctions> | undefined
function sourceAttackRayImageFunctions(): Readonly<AttackRayImageFunctions> {
  if (!attackRayImageFunctions) {
    const m = require('./AuthorityOriginalNpcPlanningImage') as typeof import('./AuthorityOriginalNpcPlanningImage')
    attackRayImageFunctions = Object.freeze({
      queryAuthorityOriginalAttackRayGround: m.queryAuthorityOriginalAttackRayGround,
      readAuthorityOriginalAttackRayFact: m.readAuthorityOriginalAttackRayFact,
      assertAuthorityOriginalAttackRayImage: m.assertAuthorityOriginalAttackRayImage,
    })
  }
  return attackRayImageFunctions
}

const sourcePointLightInputs = AuthorityEditorSpellAdmissionWorld.prototype.sourceAttackPointLightInputs
export function readAuthorityEditorSourcePointLightInputs(
  owner: AuthorityEditorSpellAdmissionWorld,
  input: Parameters<AuthorityEditorSpellAdmissionWorld['sourceAttackPointLightInputs']>[0],
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityEditorSpellAdmissionWorld['sourceAttackPointLightInputs']> {
  return Reflect.apply(sourcePointLightInputs, owner, [input, draft])
}
const defenderPointLightInputs = AuthorityEditorSpellAdmissionWorld.prototype.defenderAttackPointLightInputs
export function readAuthorityEditorDefenderPointLightInputs(
  owner: AuthorityEditorSpellAdmissionWorld,
  world: AuthorityOriginalSpellWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityEditorSpellAdmissionWorld['defenderAttackPointLightInputs']> {
  return Reflect.apply(defenderPointLightInputs, owner, [world, grant, draft])
}
let pcItemLightSceneReader:
  | typeof import('./AuthorityOriginalSpellWorld').readAuthorityOriginalPcItemLightScene
  | undefined
const pcItemPointLightInputs = AuthorityEditorSpellAdmissionWorld.prototype.pcItemUsePointLightInputs
export function readAuthorityEditorPcItemPointLightInputs(
  owner: AuthorityEditorSpellAdmissionWorld,
  world: AuthorityOriginalSpellWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityEditorSpellAdmissionWorld['pcItemUsePointLightInputs']> {
  return Reflect.apply(pcItemPointLightInputs, owner, [world, grant, draft])
}

const defenderGroundRead = AuthoritySourceGroundOrder.prototype.read,
  defenderGroundQuery = AuthoritySourceGroundOrder.prototype.queryLoadedRows,
  defenderGroundEpoch = AuthoritySourceGroundOrder.prototype.queryRevision
let defenderSceneReader:
  | typeof import('./AuthorityOriginalSpellWorld').readAuthorityOriginalDefenderRayScene
  | undefined
function defenderRayScene(
  world: AuthorityOriginalSpellWorld,
  editor: AuthorityEditorSpellAdmissionWorld,
  grant: object,
  draft: ScriptTransactionDraft,
) {
  const read = (defenderSceneReader ??= (
    require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
  ).readAuthorityOriginalDefenderRayScene)
  return read(world, editor, grant, draft)
}
const defenderRay = AuthorityEditorSpellAdmissionWorld.prototype.defenderAttackRay
export function traceAuthorityOriginalDefenderAttackRay(
  editor: AuthorityEditorSpellAdmissionWorld,
  world: AuthorityOriginalSpellWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityEditorSpellAdmissionWorld['defenderAttackRay']> {
  return Reflect.apply(defenderRay, editor, [world, grant, draft])
}
