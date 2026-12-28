import { types } from 'node:util'
import {
  failure as error,
  position,
  samePosition as same,
  near,
  type AuthorityEntity,
  type AuthorityMap,
  type DoorEntity,
  type ContainerEntity,
  type Position,
  type PendingUse,
  type PreparedUse,
  type UseResult,
  type Outcome,
  type Failure,
  type Transaction,
  type VisualFrame,
} from './AuthorityTypes'
import Location from '../../shared/Location'
import { authorityEntities, activeAuthorityMap, sameAuthorityWorld } from './AuthorityWorldScope'
import { prepareOwnWrites, prepareExactWrites } from './InventoryOwnership'
import { ScriptError, type ScriptTransactionDraft } from '../../shared/scripting/ScriptEngine'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Visual from '../../shared/entity/components/Visual'
import GameMap from '../../shared/map/GameMap'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { PreparedAuthoritySpatialMoves } from './AuthoritySpatialOperations'
import type AuthoritySourceObjectLocks from './AuthoritySourceObjectLocks'
import {
  readCommittedSourceObjectLockFlags,
  readCommittedSourceObjectLocked,
  assertSourceObjectLockBindings,
  captureSourceObjectLockPlanning,
  assertSourceObjectLockPlanning,
  type SourceObjectLockPlanning,
  type SourceObjectLockPlanningRow,
} from './AuthoritySourceObjectLocks'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningPoint,
  readAuthorityRawPlanningMap,
  pinAuthorityRawPlanningAccessor,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

const HIDDEN_FLAGS = ['DontDraw', 'Off', 'Destroyed', 'Inventory']
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const SUPPORTED_FLAGS = new Set([
  'Locked',
  'NeverLocked',
  'AlwaysLocked',
  'LockedDay',
  'LockedNight',
  'Jammed',
  'MagicallyHeld',
  'Busted',
  'Sticky',
])
const flagsOf = (component: { flags?: Iterable<string> } | undefined) => [...(component?.flags || [])]
/** Original Portal AID: family3, Window0/Door1 at bit10, requested rotation
 * bits11..13 and logical frame14..18. Physical atlas direction may alias to
 * North for single-rotation ART; it must not change door orientation/state.
 * Source layout: supplied Art.h and original EXE0x504260 /0x4F08C0/0x4F0950. */
function originalPortal(visual: VisualFrame): { door: boolean; rotation: number; frame: number } | null {
  const raw = visual.rawId
  if (
    visual.artIdentityVersion !== 1 ||
    visual.type !== 'Portal' ||
    typeof raw !== 'number' ||
    !Number.isSafeInteger(raw) ||
    raw < 0 ||
    raw > 0xffffffff ||
    raw >>> 28 !== 3
  )
    return null
  const requestedRotation = (raw >>> 11) & 7
  return {
    door: ((raw >>> 10) & 1) === 1,
    rotation: requestedRotation - (requestedRotation % 2),
    frame: (raw >>> 14) & 31,
  }
}

/**
 * A deliberately narrow, instance-owned door state. Converted Flags can be
 * inherited by reference from a prototype; opening never edits those objects.
 *
 * Original lock precedence and frame semantics were checked against:
 * https://github.com/alexbatalov/arcanum-ce/blob/a7ff41b300ef712f0e7d088183a3d08957110cdd/src/game/object.c
 * object_locked_get (0x441D40): NeverLocked overrides Locked.
 * https://github.com/alexbatalov/arcanum-ce/blob/a7ff41b300ef712f0e7d088183a3d08957110cdd/src/game/portal.c
 * portal_is_open / portal_open (0x4F08C0 / 0x4F0950): frame 0 is closed;
 * rotations 0/6 terminate at frame 6, rotations 2/4 at frame 3. The converter
 * records rotation as Visual.current.side and frame as current.stage (omits 0).
 * Key authorization follows arcanum-ce ai_attempt_open_portal: a matching key
 * permits opening without clearing Locked or consuming the key. Imported
 * script attachments were discarded by the historical converter; key opening
 * therefore requires an explicit authored keyUseSupported marker. Scripts,
 * timed locks, magic, jams and damage remain outside this slice.
 */
interface DoorState {
  map: AuthorityMap
  id: string
  entity: DoorEntity
  open: boolean
  openFrame: number
  closedFrame: number
  artSupported: boolean
  originalFlags: string[]
  keyId: number
  keyUseMarker?: boolean
  initialOpen: boolean
}
interface DoorPolicy {
  locked: boolean
  code?: string
  message?: string
}
export interface OriginalPortalSourceMetadata {
  readonly id: string
  readonly entity: DoorEntity
  readonly map: AuthorityMap
  readonly location: readonly [number, number]
  readonly rawId: number
  readonly rotation: number
  readonly importedFrame: number
  readonly initialOpen: boolean
  readonly closedFrame: number
  readonly openFrame: number
  /** Busted can reach native permission, but its damaged ART final frame is not admitted. */
  readonly finalFrameSupported: boolean
}
interface PortalSourceToken {
  read(): OriginalPortalSourceMetadata | null
}
export interface OriginalPortalAdmissionState {
  readonly rawId: number
  readonly open: boolean
}
/** Internal Route image supplement. Unavailable rows remain lazy: no
 * permission, hook, current-ART callback or source-token read is run here. */
export interface OriginalPortalPlanningSupplementRow {
  readonly actor: WeakRef<Entity>
  readonly available: boolean
  readonly rawId: number | null
  readonly open: boolean | null
  readonly currentAid?: number | null
  readonly setFlags?: number
  readonly clearFlags?: number
  readonly nativeRevision?: number
}
export interface OriginalPortalPlanningSupplement {
  readonly profile: 'original-portal-planning-supplement-v1'
  readonly rows: readonly OriginalPortalPlanningSupplementRow[]
  readonly lockRows: readonly SourceObjectLockPlanningRow[]
  dispose(): void
}
interface PortalPlanningEnrollment {
  readonly state: DoorState
  readonly visual: WeakRef<object>
  readonly entityId: string
  readonly token: PortalSourceToken
  readonly read: PortalSourceToken['read']
  readonly source: OriginalPortalSourceMetadata
}
interface PortalPlanningJoin {
  readonly id: string
  readonly state: DoorState
  readonly actor: WeakRef<Entity>
  readonly enrollment: PortalPlanningEnrollment | null
}
interface PortalPlanningImageState {
  readonly locks?: Readonly<{ owner: WeakRef<AuthoritySourceObjectLocks>; image: SourceObjectLockPlanning }>
  readonly owner: WeakRef<DoorInteractions>
  readonly generation: number
  readonly map: WeakRef<AuthorityMap>
  readonly states: WeakRef<Map<string, DoorState>>
  readonly tokens: WeakRef<Map<DoorState, PortalSourceToken>>
  readonly joins: readonly Readonly<{
    join: WeakRef<PortalPlanningJoin>
    base: OriginalPortalPlanningSupplementRow
    raw: AuthorityRawPlanningData | null
  }>[]
}
const portalPlanningImages = new WeakMap<object, PortalPlanningImageState>(),
  portalWeakGet = WeakMap.prototype.get,
  portalWeakSet = WeakMap.prototype.set,
  portalWeakDelete = WeakMap.prototype.delete,
  portalMapGet = Map.prototype.get,
  portalMapEntries = Map.prototype.entries,
  portalMapNext = Object.getPrototypeOf(new Map().entries()).next as (this: object) => IteratorResult<unknown>,
  portalMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  portalDeref = WeakRef.prototype.deref,
  portalNativeCurrent = Visual.prototype.getCurrent,
  portalMapManagerGet = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!,
  portalPlanningFlagNames = Object.freeze([
    'Locked',
    'NeverLocked',
    'AlwaysLocked',
    'LockedDay',
    'LockedNight',
    'Jammed',
    'MagicallyHeld',
    'Busted',
    'Sticky',
  ])
function portalData(value: unknown, key: PropertyKey): unknown {
  if (!value || typeof value !== 'object' || types.isProxy(value)) return undefined
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined
}
function portalPlanningImage(
  rows: readonly OriginalPortalPlanningSupplementRow[],
  lockRows: readonly SourceObjectLockPlanningRow[],
): OriginalPortalPlanningSupplement {
  // No closure created in an owner/enrollment scope escapes through disposal.
  const value: OriginalPortalPlanningSupplement = Object.freeze({
    profile: 'original-portal-planning-supplement-v1',
    rows,
    lockRows,
    dispose() {
      discardPortalPlanningImage(value)
    },
  })
  return value
}
function discardPortalPlanningImage(image: OriginalPortalPlanningSupplement): void {
  const state = portalWeakGet.call(portalPlanningImages, image) as PortalPlanningImageState | undefined
  if (!state) return
  for (const row of state.joins) if (row.raw) disposeAuthorityRawPlanningData(row.raw)
  portalWeakDelete.call(portalPlanningImages, image)
}
/** Full finite source-token dependency recipe. Every access is own/branded
 * loader DATA or a captured intrinsic; no getCurrent/token.read is invoked.
 * Unknown/custom selector implementations yield a lazy unavailable row. */
function portalPlanningSourceRecipe(join: PortalPlanningJoin): AuthorityRawPlanningData | null {
  const enrollment = join.enrollment,
    actor = portalDeref.call(join.actor) as Entity | undefined,
    visual = enrollment && portalDeref.call(enrollment.visual)
  if (!enrollment || !actor || !visual) return null
  const recipe = createAuthorityRawPlanningData(),
    own = (input: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(recipe, input, key),
    field = (input: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, input, key),
    record = (input: unknown) => readAuthorityRawPlanningRecord(recipe, input)
  try {
    const source = enrollment.source,
      manager = own(actor, 'manager'),
      map = own(actor, 'map'),
      base = own(actor, 'base'),
      portal = own(actor, 'portal'),
      component = own(actor, 'visual'),
      prototypeId = field(base, 'prototype'),
      prototypes = own(manager, 'prototypes')
    if (
      typeof prototypeId !== 'number' ||
      !Number.isInteger(prototypeId) ||
      prototypeId < 0 ||
      prototypeId > 0x7fffffff
    )
      throw new ScriptError('TARGET_CHANGED', 'Unsupported raw Portal prototype ID')
    const prototypeRows = readAuthorityRawPlanningMap(recipe, prototypes),
      prototype = prototypeRows.find(([key]) => key === String(prototypeId))?.[1],
      ownManager = own(map, 'entityManager')
    if (ownManager === undefined) {
      if (!map || typeof map !== 'object' || types.isProxy(map) || Object.getPrototypeOf(map) !== GameMap.prototype)
        throw new ScriptError('TARGET_CHANGED', 'Raw Portal map getter must resolve directly through genuine GameMap')
      pinAuthorityRawPlanningAccessor(recipe, GameMap.prototype, 'entityManager', portalMapManagerGet)
      if (own(own(map, 'world'), 'entityManager') !== manager)
        throw new ScriptError('TARGET_CHANGED', 'Raw Portal GameMap world differs')
    } else if (ownManager !== manager) throw new ScriptError('TARGET_CHANGED', 'Raw Portal map Manager differs')
    if (
      own(actor, 'id') !== enrollment.entityId ||
      own(actor, 'sourcePath') !== join.id ||
      map !== source.map ||
      field(base, 'type') !== 'Portal' ||
      !prototype ||
      field(component, 'getCurrent') !== portalNativeCurrent
    )
      throw new ScriptError('TARGET_CHANGED', 'Unsupported raw Portal source selector')
    // These seeds are part of source admission even when unled NPC permission
    // returns before key/geometry/time ports. Capture them as consistency facts.
    field(map, 'id')
    field(base, 'flags')
    readAuthorityRawPlanningPoint(recipe, field(base, 'location'))
    field(portal, 'keyID')
    field(portal, 'keyUseSupported')
    record(join.state)
    const flags = field(portal, 'flags'),
      backing = field(flags, '_set')
    record(flags)
    record(backing)
    for (const key of [Symbol.iterator, 'has', 'hasAny']) field(flags, key)
    for (const key of [Symbol.iterator, 'has']) field(backing, key)
    readAuthorityRawPlanningFlags(recipe, flags, portalPlanningFlagNames)
    const classes = field(component, 'classes'),
      inherited = own(visual, '_prototype'),
      parent = own(visual, '_parent'),
      prototypeComponent = field(component, '_prototype'),
      prototypeClasses = prototypeComponent && field(prototypeComponent, 'classes'),
      componentParent = field(classes, '_parent')
    if (
      field(classes, 'current') !== visual ||
      field(visual, 'rawId') !== source.rawId ||
      field(component, 'entity') !== actor ||
      field(prototype, 'visual') !== prototypeComponent
    )
      throw new ScriptError('TARGET_CHANGED', 'Raw Portal source aliases differ')
    // Finite selector/overlay records: values are weakly captured, not traversed
    // as a world graph. The raw helper also records complete own-key shape.
    record(component)
    record(classes)
    record(visual)
    if (inherited || parent) {
      if (
        !inherited ||
        !parent ||
        !prototypeComponent ||
        !prototypeClasses ||
        !componentParent ||
        field(parent, 'current') !== visual ||
        field(classes, '_prototype') !== prototypeClasses ||
        field(parent, '_prototype') !== prototypeClasses ||
        field(prototypeClasses, 'current') !== inherited ||
        field(componentParent, 'classes') !== classes ||
        field(componentParent, 'entity') !== actor ||
        field(parent, '_parent') !== componentParent ||
        field(prototypeComponent, 'entity') !== prototype
      )
        throw new ScriptError('TARGET_CHANGED', 'Raw wrapped Portal source lineage differs')
      for (const object of [inherited, parent, prototypeComponent, prototypeClasses, componentParent]) record(object)
      const raw = own(inherited, '_originalData')
      record(raw)
      // Mirror effective current fields as well as the structural raw records.
      for (const [key] of readAuthorityRawPlanningRecord(recipe, raw)) field(visual, key)
    }
    assertAuthorityRawPlanningData(recipe)
    return recipe
  } catch (error) {
    disposeAuthorityRawPlanningData(recipe)
    if (
      error &&
      typeof error === 'object' &&
      ['UNSUPPORTED_RAW_PLANNING_DATA', 'TARGET_CHANGED'].includes((error as { code?: string }).code ?? '')
    )
      return null
    throw error
  }
}
function portalPlanningIndices(value: readonly number[], length: number): readonly number[] {
  if (!Array.isArray(value) || types.isProxy(value)) changed('Own bounded Portal planning indices required')
  const size = portalData(value, 'length')
  if (typeof size !== 'number' || !Number.isInteger(size) || size < 0 || size > length)
    changed('Bounded Portal planning row count required')
  const result: number[] = [],
    seen = new Set<number>()
  for (let i = 0; i < size; i++) {
    const index = portalData(value, String(i))
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= length || seen.has(index))
      changed('Unique Portal planning row index required')
    seen.add(index)
    result.push(index)
  }
  return result
}
const portalAdmissionReaders = new WeakMap<object, (entity: AuthorityEntity) => OriginalPortalAdmissionState | null>()
/** Constructor-minted source/state join. A prototype-shaped Door service or
 * caller-supplied open boolean cannot grant projectile traversal. */
export function readOriginalPortalAdmissionState(
  service: unknown,
  entity: AuthorityEntity,
): OriginalPortalAdmissionState | null {
  const reader = service && typeof service === 'object' ? portalAdmissionReaders.get(service) : undefined
  if (!reader) throw new ScriptError('TARGET_CHANGED', 'Genuine original door owner required')
  return reader(entity)
}
function changed(message = 'Original door source or approach changed'): never {
  throw new ScriptError('TARGET_CHANGED', message)
}
const sameOwnDescriptor = (
  actual: PropertyDescriptor | undefined,
  expected: PropertyDescriptor | undefined,
): boolean =>
  actual === undefined || expected === undefined
    ? actual === expected
    : Object.hasOwn(actual, 'value') === Object.hasOwn(expected, 'value') &&
      Object.is(actual.value, expected.value) &&
      actual.get === expected.get &&
      actual.set === expected.set &&
      actual.writable === expected.writable &&
      actual.enumerable === expected.enumerable &&
      actual.configurable === expected.configurable
/** Portal flag mutation has no admitted SDK writer yet. Capture the original
 * values and storage, rather than treating any recognized later bit as source. */
function capturePortalFlags(flags: DoorEntity['portal']['flags']): (() => boolean) | null {
  const backing = flags instanceof Set ? flags : Reflect.get(flags, '_set')
  if (!(backing instanceof Set)) return null
  const prototype = Object.getPrototypeOf(flags),
    backingPrototype = Object.getPrototypeOf(backing)
  const iterator = flags[Symbol.iterator],
    has = flags.has,
    hasAny = flags.hasAny
  const backingIterator = backing[Symbol.iterator],
    backingHas = backing.has
  const values = [...flags]
  if (values.length > SUPPORTED_FLAGS.size || values.some(value => !SUPPORTED_FLAGS.has(value))) return null
  const capture = (object: object) => {
    const keys = Reflect.ownKeys(object)
    if (keys.length > 32) return null
    const descriptors = keys.map(key => [key, Object.getOwnPropertyDescriptor(object, key)!] as const)
    if (descriptors.some(([, descriptor]) => !Object.hasOwn(descriptor, 'value'))) return null
    return () => {
      const current = Reflect.ownKeys(object)
      return (
        current.length === keys.length &&
        descriptors.every(([key, expected], index) => {
          const actual = Object.getOwnPropertyDescriptor(object, key)
          return (
            current[index] === key &&
            !!actual &&
            Object.hasOwn(actual, 'value') &&
            Object.is(actual.value, expected.value) &&
            actual.writable === expected.writable &&
            actual.enumerable === expected.enumerable &&
            actual.configurable === expected.configurable
          )
        })
      )
    }
  }
  const flagDescriptors = capture(flags),
    backingDescriptors = capture(backing)
  if (!flagDescriptors || !backingDescriptors) return null
  return () => {
    const storage = () =>
      Object.getPrototypeOf(flags) === prototype &&
      Object.getPrototypeOf(backing) === backingPrototype &&
      (flags instanceof Set ? flags : Reflect.get(flags, '_set')) === backing &&
      flagDescriptors() &&
      backingDescriptors() &&
      flags[Symbol.iterator] === iterator &&
      flags.has === has &&
      flags.hasAny === hasAny &&
      backing[Symbol.iterator] === backingIterator &&
      backing.has === backingHas
    if (!storage()) return false
    const current = [...flags]
    return storage() && current.length === values.length && current.every((value, index) => value === values[index])
  }
}
function currentVisual(entity: AuthorityEntity): VisualFrame | null {
  const value = entity.visual?.getCurrent()
  if (value && typeof (value as unknown as { then?: unknown }).then === 'function') {
    void Promise.resolve(value).catch(() => {})
    return null
  }
  return value ?? null
}
const scalar = (value: unknown): boolean =>
  value === null || ['undefined', 'string', 'number', 'boolean'].includes(typeof value)
/** Prototype.wrapComponentToProxy adds exactly these two own links to current
 * ART. Validate their finite Visual/classes/current lineage; never walk the
 * cyclic parent graph or discard arbitrary underscore/object fields. */
function capturePortalVisual(entity: DoorEntity, visual: VisualFrame): (() => boolean) | null {
  const keysOf = (object: object) => Reflect.ownKeys(object).filter(key => key !== 'sprite' && key !== 'iso')
  const keys = keysOf(visual),
    descriptors = keys.map(key => [key, Object.getOwnPropertyDescriptor(visual, key)!] as const)
  const wrappers = ['_prototype', '_parent'] as const
  if (
    keys.length > 64 ||
    descriptors.some(
      ([key, descriptor]) =>
        !Object.hasOwn(descriptor, 'value') ||
        (!scalar(descriptor.value) && !wrappers.some(wrapper => wrapper === key)),
    )
  )
    return null
  const ownPrototype = Object.getPrototypeOf(visual),
    checks: (() => boolean)[] = []
  const fields = new Set(keys.filter(key => !wrappers.some(wrapper => wrapper === key)))
  const link = (object: object, key: PropertyKey) => {
    const descriptor = Object.getOwnPropertyDescriptor(object, key),
      value = Reflect.get(object, key),
      prototype = Object.getPrototypeOf(object)
    if (descriptor && !Object.hasOwn(descriptor, 'value')) return false
    checks.push(
      () =>
        Object.getPrototypeOf(object) === prototype &&
        sameOwnDescriptor(Object.getOwnPropertyDescriptor(object, key), descriptor) &&
        Reflect.get(object, key) === value,
    )
    return true
  }
  const record = (object: object, allowRawData: boolean) => {
    const recordKeys = Reflect.ownKeys(object),
      prototype = Object.getPrototypeOf(object)
    if (recordKeys.length > 64) return false
    const rows = recordKeys.map(key => [key, Object.getOwnPropertyDescriptor(object, key)!] as const)
    if (
      rows.some(
        ([key, descriptor]) =>
          !Object.hasOwn(descriptor, 'value') ||
          (!scalar(descriptor.value) && !(allowRawData && key === '_originalData')),
      )
    )
      return false
    checks.push(() => {
      const current = Reflect.ownKeys(object)
      return (
        Object.getPrototypeOf(object) === prototype &&
        current.length === recordKeys.length &&
        rows.every(
          ([key, descriptor], index) =>
            current[index] === key && sameOwnDescriptor(Object.getOwnPropertyDescriptor(object, key), descriptor),
        )
      )
    })
    return true
  }
  if (wrappers.some(key => Object.hasOwn(visual, key))) {
    const parent = Object.getOwnPropertyDescriptor(visual, '_parent')?.value
    const inherited = Object.getOwnPropertyDescriptor(visual, '_prototype')?.value
    const component = entity.visual,
      classes = Reflect.get(component, 'classes'),
      prototypeComponent = Reflect.get(component, '_prototype')
    const prototypes = Reflect.get(entity.map.entityManager, 'prototypes'),
      prototypeEntity = prototypes instanceof Map ? prototypes.get(String(entity.base.prototype)) : undefined
    if (
      !parent ||
      typeof parent !== 'object' ||
      !inherited ||
      typeof inherited !== 'object' ||
      !classes ||
      typeof classes !== 'object' ||
      !prototypeComponent ||
      typeof prototypeComponent !== 'object' ||
      !prototypeEntity ||
      Reflect.get(prototypeEntity, 'visual') !== prototypeComponent ||
      Reflect.get(prototypeComponent, 'entity') !== prototypeEntity ||
      Reflect.get(component, 'entity') !== entity ||
      Reflect.get(component, 'classes') !== classes ||
      Reflect.get(classes, 'current') !== visual ||
      Reflect.get(parent, 'current') !== visual
    )
      return null
    const prototypeClasses = Reflect.get(prototypeComponent, 'classes'),
      componentParent = Reflect.get(classes, '_parent')
    if (
      !prototypeClasses ||
      typeof prototypeClasses !== 'object' ||
      Reflect.get(prototypeClasses, 'current') !== inherited ||
      Reflect.get(classes, '_prototype') !== prototypeClasses ||
      Reflect.get(parent, '_prototype') !== prototypeClasses ||
      !componentParent ||
      typeof componentParent !== 'object' ||
      Reflect.get(componentParent, 'classes') !== classes ||
      Reflect.get(componentParent, 'entity') !== entity ||
      Reflect.get(parent, '_parent') !== componentParent
    )
      return null
    const raw = Object.getOwnPropertyDescriptor(inherited, '_originalData')?.value
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !record(raw, false) || !record(inherited, true))
      return null
    for (const key of Reflect.ownKeys(raw)) fields.add(key)
    for (const [object, names] of [
      [component, ['classes', '_prototype', 'entity']],
      [classes, ['current', '_prototype', '_parent']],
      [parent, ['current', '_prototype', '_parent']],
      [componentParent, ['classes', 'entity']],
      [prototypeComponent, ['classes', 'entity', '_originalData', '_propName']],
      [prototypeClasses, ['current', '_originalData', '_propName']],
    ] as const) {
      for (const key of names) if (!link(object, key)) return null
    }
    checks.push(() => {
      const current = Reflect.get(entity.map.entityManager, 'prototypes')
      return (
        current instanceof Map &&
        current.get(String(entity.base.prototype)) === prototypeEntity &&
        Reflect.get(prototypeEntity, 'visual') === prototypeComponent
      )
    })
  }
  const projection = [...fields].map(key => [key, Reflect.get(visual, key)] as const)
  if (projection.some(([, value]) => !scalar(value))) return null
  return () => {
    const current = keysOf(visual)
    if (
      Object.getPrototypeOf(visual) !== ownPrototype ||
      current.length !== keys.length ||
      descriptors.some(
        ([key, descriptor], index) =>
          current[index] !== key || !sameOwnDescriptor(Object.getOwnPropertyDescriptor(visual, key), descriptor),
      ) ||
      checks.some(check => !check()) ||
      projection.some(([key, value]) => !Object.is(Reflect.get(visual, key), value))
    )
      return false
    return checks.every(check => check())
  }
}
export default class DoorInteractions {
  #sourceLocks: WeakRef<AuthoritySourceObjectLocks> | null = null
  bindSourceLocks(owner: AuthoritySourceObjectLocks): void {
    if (this.#sourceLocks) changed('Source locks already bound')
    assertSourceObjectLockBindings(owner, this.bindingMap)
    this.#sourceLocks = new WeakRef(owner)
  }
  #nativePortalWorld: WeakRef<AuthorityOriginalSpellWorld> | null = null
  #planningGeneration = 0
  readonly #planningBindings: {
    readonly map: AuthorityMap
    readonly states: Map<string, DoorState>
    readonly tokens: Map<DoorState, PortalSourceToken>
  }
  readonly #planningSources = new Map<string, PortalPlanningEnrollment>()
  readonly #planningStates = new Map<string, PortalPlanningJoin>()
  private originalActions = false
  private readonly sourceTokens = new Map<DoorState, PortalSourceToken>()
  private readonly sourceIds = new Set<string>()
  private readonly capturedSourceIds = new Set<string>()
  readonly bindingMap: AuthorityMap
  get map(): AuthorityMap {
    return activeAuthorityMap(this.bindingMap)
  }
  declare canUseKey: (actor: AuthorityEntity, keyId: number) => boolean
  declare canEverUseKey: (keyId: number) => boolean
  declare states: Map<string, DoorState>
  constructor(
    map: AuthorityMap,
    {
      canUseKey = () => false,
      canEverUseKey = () => false,
      sourceWindows,
    }: {
      canUseKey?: (actor: AuthorityEntity, keyId: number) => boolean
      canEverUseKey?: (keyId: number) => boolean
      sourceWindows?: true
    } = {},
  ) {
    this.bindingMap = map
    this.canUseKey = canUseKey
    this.canEverUseKey = canEverUseKey
    this.states = new Map()
    for (const entity of authorityEntities(map)) {
      if (!(this.isDoor(entity) || (sourceWindows === true && this.isSourceWindow(entity))) || !entity.sourcePath)
        continue
      const visual = entity.visual.getCurrent()
      const original = originalPortal(visual),
        side = visual.side ?? 0
      const rotation = original
        ? original.rotation
        : Number.isInteger(side) && side >= 0 && side <= 7
          ? side - (side % 2)
          : -1
      const window = original?.door === false,
        openFrame = window ? 1 : rotation === 0 || rotation === 6 ? 6 : 3
      const stage = visual.stage ?? 0
      const frame = original ? original.frame : typeof stage === 'string' ? DIRECTIONS.indexOf(stage) : stage
      const artSupported =
        [0, 2, 4, 6].includes(rotation) && Number.isInteger(frame) && frame >= 0 && frame <= (window ? 1 : 6)
      const state: DoorState = {
        map: entity.map,
        initialOpen: artSupported && frame !== 0,
        id: entity.sourcePath,
        entity,
        open: artSupported && frame !== 0,
        openFrame,
        closedFrame: 0,
        artSupported,
        originalFlags: flagsOf(entity.portal),
        keyId: entity.portal.keyID,
        keyUseMarker: entity.portal.keyUseSupported,
      }
      state.initialOpen = state.open
      this.states.set(state.id, state)
      if (visual.artIdentityVersion === 1) this.sourceIds.add(state.id)
      // This is an own property of the entity, never a component/prototype flag.
      if (artSupported) entity.portalOpen = state.open
      if (original && artSupported) this.captureSource(state, visual, original)
    }
    const manager = map.entityManager,
      states = this.states,
      sources = this.sourceTokens,
      admissions = new Map(
        [...states].map(([id, state]) => {
          const token = sources.get(state)
          return [id, { state, token, read: token?.read }] as const
        }),
      )
    this.#planningBindings = Object.freeze({ map, states, tokens: sources })
    portalAdmissionReaders.set(this, entity => {
      const ecs = entity as unknown as Entity
      if (
        this.bindingMap !== map ||
        this.states !== states ||
        this.sourceTokens !== sources ||
        Object.getPrototypeOf(states) !== Map.prototype ||
        states.get !== Map.prototype.get ||
        Object.getPrototypeOf(sources) !== Map.prototype ||
        sources.get !== Map.prototype.get ||
        !(manager instanceof Manager) ||
        !(ecs instanceof Entity) ||
        ecs.manager !== manager ||
        entity.map?.entityManager !== (manager as unknown) ||
        !sameAuthorityWorld(map, entity.map) ||
        manager.entities.get(entity.id) !== ecs ||
        !entity.sourcePath
      )
        return null
      const captured = admissions.get(entity.sourcePath),
        state = states.get(entity.sourcePath)
      if (
        !captured ||
        captured.state !== state ||
        !captured.token ||
        !captured.read ||
        sources.get(state!) !== captured.token ||
        Object.getOwnPropertyDescriptor(captured.token, 'read')?.value !== captured.read
      )
        return null
      const source = captured.read.call(captured.token)
      if (
        !source ||
        source.entity !== entity ||
        !source.finalFrameSupported ||
        !state ||
        state.entity !== entity ||
        state.map !== entity.map ||
        typeof state.open !== 'boolean' ||
        entity.portalOpen !== state.open
      )
        return null
      return Object.freeze({ rawId: source.rawId, open: state.open })
    })
    for (const [id, state] of states)
      this.#planningStates.set(
        id,
        Object.freeze({
          id,
          state,
          actor: new WeakRef(state.entity as unknown as Entity),
          enrollment: this.#planningSources.get(id) ?? null,
        }),
      )
  }

  /**
   * Enrolls newly streamed-in `Portal` door entities on overland / multi-sector maps
   * into authoritative server state without disturbing already-registered doors.
   */
  enrollStreamedDoors(map: AuthorityMap = this.bindingMap): number {
    let added = 0
    for (const entity of authorityEntities(map)) {
      if (!this.isDoor(entity) || !entity.sourcePath || this.states.has(entity.sourcePath)) continue
      const visual = entity.visual.getCurrent()
      const original = originalPortal(visual),
        side = visual.side ?? 0
      const rotation = original
        ? original.rotation
        : Number.isInteger(side) && side >= 0 && side <= 7
          ? side - (side % 2)
          : -1
      const window = original?.door === false,
        openFrame = window ? 1 : rotation === 0 || rotation === 6 ? 6 : 3
      const stage = visual.stage ?? 0
      const frame = original ? original.frame : typeof stage === 'string' ? DIRECTIONS.indexOf(stage) : stage
      const artSupported =
        [0, 2, 4, 6].includes(rotation) && Number.isInteger(frame) && frame >= 0 && frame <= (window ? 1 : 6)
      const isOpen = artSupported && (frame !== 0 || entity.portalOpen === true || entity.portal.flags.has('Open'))
      const state: DoorState = {
        map: entity.map,
        initialOpen: isOpen,
        id: entity.sourcePath,
        entity,
        open: isOpen,
        openFrame,
        closedFrame: 0,
        artSupported,
        originalFlags: flagsOf(entity.portal),
        keyId: entity.portal.keyID,
        keyUseMarker: entity.portal.keyUseSupported,
      }
      this.states.set(state.id, state)
      if (visual.artIdentityVersion === 1) this.sourceIds.add(state.id)
      if (artSupported) entity.portalOpen = state.open
      added++
    }
    return added
  }

  /** Only the source-backed original action service enables this route. */
  enableOriginalActions(): void {
    this.originalActions = true
  }
  bindNativePortalWorld(world: AuthorityOriginalSpellWorld): void {
    portalNativeWorldRoutes().assertAuthorityOriginalPortalDoorOwner(world, this)
    if (this.#nativePortalWorld && this.#nativePortalWorld.deref() !== world)
      changed('Door owner is bound to another Native world')
    this.#nativePortalWorld = new WeakRef(world)
  }
  #nativeFrame(entity: AuthorityEntity) {
    const world = this.#nativePortalWorld?.deref()
    return world ? portalNativeWorldRoutes().readAuthorityOriginalPortalFrame(world, this, entity) : null
  }
  prepareNativePortalFrames(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): PreparedAuthoritySpatialMoves | undefined {
    const rows = portalNativeWorldRoutes().readAuthorityOriginalPortalFrameProjections(world, this, draft)
    if (!rows.length) return undefined
    const held = rows.map(row => {
      const state = this.states.get(row.entity.sourcePath),
        source = this.sourcePortal(row.entity.sourcePath, row.entity.map)
      if (!state || !source || source.entity !== row.entity || state.entity !== row.entity)
        changed('Native Portal projection source changed')
      return { ...row, state, source, before: state.open, after: ((row.currentAid >>> 14) & 31) !== 0 }
    })
    const review = (after: boolean) => {
      for (const row of held) {
        const source = this.sourcePortal(row.source.id, row.source.map)
        if (
          !source ||
          source.entity !== row.entity ||
          source.rawId !== row.source.rawId ||
          this.states.get(row.source.id) !== row.state ||
          row.state.open !== (after ? row.after : row.before) ||
          row.entity.portalOpen !== (after ? row.after : row.before)
        )
          changed('Native Portal frame projection superseded')
      }
    }
    const writes = prepareExactWrites(
      held.flatMap(
        row =>
          [
            [row.state, 'open', row.after],
            [row.entity, 'portalOpen', row.after],
          ] as [object, PropertyKey, unknown][],
      ),
      () => review(false),
      () => review(true),
    )
    return {
      preflightApply: () => writes.preflight(false),
      apply: () => writes.apply(),
      preflightRollback: () => writes.preflight(true),
      rollback: () => writes.rollback(),
      publish() {},
      discard() {},
    }
  }

  private captureSource(state: DoorState, visual: VisualFrame, original: { rotation: number; frame: number }): void {
    const { entity, map, id, initialOpen, closedFrame, openFrame } = state
    const manager = map.entityManager,
      base = entity.base,
      portal = entity.portal,
      component = entity.visual
    const entityId = entity.id,
      prototype = base.prototype,
      location = base.location,
      point = position(entity)
    const baseFlags = base.flags,
      portalFlags = portal.flags,
      keyId = portal.keyID,
      marker = portal.keyUseSupported
    const flagsUnchanged = capturePortalFlags(portalFlags)
    const visualUnchanged = capturePortalVisual(entity, visual)
    const flagsDescriptor = Object.getOwnPropertyDescriptor(portal, 'flags')
    const getCurrent = component.getCurrent,
      mapId = map.id,
      rawId = visual.rawId!
    if (!flagsUnchanged || !visualUnchanged || !Number.isInteger(keyId) || keyId < -0x80000000 || keyId > 0x7fffffff)
      return
    const allocation = () =>
      this.states.get(id) === state &&
      state.entity === entity &&
      state.map === map &&
      state.id === id &&
      state.initialOpen === initialOpen &&
      state.closedFrame === closedFrame &&
      state.openFrame === openFrame &&
      state.artSupported &&
      state.keyId === keyId &&
      state.keyUseMarker === marker &&
      sameAuthorityWorld(this.bindingMap, map) &&
      map.id === mapId &&
      map.entityManager === manager &&
      manager.entities.get(entityId) === entity &&
      entity.id === entityId &&
      entity.sourcePath === id &&
      entity.map === map &&
      entity.base === base &&
      base.type === 'Portal' &&
      base.prototype === prototype &&
      base.location === location &&
      same(position(entity), point) &&
      base.flags === baseFlags &&
      entity.portal === portal &&
      portal.flags === portalFlags &&
      sameOwnDescriptor(Object.getOwnPropertyDescriptor(portal, 'flags'), flagsDescriptor) &&
      flagsUnchanged() &&
      portal.keyID === keyId &&
      portal.keyUseSupported === marker &&
      entity.visual === component &&
      component.getCurrent === getCurrent
    this.sourceTokens.set(state, {
      read: () => {
        if (!allocation() || currentVisual(entity) !== visual || !allocation()) return null
        if (!visualUnchanged() || flagsOf(portal).some(flag => !SUPPORTED_FLAGS.has(flag))) return null
        return Object.freeze({
          id,
          entity,
          map,
          location: Object.freeze([...point]) as readonly [number, number],
          rawId,
          rotation: original.rotation,
          importedFrame: original.frame,
          initialOpen,
          closedFrame,
          openFrame,
          finalFrameSupported: !portal.flags.has('Busted'),
        })
      },
    })
    const token = portalMapGet.call(this.sourceTokens, state) as PortalSourceToken
    const source: OriginalPortalSourceMetadata = Object.freeze({
      id,
      entity,
      map,
      location: Object.freeze([...point]) as readonly [number, number],
      rawId,
      rotation: original.rotation,
      importedFrame: original.frame,
      initialOpen,
      closedFrame,
      openFrame,
      finalFrameSupported: !portalFlags.has('Busted'),
    })
    this.#planningSources.set(
      id,
      Object.freeze({ state, visual: new WeakRef(visual), entityId, token, read: token.read, source }),
    )
    this.capturedSourceIds.add(id)
  }

  #planningRow(join: PortalPlanningJoin): OriginalPortalPlanningSupplementRow {
    const { state, enrollment } = join,
      bindings = this.#planningBindings,
      actor = portalDeref.call(join.actor) as Entity | undefined,
      source = enrollment?.source,
      open = portalData(state, 'open')
    const available =
      !!actor &&
      !!enrollment &&
      !!source &&
      source.finalFrameSupported &&
      portalMapGet.call(bindings.states, join.id) === state &&
      portalMapGet.call(this.#planningSources, join.id) === enrollment &&
      portalMapGet.call(bindings.tokens, state) === enrollment.token &&
      portalData(enrollment.token, 'read') === enrollment.read &&
      portalData(state, 'id') === join.id &&
      portalData(state, 'entity') === actor &&
      source.entity === (actor as unknown) &&
      portalData(state, 'map') === source.map &&
      portalData(state, 'initialOpen') === source.initialOpen &&
      portalData(state, 'closedFrame') === source.closedFrame &&
      portalData(state, 'openFrame') === source.openFrame &&
      portalData(state, 'artSupported') === true &&
      typeof open === 'boolean' &&
      portalData(actor, 'portalOpen') === open
    const native = available ? this.#nativeFrame(actor as unknown as AuthorityEntity) : null
    if (native && (((native.currentAid >>> 14) & 31) !== 0) !== open)
      changed('Canonical Portal frame and public open state differ')
    return Object.freeze({
      actor: join.actor,
      available,
      rawId: available ? source!.rawId : null,
      open: available ? (open as boolean) : null,
      currentAid: available ? (native?.currentAid ?? source!.rawId) : null,
      setFlags: native?.setFlags ?? 0,
      clearFlags: native?.clearFlags ?? 0,
      nativeRevision: native?.revision ?? 0,
    })
  }
  /** Pure private DATA/Map projection only. Full source-token validation is
   * deliberately separate, since it can invoke current ART/provider code. */
  capturePlanningSupplement(map: AuthorityMap, draft?: ScriptTransactionDraft): OriginalPortalPlanningSupplement {
    const bindings = this.#planningBindings
    if (
      bindings.map !== map ||
      portalData(this, 'bindingMap') !== map ||
      portalData(this, 'states') !== bindings.states ||
      portalData(this, 'sourceTokens') !== bindings.tokens ||
      types.isProxy(bindings.states) ||
      types.isProxy(bindings.tokens) ||
      Object.getPrototypeOf(bindings.states) !== Map.prototype ||
      Object.getPrototypeOf(bindings.tokens) !== Map.prototype
    )
      changed('Genuine Portal planning owner/map required')
    const rows: OriginalPortalPlanningSupplementRow[] = [],
      joins: {
        join: WeakRef<PortalPlanningJoin>
        base: OriginalPortalPlanningSupplementRow
        raw: AuthorityRawPlanningData | null
      }[] = [],
      iterator = portalMapEntries.call(this.#planningStates)
    try {
      for (let next = portalMapNext.call(iterator); !next.done; next = portalMapNext.call(iterator)) {
        const [, join] = next.value as [string, PortalPlanningJoin],
          base = this.#planningRow(join),
          raw = base.available ? portalPlanningSourceRecipe(join) : null
        rows.push(
          base.available && !raw
            ? Object.freeze({ actor: base.actor, available: false, rawId: null, open: null })
            : base,
        )
        joins.push(Object.freeze({ join: new WeakRef(join), base, raw }))
      }
    } catch (error) {
      for (const row of joins) if (row.raw) disposeAuthorityRawPlanningData(row.raw)
      throw error
    }
    const lockOwner = this.#sourceLocks?.deref(),
      lockImage = lockOwner ? captureSourceObjectLockPlanning(lockOwner, draft) : null,
      image = portalPlanningImage(Object.freeze(rows), lockImage?.rows ?? Object.freeze([]))
    portalWeakSet.call(
      portalPlanningImages,
      image,
      Object.freeze({
        owner: new WeakRef(this),
        generation: this.#planningGeneration,
        map: new WeakRef(map),
        states: new WeakRef(bindings.states),
        tokens: new WeakRef(bindings.tokens),
        joins: Object.freeze(joins),
        ...(lockOwner && lockImage
          ? { locks: Object.freeze({ owner: new WeakRef(lockOwner), image: lockImage }) }
          : {}),
      }),
    )
    try {
      this.#assertPlanningSupplement(image)
      return image
    } catch (error) {
      discardPortalPlanningImage(image)
      throw error
    }
  }
  /** Reproject every enrolled state from callback-free own DATA cells. Raw
   * Portal/component flags and current AID are supplied by Ground's image. */
  assertPlanningSupplement(image: OriginalPortalPlanningSupplement): void {
    this.#assertPlanningSupplement(image)
  }
  #assertPlanningSupplement(image: OriginalPortalPlanningSupplement): void {
    const captured = portalWeakGet.call(portalPlanningImages, image) as PortalPlanningImageState | undefined
    if (captured?.locks) {
      const owner = captured.locks.owner.deref()
      if (!owner || this.#sourceLocks?.deref() !== owner || image.lockRows !== captured.locks.image.rows)
        changed('Source flag planning owner changed')
      assertSourceObjectLockPlanning(owner, captured.locks.image)
    }
    if (
      !captured ||
      portalDeref.call(captured.owner) !== this ||
      captured.generation !== this.#planningGeneration ||
      portalDeref.call(captured.map) !== portalData(this, 'bindingMap') ||
      portalDeref.call(captured.states) !== portalData(this, 'states') ||
      portalDeref.call(captured.tokens) !== portalData(this, 'sourceTokens') ||
      Object.getPrototypeOf(this.#planningBindings.states) !== Map.prototype ||
      Object.getPrototypeOf(this.#planningBindings.tokens) !== Map.prototype ||
      Object.getOwnPropertyDescriptor(this.#planningBindings.states, 'get') !== undefined ||
      Object.getOwnPropertyDescriptor(this.#planningBindings.tokens, 'get') !== undefined ||
      Object.getOwnPropertyDescriptor(Map.prototype, 'get')?.value !== portalMapGet ||
      portalMapSize.call(this.#planningStates) !== captured.joins.length ||
      image.rows.length !== captured.joins.length
    )
      changed('Foreign cleared or rebound Portal planning image')
    for (let i = 0; i < captured.joins.length; i++) {
      const saved = captured.joins[i],
        join = portalDeref.call(saved.join) as PortalPlanningJoin | undefined,
        expected = saved.base
      if (!join || portalMapGet.call(this.#planningStates, join.id) !== join)
        changed('Portal planning enrollment changed')
      const current = this.#planningRow(join)
      if (
        current.actor !== expected.actor ||
        current.available !== expected.available ||
        current.rawId !== expected.rawId ||
        current.open !== expected.open ||
        current.currentAid !== expected.currentAid ||
        current.setFlags !== expected.setFlags ||
        current.clearFlags !== expected.clearFlags ||
        current.nativeRevision !== expected.nativeRevision
      )
        changed('Portal planning state changed')
      if (saved.raw) assertAuthorityRawPlanningData(saved.raw)
    }
  }
  /** Full genuine source/state review OUTSIDE pure capture/search, restricted
   * to reached available rows. A bound/unavailable lane is never assumed open. */
  reviewPlanningSupplement(image: OriginalPortalPlanningSupplement, selected: readonly number[]): void {
    this.#assertPlanningSupplement(image)
    for (const index of portalPlanningIndices(selected, image.rows.length)) {
      const row = image.rows[index],
        actor = portalDeref.call(row.actor) as Entity | undefined
      if (!row.available || !actor) changed('Reached Portal has no enrolled planning state')
      const current = readOriginalPortalAdmissionState(this, actor as unknown as AuthorityEntity)
      if (!current || current.rawId !== row.rawId || current.open !== row.open)
        changed('Portal planning source/state proof changed')
    }
    this.#assertPlanningSupplement(image)
  }

  /** Allocation/source proof only: this accessor never evaluates permissions,
   * hooks, key possession or candidate Off state. */
  sourcePortal(targetId: string, geometry: AuthorityMap = this.map): OriginalPortalSourceMetadata | null {
    const state = this.states.get(targetId)
    if (!state || state.map !== geometry || !sameAuthorityWorld(this.bindingMap, geometry)) return null
    return this.sourceTokens.get(state)?.read() ?? null
  }

  isDoor(entity: AuthorityEntity): entity is DoorEntity {
    const visual = currentVisual(entity)
    return !!(
      sameAuthorityWorld(this.bindingMap, entity.map) &&
      entity.base?.type === 'Portal' &&
      entity.portal &&
      visual &&
      (visual.artIdentityVersion === 1 ? originalPortal(visual)?.door : visual.category === 'Door') &&
      !entity.base.flags.hasAny(HIDDEN_FLAGS)
    )
  }

  /** Native profile only. A Window requires its own Portal word; an inherited
   * legacy Door category never provides this Source identity. */
  private isSourceWindow(entity: AuthorityEntity): entity is DoorEntity {
    const visual = currentVisual(entity)
    return !!(
      sameAuthorityWorld(this.bindingMap, entity.map) &&
      entity.base?.type === 'Portal' &&
      entity.portal &&
      visual &&
      originalPortal(visual)?.door === false &&
      !entity.base.flags.hasAny(HIDDEN_FLAGS)
    )
  }

  present(state: DoorState) {
    return (
      this.map.entityManager.entities.get(state.entity.id) === state.entity &&
      state.entity.map === state.map &&
      state.entity.sourcePath === state.id &&
      (this.isDoor(state.entity) ||
        (this.isSourceWindow(state.entity) && this.sourcePortal(state.id, state.map)?.entity === state.entity))
    )
  }

  policy(state: DoorState): DoorPolicy {
    const owner = this.#sourceLocks?.deref(),
      current = owner ? readCommittedSourceObjectLockFlags(owner, state.entity) : null,
      flags = new Set(
        current === null
          ? flagsOf(state.entity.portal)
          : portalPlanningFlagNames.filter((_flag, bit) => (current & (2 ** bit)) !== 0),
      )
    // Busted is unlocked in the original, but its damage/art rules are outside
    // this checkpoint. Never infer that a damaged door can be normally toggled.
    const locked =
      (owner ? readCommittedSourceObjectLocked(owner, state.entity) : null) ??
      (!flags.has('NeverLocked') && !flags.has('Busted') && flags.has('Locked'))
    if (state.entity.portal.keyID !== state.keyId || state.entity.portal.keyUseSupported !== state.keyUseMarker) {
      return { locked, ...error('UNSUPPORTED_DOOR', 'Door key authorization metadata changed') }
    }
    if (!state.artSupported)
      return { locked, ...error('UNSUPPORTED_DOOR', 'Door artwork or initial frame is not supported') }
    if ([...flags].some(flag => !SUPPORTED_FLAGS.has(flag))) {
      return { locked, ...error('UNSUPPORTED_DOOR', 'Door has unrecognized portal flags') }
    }
    const unsupported = ['Jammed', 'MagicallyHeld', 'Busted', 'Sticky'].find(flag => flags.has(flag))
    if (unsupported)
      return { locked, ...error('UNSUPPORTED_DOOR', `Door requires unsupported ${unsupported} behavior`) }
    if (!flags.has('NeverLocked') && (flags.has('LockedDay') || flags.has('LockedNight'))) {
      return { locked, ...error('UNSUPPORTED_DOOR', 'Timed door locks require authoritative world time') }
    }
    if (flags.has('AlwaysLocked')) {
      return { locked, ...error('UNSUPPORTED_DOOR', 'AlwaysLocked directional access is not implemented') }
    }
    if (locked && state.keyUseMarker !== true) {
      return { locked, ...error('LOCKED', 'Door is locked; its original scripts and key behavior are not supported') }
    }
    return { locked }
  }

  snapshots() {
    return [...this.states.values()]
      .filter(state => state.entity.map === this.map && this.present(state))
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(state => {
        const policy = this.policy(state)
        const native = this.originalActions && this.sourceIds.has(state.id)
        const source = native ? this.sourcePortal(state.id, state.map) : null
        const frame = this.#nativeFrame(state.entity)
        const usable = native ? !!source : !policy.code
        return {
          id: state.id,
          kind: 'door',
          label: this.isSourceWindow(state.entity) ? 'Window' : 'Door',
          location: position(state.entity),
          open: state.open,
          locked: policy.locked,
          usable,
          ...(frame ? { frame: (frame.currentAid >>> 14) & 31 } : {}),
          ...(!usable ? { reason: native ? 'Original door source metadata changed' : policy.message } : {}),
          ...(state.artSupported ? { closedFrame: state.closedFrame, openFrame: state.openFrame } : {}),
        }
      })
  }

  checkpointStates() {
    return [...this.states.values()]
      .filter(state => this.present(state))
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(state => ({ id: state.id, open: state.open }))
  }

  validateCheckpoint(records: unknown): Outcome<{ candidate: Map<string, boolean> }> {
    if (!Array.isArray(records)) return error('CHECKPOINT_INVALID', 'Checkpoint door state is invalid')
    const present = [...this.states.values()].filter(state => this.present(state))
    if (records.length !== present.length)
      return error('CHECKPOINT_INVALID', 'Checkpoint door set does not match this map')
    const candidate = new Map()
    for (const record of records) {
      if (
        !record ||
        typeof record !== 'object' ||
        Array.isArray(record) ||
        Object.keys(record).length !== 2 ||
        !Object.hasOwn(record, 'id') ||
        !Object.hasOwn(record, 'open') ||
        typeof record.id !== 'string' ||
        typeof record.open !== 'boolean' ||
        candidate.has(record.id)
      ) {
        return error('CHECKPOINT_INVALID', 'Checkpoint door state is invalid or duplicated')
      }
      const state = this.states.get(record.id)
      if (!state || !this.present(state))
        return error('CHECKPOINT_INVALID', 'Checkpoint door set does not match this map')
      if (this.originalActions && this.sourceIds.has(state.id)) {
        // Some imported doors have no admitted source ART/token. They may
        // retain their initial checkpoint frame, but gain no action support.
        // A previously captured source can never use that exception on drift.
        const source = this.capturedSourceIds.has(state.id) ? this.sourcePortal(state.id, state.map) : null
        if (
          this.capturedSourceIds.has(state.id)
            ? !source || (!source.finalFrameSupported && record.open !== state.initialOpen)
            : record.open !== state.initialOpen
        ) {
          return error('CHECKPOINT_INVALID', 'Checkpoint changes unsupported original door source or damage state')
        }
        candidate.set(record.id, record.open)
        continue
      }
      // Unimplemented lock/art/damage behavior cannot be bypassed through an
      // edited checkpoint. Such doors retain their imported initial state.
      const policy = this.policy(state)
      const supported =
        !policy.code && (!policy.locked || (state.keyUseMarker === true && this.canEverUseKey(state.keyId)))
      if ((!state.artSupported || !supported) && record.open !== state.initialOpen) {
        return error('CHECKPOINT_INVALID', 'Checkpoint changes a door whose behavior is not implemented')
      }
      candidate.set(record.id, record.open)
    }
    return { candidate }
  }

  applyCheckpoint(candidate: Map<string, boolean>) {
    // The authority validates the complete candidate before this synchronous
    // commit. Never replace or mutate shared converted component flags.
    for (const [id, open] of candidate) {
      const state = this.states.get(id)!
      state.open = open
      if (state.artSupported) state.entity.portalOpen = open
    }
  }

  prepare(targetId: string, actor: AuthorityEntity): Outcome<PreparedUse> {
    const state = this.states.get(targetId)
    if (this.originalActions && this.sourceIds.has(targetId)) return this.prepareApproach(targetId, actor)
    if (!state || actor.map !== this.map || state.entity.map !== actor.map || !this.present(state))
      return error('UNKNOWN_TARGET', 'No supported visible door has that converted entry id')
    const policy = this.policy(state)
    if (policy.code) return error(policy.code, policy.message!)
    if (policy.locked && !state.open && !this.canUseKey(actor, state.keyId)) {
      return error('LOCKED', 'Door is locked; hold a matching supported key to open it')
    }
    const location = position(state.entity),
      origin = position(actor)
    let path: Position[] | undefined
    if (Math.abs(origin[0] - location[0]) + Math.abs(origin[1] - location[1]) <= 1) {
      path = [origin]
    } else {
      // Fixed candidate order resolves equal-length approaches deterministically.
      const candidates = [
        [location[0] - 1, location[1]],
        [location[0], location[1] - 1],
        [location[0], location[1] + 1],
        [location[0] + 1, location[1]],
      ]
      for (const candidate of candidates) {
        const route = this.map.pathFind
          .findPath(actor.base.location, new Location(candidate as Position))
          .map((point): Position => [point.x, point.y])
        if (route.length && (!path || route.length < path.length)) path = route
      }
    }
    if (!path) return error('NO_PATH', 'No walkable path reaches a cardinal neighbor of the door')
    return { path, pending: { targetId, entity: state.entity, location, expectedOpen: state.open } }
  }

  /** Approach precedes native Unlock3. Lock/Jam/time/key policy belongs to the
   * original goal service after arrival, not to path planning. */
  prepareApproach(targetId: string, actor: AuthorityEntity): Outcome<PreparedUse> {
    const source = this.sourcePortal(targetId, actor.map),
      state = this.states.get(targetId)
    if (
      !source ||
      !state ||
      actor.map.entityManager.entities.get(actor.id) !== actor ||
      !['Pc', 'Npc'].includes(actor.base?.type) ||
      source.entity.base.flags.hasAny(HIDDEN_FLAGS)
    ) {
      return error('UNKNOWN_TARGET', 'No exact original door is available in the actor map')
    }
    const location = position(source.entity),
      origin = position(actor)
    const actorMap = actor.map,
      actorBase = actor.base,
      actorLocation = actor.base.location,
      expectedOpen = state.open
    let path: Position[] | undefined
    if (Math.abs(origin[0] - location[0]) + Math.abs(origin[1] - location[1]) <= 1) path = [origin]
    else
      for (const candidate of [
        [location[0] - 1, location[1]],
        [location[0], location[1] - 1],
        [location[0], location[1] + 1],
        [location[0] + 1, location[1]],
      ]) {
        const route = actor.map.pathFind
          .findPath(actor.base.location, new Location(candidate as Position))
          .map((point): Position => [point.x, point.y])
        if (route.length && (!path || route.length < path.length)) path = route
      }
    if (!path) return error('NO_PATH', 'No walkable path reaches a cardinal neighbor of the original door')
    // An opaque pathfinder must not leave a stale allocation/source result.
    if (
      !this.sourcePortal(targetId, actorMap) ||
      actor.map !== actorMap ||
      actor.base !== actorBase ||
      actor.base.location !== actorLocation ||
      !same(position(actor), origin) ||
      state.open !== expectedOpen ||
      actorMap.entityManager.entities.get(actor.id) !== actor
    ) {
      return error('TARGET_CHANGED', 'Original door changed during path planning')
    }
    return { path, pending: { targetId, entity: source.entity, location, expectedOpen: state.open } }
  }

  validateApproach(pending: PendingUse, actor: AuthorityEntity, geometry: AuthorityMap = this.map): void {
    const source = this.sourcePortal(pending.targetId, geometry),
      state = this.states.get(pending.targetId)
    if (
      !source ||
      !state ||
      actor.map !== geometry ||
      geometry.entityManager.entities.get(actor.id) !== actor ||
      !['Pc', 'Npc'].includes(actor.base?.type) ||
      source.entity !== pending.entity ||
      !Array.isArray(pending.location) ||
      pending.location.length !== 2 ||
      !same(position(source.entity), pending.location) ||
      typeof pending.expectedOpen !== 'boolean' ||
      state.open !== pending.expectedOpen ||
      source.entity.portalOpen !== state.open
    )
      changed()
    const origin = position(actor)
    if (Math.abs(origin[0] - pending.location[0]) + Math.abs(origin[1] - pending.location[1]) > 1) {
      throw new ScriptError('OUT_OF_RANGE', 'Actor must reach a cardinal neighbor of the original door')
    }
  }

  /** Final frame only. Native goal ordering/permissions and candidate-aware
   * closing collision are owned by the enclosing original action service. */
  stageGoalFrame(
    pending: PendingUse,
    actor: AuthorityEntity,
    geometry: AuthorityMap,
    open: boolean,
    draft: ScriptTransactionDraft,
  ): void {
    draft.guard(() => {
      this.validateApproach(pending, actor, geometry)
      const source = this.sourcePortal(pending.targetId, geometry)!,
        state = this.states.get(pending.targetId)!
      if (typeof open !== 'boolean' || !source.finalFrameSupported)
        throw new ScriptError('UNSUPPORTED_DOOR', 'Original damaged door final ART lifecycle is not implemented')
      const targetId = pending.targetId,
        entity = pending.entity,
        pendingLocation = pending.location,
        point = [...pending.location] as Position
      const expectedOpen = pending.expectedOpen,
        actorId = actor.id,
        actorSource = actor.sourcePath,
        base = actor.base
      const actorLocation = base.location,
        actorPoint = position(actor),
        prototype = base.prototype,
        type = base.type
      const actorFlagObject = base.flags
      const manager = geometry.entityManager,
        width = geometry.width,
        height = geometry.height,
        mapId = geometry.id
      const scope = geometry.authorityWorld,
        pathFind = geometry.pathFind,
        getTile = geometry.getTile
      const flags = flagsOf(source.entity.portal),
        baseFlags = flagsOf(source.entity.base),
        actorFlags = flagsOf(base)
      const assertFrame = (expected: boolean) => {
        const current = this.sourcePortal(targetId, geometry)
        if (
          !current ||
          !current.finalFrameSupported ||
          pending.targetId !== targetId ||
          pending.entity !== entity ||
          pending.location !== pendingLocation ||
          !same(pending.location, point) ||
          pending.expectedOpen !== expectedOpen ||
          this.states.get(targetId) !== state ||
          state.open !== expected ||
          entity.portalOpen !== expected ||
          actor.id !== actorId ||
          actor.sourcePath !== actorSource ||
          actor.map !== geometry ||
          actor.base !== base ||
          base.type !== type ||
          base.prototype !== prototype ||
          base.flags !== actorFlagObject ||
          base.location !== actorLocation ||
          !same(position(actor), actorPoint) ||
          geometry.entityManager !== manager ||
          manager.entities.get(actorId) !== actor ||
          geometry.id !== mapId ||
          geometry.width !== width ||
          geometry.height !== height ||
          geometry.authorityWorld !== scope ||
          geometry.pathFind !== pathFind ||
          geometry.getTile !== getTile ||
          JSON.stringify(flagsOf(source.entity.portal)) !== JSON.stringify(flags) ||
          JSON.stringify(flagsOf(source.entity.base)) !== JSON.stringify(baseFlags) ||
          JSON.stringify(flagsOf(base)) !== JSON.stringify(actorFlags)
        )
          changed('Original door frame read set changed')
      }
      const transaction = prepareExactWrites(
        [
          [state, 'open', open],
          [entity, 'portalOpen', open],
        ],
        () => assertFrame(expectedOpen!),
        () => assertFrame(open),
      )
      draft.enlist({
        apply: () => transaction.apply(),
        preflightRollback: () => transaction.preflight(true),
        rollback: () => transaction.rollback(),
      })
    })
  }

  prepareApply(
    pending: PendingUse,
    actor: AuthorityEntity,
    geometry: AuthorityMap = this.map,
  ): Outcome<UseResult & { transaction: Transaction }> {
    const state = this.states.get(pending.targetId)
    if (this.originalActions && this.sourceIds.has(pending.targetId))
      return error('UNSUPPORTED_DOOR', 'Original door frames require the original goal transaction')
    if (
      !state ||
      !sameAuthorityWorld(this.bindingMap, geometry) ||
      actor.map !== geometry ||
      state.entity.map !== geometry ||
      !this.present(state) ||
      state.entity !== pending.entity ||
      !same(position(state.entity), pending.location) ||
      state.open !== pending.expectedOpen
    ) {
      return error('TARGET_CHANGED', 'Door changed or disappeared during the approach')
    }
    const policy = this.policy(state)
    if (policy.code) return error(policy.code, policy.message!)
    if (policy.locked && !state.open && !this.canUseKey(actor, state.keyId)) {
      return error('LOCKED', 'Door is locked; hold a matching supported key to open it')
    }
    const origin = position(actor)
    if (Math.abs(origin[0] - pending.location[0]) + Math.abs(origin[1] - pending.location[1]) > 1) {
      return error('OUT_OF_RANGE', 'Actor must reach a cardinal neighbor of the door')
    }
    if (state.open) {
      // Prevent closing through any live world object, including the controlled
      // actor. Tile terrain/walls stay owned by GameMap's collision policy.
      const occupied = [...this.map.entityManager.entities.values()].some(
        entity =>
          entity !== state.entity &&
          entity.map === actor.map &&
          entity.base &&
          !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
          !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'NoBlock']) &&
          ['Pc', 'Npc', 'Scenery', 'Container', 'Portal'].includes(entity.base.type) &&
          same(position(entity), pending.location),
      )
      if (occupied) return error('OCCUPIED', 'Cannot close a door while its tile is occupied')
    }
    const open = !state.open
    try {
      const transaction = prepareOwnWrites([
        [state, 'open', open],
        [state.entity, 'portalOpen', open],
      ])
      return { transaction, result: { targetId: state.id, open } }
    } catch {
      return error('UNSUPPORTED_DOOR', 'Door state cannot be changed safely')
    }
  }

  apply(pending: PendingUse, actor: AuthorityEntity): Outcome<UseResult> {
    const prepared = this.prepareApply(pending, actor)
    if (prepared.code !== undefined) return prepared
    try {
      prepared.transaction.apply()
      return { result: prepared.result }
    } catch {
      return error('UNSUPPORTED_DOOR', 'Door state cannot be changed safely')
    }
  }

  clear() {
    this.#nativePortalWorld = null
    this.states.clear()
    this.sourceTokens.clear()
    this.sourceIds.clear()
    this.capturedSourceIds.clear()
    this.#planningSources.clear()
    this.#planningStates.clear()
    this.#planningGeneration++
  }
}

let portalNativeRoutes:
  | Readonly<
      Pick<
        typeof import('./AuthorityOriginalSpellWorld'),
        | 'assertAuthorityOriginalPortalDoorOwner'
        | 'readAuthorityOriginalPortalFrame'
        | 'readAuthorityOriginalPortalFrameProjections'
      >
    >
  | undefined
function portalNativeWorldRoutes() {
  if (!portalNativeRoutes) {
    const m = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    portalNativeRoutes = Object.freeze({
      assertAuthorityOriginalPortalDoorOwner: m.assertAuthorityOriginalPortalDoorOwner,
      readAuthorityOriginalPortalFrame: m.readAuthorityOriginalPortalFrame,
      readAuthorityOriginalPortalFrameProjections: m.readAuthorityOriginalPortalFrameProjections,
    })
  }
  return portalNativeRoutes
}

const capturedDoor_capturePlanningSupplement = DoorInteractions.prototype.capturePlanningSupplement,
  capturedDoor_assertPlanningSupplement = DoorInteractions.prototype.assertPlanningSupplement,
  capturedDoor_reviewPlanningSupplement = DoorInteractions.prototype.reviewPlanningSupplement
export function captureOriginalPortalPlanningSupplement(
  owner: DoorInteractions,
  map: AuthorityMap,
  draft?: ScriptTransactionDraft,
): OriginalPortalPlanningSupplement {
  return capturedDoor_capturePlanningSupplement.call(owner, map, draft)
}
export function assertOriginalPortalPlanningSupplement(image: OriginalPortalPlanningSupplement): void {
  const state = portalWeakGet.call(portalPlanningImages, image) as PortalPlanningImageState | undefined,
    owner = state && (portalDeref.call(state.owner) as DoorInteractions | undefined)
  if (!owner) changed('Foreign disposed or retired Portal planning image')
  capturedDoor_assertPlanningSupplement.call(owner, image)
}
export function reviewOriginalPortalPlanningSupplement(
  image: OriginalPortalPlanningSupplement,
  selected: readonly number[],
): void {
  const state = portalWeakGet.call(portalPlanningImages, image) as PortalPlanningImageState | undefined,
    owner = state && (portalDeref.call(state.owner) as DoorInteractions | undefined)
  if (!owner) changed('Foreign disposed or retired Portal planning image')
  capturedDoor_reviewPlanningSupplement.call(owner, image, selected)
}
