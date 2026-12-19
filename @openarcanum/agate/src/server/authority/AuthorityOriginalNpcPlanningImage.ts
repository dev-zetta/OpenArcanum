import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from './AuthorityOriginalAttackNative'
// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import Visual from '../../shared/entity/components/Visual'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, ActorEntity } from './AuthorityTypes'
import type AuthorityOriginalNpcRouteWorld from './AuthorityOriginalNpcRouteWorld'
import type { AuthorityOriginalNpcRouteWorldOptions } from './AuthorityOriginalNpcRouteWorld'
import type { AuthorityServer } from './AuthorityServer'
import {
  captureAuthorityRuntimeReferencePlanningPopulation,
  disposeAuthorityRuntimeReferencePlanningPopulation,
  prepareAuthorityRuntimeReferencePlanningRewind,
  rebaseAuthorityRuntimeReferencePlanningAfterRewind,
  disposeAuthorityRuntimeReferencePlanningRewind,
  type PreparedRuntimeReferences,
  type AuthorityRuntimeReferencePlanningRewind,
  captureAuthorityRuntimeReferenceSpatialView,
  disposeAuthorityRuntimeReferenceSpatialView,
  type AuthorityRuntimeReferencePlanningPopulation,
} from './AuthorityRuntimeReferences'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder, {
  captureAuthoritySourceGroundPlanningImageForAttack,
  captureAuthoritySourceGroundPlanningImageForPc,
  captureAuthoritySourceGroundPlanningImageForNpc,
  captureAuthoritySourceGroundCanonicalSnapshot,
  readAuthoritySourceGroundCanonicalSeed,
  disposeAuthoritySourceGroundCanonicalSnapshot,
  assertAuthoritySourceGroundPlanningImage,
  disposeAuthoritySourceGroundPlanningImage,
  prepareAuthoritySourceGroundPlanningRewind,
  rebaseAuthoritySourceGroundPlanningAfterRewind,
  disposeAuthoritySourceGroundPlanningRewind,
  type PreparedSourceGroundOrder,
  type AuthoritySourceGroundPlanningRewind,
  type AuthoritySourceGroundPlanningImage,
  type AuthoritySourceGroundCanonicalSnapshot,
} from './AuthoritySourceGroundOrder'
import {
  captureAuthorityResourcePlanningLife,
  assertAuthorityResourcePlanningLife,
  reviewAuthorityResourcePlanningLife,
  discardAuthorityResourcePlanningLife,
} from './AuthorityResources'
import {
  captureAuthorityResourceCollisionLife,
  assertAuthorityResourceCollisionLife,
  reviewAuthorityResourceCollisionLife,
  discardAuthorityResourceCollisionLife,
} from './AuthorityResources'
import {
  captureAuthorityOriginalNpcMotionPlanningState,
  assertAuthorityOriginalNpcMotionPlanningState,
} from './AuthorityOriginalNpcMotion'
import {
  captureAuthorityOriginalPcMotionPlanningState,
  assertAuthorityOriginalPcMotionPlanningState,
  assertAuthorityOriginalPcMotionPlanningBeforeEngineUndo,
} from './AuthorityOriginalPcMotion'
import {
  captureAuthorityOriginalCurrentAidPcPlanningState,
  assertAuthorityOriginalCurrentAidPcPlanningState,
  captureAuthorityOriginalCurrentAidPlanningState,
  assertAuthorityOriginalCurrentAidPlanningState,
  captureAuthorityOriginalCurrentAidAttackPlanningState,
  assertAuthorityOriginalCurrentAidAttackPlanningState,
  assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo,
} from './AuthorityOriginalCurrentAid'
import { captureAuthorityAiPlanningOffsets, assertAuthorityAiPlanningOffsets } from './AuthorityAi'
import {
  readAuthorityOriginalSourcePcPlanningOwners,
  readAuthorityOriginalNpcPlanningOwners,
  readAuthorityOriginalNpcRouteEditor,
  assertAuthorityOriginalNpcRouteSceneryGoalPolicy,
  readAuthorityOriginalAttackPlanningOwners,
  readAuthorityOriginalSourceAttackNativeOwners,
} from './AuthorityOriginalSpellWorld'
import {
  captureAuthorityEditorNpcPlanningSupplement,
  assertAuthorityEditorNpcPlanningSupplement,
  reviewAuthorityEditorNpcPlanningSupplement,
} from './AuthorityEditorSpellAdmissionWorld'
import {
  captureOriginalPortalPlanningSupplement,
  assertOriginalPortalPlanningSupplement,
  reviewOriginalPortalPlanningSupplement,
} from './DoorInteractions'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn as own,
  readAuthorityRawPlanningField as field,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import { originalActorSceneryArtRotation } from './OriginalActorScenery'
import { originalSpellLocationInDirection, originalSpellRotationBetween } from './OriginalSpellGeometry'
import { captureOriginalRouteTerrainPlanningCells, readOriginalRouteTerrainBlocked } from './OriginalItemBirthTerrain'
import { originalGroundObjectOrderKey } from './OriginalGroundObjectOrder'
import {
  OriginalPcPortalPermissionRequired,
  type OriginalPcPortalPermission,
  queryOriginalPcMovementGeometry,
  type OriginalPcMovementGeometryResult,
  queryOriginalPcProbeCollision,
  type OriginalPcProbeCollisionResult,
  queryOriginalPcNearCollision,
  type OriginalPcNearCollisionResult,
  searchOriginalPcPlanningImage,
  searchOriginalNpcPlanningImage,
  originalNpcPlanningWindowOpen,
  type OriginalNpcPlanningData,
  type OriginalNpcPlanningRow,
  type OriginalNpcPlanningBudget,
  type OriginalNpcPlanningPolicy,
  type OriginalNpcPlanningSearchResult,
} from './OriginalNpcPlanningSearch'
import type { OriginalGreedyPathRequest } from './OriginalGreedyPath'
import OriginalConversationState, {
  captureOriginalSocialPlanningLeader,
  readOriginalSocialPlanningLeader,
  assertOriginalSocialPlanningLeader,
  disposeOriginalSocialPlanningLeader,
  assertOriginalSocialPlanningBeforeEngineUndo,
} from './OriginalConversationState'
import type OriginalPortalActions from './OriginalPortalActions'
import type { OriginalPortalOwnerBindings } from './OriginalPortalActions'
import {
  invokeOriginalPcPlanningPortalPermission,
  invokeOriginalPcItemUsePortalUse,
  invokeOriginalNativePortalPermission,
  invokeOriginalNativePortalUse,
} from './OriginalPortalActions'

const metadataEngine = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
  captureEngine = ScriptEngine.prototype.captureNativePlanningState,
  assertEngine = ScriptEngine.prototype.assertNativePlanningState,
  releaseEngine = ScriptEngine.prototype.releaseNativePlanningState,
  requireAbsent = ScriptEngine.prototype.requireUnboundAttachment,
  reviewPopulation = AuthorityRuntimeReferences.prototype.assertCurrentPopulation,
  reviewGround = AuthoritySourceGroundOrder.prototype.validateCurrent,
  readLeader = OriginalConversationState.prototype.pcLeaderId,
  visualCurrent = Visual.prototype.getCurrent,
  deref = WeakRef.prototype.deref,
  descriptor = Object.getOwnPropertyDescriptor,
  ownKeys = Reflect.ownKeys,
  same = Object.is,
  push = Array.prototype.push
// Native collection/arithmetic primitives are part of the fixed adapter. A
// callbackful boundary cannot leave a replacement installed for projection or
// the final fence, including replacements that would falsify AI absence.
const ambientTargets = [
    globalThis,
    Array,
    Array.prototype,
    Map,
    Map.prototype,
    Set,
    Set.prototype,
    WeakMap.prototype,
    WeakSet.prototype,
    WeakRef.prototype,
    Object,
    Object.prototype,
    Reflect,
    Number,
    Math,
  ],
  ambient = ambientTargets.map(target => ({
    target,
    keys:
      target === globalThis
        ? ['Array', 'Map', 'Set', 'WeakMap', 'WeakSet', 'WeakRef', 'Object', 'Reflect', 'Number', 'Math']
        : ownKeys(target),
    fields: [] as PropertyDescriptor[],
  }))
for (let index = 0; index < ambient.length; index++) {
  const row = ambient[index]!
  for (let keyIndex = 0; keyIndex < row.keys.length; keyIndex++)
    row.fields[keyIndex] = descriptor(row.target, row.keys[keyIndex]!)!
}
function assertAmbient(): void {
  for (let index = 0; index < ambient.length; index++) {
    const row = ambient[index]!
    if (row.target !== globalThis) {
      const keys = ownKeys(row.target)
      check(keys.length === row.keys.length, 'native primitive keys changed')
      for (let keyIndex = 0; keyIndex < keys.length; keyIndex++)
        check(keys[keyIndex] === row.keys[keyIndex], 'native primitive key order changed')
    }
    for (let keyIndex = 0; keyIndex < row.keys.length; keyIndex++) {
      const before = row.fields[keyIndex]!,
        after = descriptor(row.target, row.keys[keyIndex]!)
      check(
        after &&
          same(before.value, after.value) &&
          before.get === after.get &&
          before.set === after.set &&
          before.writable === after.writable &&
          before.enumerable === after.enumerable &&
          before.configurable === after.configurable,
        'native projection primitive changed',
      )
    }
  }
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC planning reservation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_PLANNING_RESERVATION',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function live<T extends object>(value: WeakRef<T>): T {
  const result = deref.call(value) as T | undefined
  check(result, 'captured owner expired')
  return result
}
const samePoint = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1]

/** Borrow the immutable seed already acquired by Ground. The temporary indexes
 * carry private allocation lifetimes, rather than making another mutable ECS
 * observation. The reservation below still owns its complete pre-search,
 * installation, callback and undo reviews. These views grant no live queries. */
function capturedGroundSeed(
  o: Pick<PlanningOptions, 'references' | 'manager' | 'maps' | 'ground'>,
  image: AuthoritySourceGroundPlanningImage,
  population: AuthorityRuntimeReferencePlanningPopulation,
) {
  const references = captureAuthorityRuntimeReferenceSpatialView(o.references, o.manager, o.maps, population)
  let snapshot: AuthoritySourceGroundCanonicalSnapshot | undefined
  try {
    snapshot = captureAuthoritySourceGroundCanonicalSnapshot(o.ground, image, population, references)
    return readAuthoritySourceGroundCanonicalSeed(o.ground, snapshot)
  } finally {
    if (snapshot) disposeAuthoritySourceGroundCanonicalSnapshot(o.ground, snapshot)
    disposeAuthorityRuntimeReferenceSpatialView(o.references, references)
  }
}

/** Lifetime of one actual Queue search. Full boundary reviews and passive
 * closing fences are deliberately separate; only detached scalars enter search. */
function copyPcPlanningRequest(value: OriginalGreedyPathRequest): OriginalGreedyPathRequest {
  const record = (input: unknown, names: readonly string[]) => {
      check(
        input &&
          typeof input === 'object' &&
          !types.isProxy(input) &&
          [Object.prototype, null].includes(Object.getPrototypeOf(input)) &&
          ownKeys(input).length === names.length,
        'PC request requires exact scalar DATA',
      )
      const out: Record<string, unknown> = Object.create(null)
      for (const name of names) {
        const d = descriptor(input, name)
        check(d && Object.hasOwn(d, 'value'), 'PC request accessor refused')
        out[name] = d.value
      }
      return out
    },
    word = (input: unknown, max = 0xffffffff) => {
      check(
        typeof input === 'number' && Number.isInteger(input) && input >= 0 && input <= max,
        'PC request unsigned scalar required',
      )
      return input
    },
    pair = (input: unknown): readonly [number, number] => {
      check(
        Array.isArray(input) &&
          !types.isProxy(input) &&
          Object.getPrototypeOf(input) === Array.prototype &&
          ownKeys(input).length === 3 &&
          descriptor(input, 'length')?.value === 2,
        'PC request dense point required',
      )
      const a = descriptor(input, '0'),
        b = descriptor(input, '1')
      check(a && b && Object.hasOwn(a, 'value') && Object.hasOwn(b, 'value'), 'PC request point accessor refused')
      return Object.freeze([word(a.value, 0x7fffffff), word(b.value, 0x7fffffff)])
    },
    r = record(value, ['actor', 'from', 'target', 'flags', 'maximumSteps']),
    h = record(r.actor, ['low', 'high'])
  return Object.freeze({
    actor: Object.freeze({ low: word(h.low), high: word(h.high) }),
    from: pair(r.from),
    target: pair(r.target),
    flags: word(r.flags),
    maximumSteps: word(r.maximumSteps, 4096),
  })
}
export interface AuthorityOriginalNpcPlanningReservation {
  search(
    request: OriginalGreedyPathRequest,
    budget: OriginalNpcPlanningBudget,
    policy: OriginalNpcPlanningPolicy,
  ): OriginalNpcPlanningSearchResult
  review(rewound?: boolean): void
  assert(rewound?: boolean): void
  bindGroundRewind(prepared: PreparedSourceGroundOrder, references?: PreparedRuntimeReferences): void
  rewind(): void
  dispose(): void
}
/** Separate closure scope: terminal public receipts retain only this cleared
 * cell, rather than the materializer's Source world and invocation graphs. */
export interface AuthorityOriginalAttackRayFact {
  readonly type: number
  readonly flags: number
  readonly currentArt: number | null
  readonly spellFlags: number | null
  readonly dead: boolean | null
  readonly portalOpen: boolean | null
  readonly location: Readonly<{ low: number; high: number }>
  readonly offset: readonly [number, number]
  readonly offInstalled: boolean
}
interface NativeRayRows {
  readonly permissionRead?: (low: number, high: number, rotation: number) => number
  readonly editor: WeakRef<object>
  readonly ground: WeakRef<AuthoritySourceGroundOrder>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly query: (
    low: number,
    high: number,
    mask: number,
  ) => readonly import('@openarcanum/original-formats/maps/OriginalObjectPool').OriginalObjectHandle[]
  readonly read: (
    low: number,
    high: number,
    facet: 'base' | 'flags' | 'spell' | 'portal' | 'life',
  ) => AuthorityOriginalAttackRayFact
  readonly review: (source: readonly [number, number], target: readonly [number, number]) => void
  readonly reviewScenery: (source: readonly [number, number], at: readonly [number, number]) => void
  readonly sceneryStep: (
    at: Readonly<{ low: number; high: number }>,
    direction: number,
  ) => Readonly<{ low: number; high: number }> | null
}
export type AuthorityOriginalAttackSceneryFact = Pick<
  AuthorityOriginalAttackRayFact,
  'type' | 'currentArt' | 'location'
>
export type AuthorityOriginalAttackCollisionFact = AuthorityOriginalAttackSceneryFact &
  Pick<AuthorityOriginalAttackRayFact, 'flags' | 'spellFlags' | 'portalOpen'>
interface NativeSceneryRows {
  readonly useRead?: (low: number, high: number, rotation: number) => number
  readonly permissionRead?: (low: number, high: number, rotation: number) => number
  readonly nextTile?: true
  readonly movementLifeRead?: (low: number, high: number) => boolean
  readonly collisionRead?: (
    low: number,
    high: number,
    facet: 'base' | 'flags' | 'spell' | 'portal',
  ) => AuthorityOriginalAttackCollisionFact
  readonly editor: WeakRef<object>
  readonly ground: WeakRef<AuthoritySourceGroundOrder>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly query: (
    low: number,
    high: number,
    mask: number,
  ) => readonly import('@openarcanum/original-formats/maps/OriginalObjectPool').OriginalObjectHandle[]
  readonly read: (low: number, high: number) => AuthorityOriginalAttackSceneryFact
  readonly reviewScenery: (source: readonly [number, number], at: readonly [number, number]) => void
  readonly sceneryStep: (
    at: Readonly<{ low: number; high: number }>,
    direction: number,
  ) => Readonly<{ low: number; high: number }> | null
}
const nativeSceneryRows = new WeakMap<object, { current: NativeSceneryRows | null }>()
function nativeSceneryAccess(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
): NativeSceneryRows {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(nativeSceneryRows, image) as { current: NativeSceneryRows | null } | undefined)
        : undefined,
    row = cell?.current
  if (row) {
    check(
      live(row.editor) === editor && live(row.ground) === ground && live(row.draft) === draft,
      'foreign Native scenery tuple',
    )
    return row
  }
  const ray = nativeRayAccess(image, editor, ground, draft)
  return {
    editor: ray.editor,
    ground: ray.ground,
    draft: ray.draft,
    query: ray.query,
    read: (low, high) => ray.read(low, high, 'base'),
    reviewScenery: ray.reviewScenery,
    sceneryStep: ray.sceneryStep,
    permissionRead: ray.permissionRead,
  }
}
declare const nativePortalInvocationBrand: unique symbol
export interface AuthorityOriginalNativePortalInvocation {
  readonly [nativePortalInvocationBrand]: true
}
interface NativePortalScope {
  readonly operation: 'permission' | 'use'
  active: boolean
  readonly owner: WeakRef<OriginalPortalActions>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly actor: AuthorityEntity
  readonly portal: AuthorityEntity
  readonly player: AuthorityEntity
  readonly rotation: number
  readonly bindings: OriginalPortalOwnerBindings
  validate(): void
}
export interface AuthorityOriginalNativePortalClaim {
  readonly operation: 'permission' | 'use'
  readonly actor: AuthorityEntity
  readonly portal: AuthorityEntity
  readonly player: AuthorityEntity
  readonly rotation: number
  readonly bindings: OriginalPortalOwnerBindings
  validate(): void
}
declare const pcPortalInvocationBrand: unique symbol
export interface AuthorityOriginalPcPortalInvocation {
  readonly [pcPortalInvocationBrand]: true
}
export interface AuthorityOriginalPcPortalClaim extends AuthorityOriginalNativePortalClaim {
  readonly operation: 'permission'
}
const pcPortalRemove = WeakMap.prototype.delete
const pcPortalScopes = new WeakMap<
  object,
  {
    active: boolean
    readonly owner: WeakRef<OriginalPortalActions>
    readonly draft: WeakRef<ScriptTransactionDraft>
    readonly claim: AuthorityOriginalPcPortalClaim
  }
>()
declare const pcPortalUseInvocationBrand: unique symbol
export interface AuthorityOriginalPcPortalUseInvocation {
  readonly [pcPortalUseInvocationBrand]: true
}
const pcPortalUseScopes = new WeakMap<
  object,
  {
    active: boolean
    readonly owner: WeakRef<OriginalPortalActions>
    readonly draft: WeakRef<ScriptTransactionDraft>
    readonly claim: AuthorityOriginalNativePortalClaim
  }
>()
export function readAuthorityOriginalPcPortalUseInvocation(
  token: AuthorityOriginalPcPortalUseInvocation,
  owner: OriginalPortalActions,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNativePortalClaim {
  const row =
    token && typeof token === 'object' && !types.isProxy(token)
      ? (nativeRayGet.call(pcPortalUseScopes, token) as
          | {
              active: boolean
              owner: WeakRef<OriginalPortalActions>
              draft: WeakRef<ScriptTransactionDraft>
              claim: AuthorityOriginalNativePortalClaim
            }
          | undefined)
      : undefined
  check(
    row?.active &&
      live(row.owner) === owner &&
      live(row.draft) === draft &&
      row.claim.operation === 'use' &&
      row.claim.actor === row.claim.player,
    'actual active PC item-use Portal invocation required',
  )
  row.claim.validate()
  return row.claim
}
export function readAuthorityOriginalPcPortalInvocation(
  token: AuthorityOriginalPcPortalInvocation,
  owner: OriginalPortalActions,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcPortalClaim {
  const row =
    token && typeof token === 'object' && !types.isProxy(token)
      ? (nativeRayGet.call(pcPortalScopes, token) as
          | {
              active: boolean
              owner: WeakRef<OriginalPortalActions>
              draft: WeakRef<ScriptTransactionDraft>
              claim: AuthorityOriginalPcPortalClaim
            }
          | undefined)
      : undefined
  check(
    row?.active &&
      live(row.owner) === owner &&
      live(row.draft) === draft &&
      row.claim.operation === 'permission' &&
      row.claim.actor === row.claim.player,
    'actual active PC default Portal invocation required',
  )
  row.claim.validate()
  return row.claim
}
const nativePortalScopes = new WeakMap<object, NativePortalScope>()
/** A real image supplies the Portal allocation. There is no public scope mint
 * and no caller-provided actor, permission host or callback in this interface. */
export function readAuthorityOriginalNativePortalInvocation(
  token: AuthorityOriginalNativePortalInvocation,
  owner: OriginalPortalActions,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNativePortalClaim {
  const scope =
    token && typeof token === 'object' && !types.isProxy(token)
      ? (nativeRayGet.call(nativePortalScopes, token) as NativePortalScope | undefined)
      : undefined
  check(
    scope?.active && live(scope.owner) === owner && live(scope.draft) === draft,
    'actual active Native Portal invocation required',
  )
  scope.validate()
  return Object.freeze({
    operation: scope.operation,
    actor: scope.actor,
    portal: scope.portal,
    player: scope.player,
    rotation: scope.rotation,
    bindings: scope.bindings,
    validate: () => scope.validate(),
  })
}
function nativePortalOperation(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  bindings: OriginalPortalOwnerBindings,
  actor: AuthorityEntity,
  player: AuthorityEntity,
  portal: AuthorityEntity,
  rotation: number,
  review: () => void,
  operation: 'permission' | 'use' = 'permission',
): number {
  const n = attackRoutes(),
    services = n.readAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft),
    owner = services.portalActions && live(services.portalActions)
  check(owner && live(services.social) === bindings.social, 'actual Native Portal action service required')
  const scope: NativePortalScope = {
      operation,
      active: true,
      owner: new WeakRef(owner),
      draft: new WeakRef(draft),
      actor,
      portal,
      player,
      rotation,
      bindings,
      validate() {
        check(
          scope.active && n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
          'Native Portal invocation expired',
        )
        if (operation === 'use') n.assertAuthorityOriginalAttackPortalUsePlanning(native, capture, draft, portal)
        const current = n.readAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft)
        check(current.portalActions && live(current.portalActions) === owner, 'Native Portal action owner changed')
        review()
      },
    },
    token = Object.freeze({}) as AuthorityOriginalNativePortalInvocation
  nativePortalScopes.set(token, scope)
  try {
    scope.validate()
    const code =
      operation === 'use'
        ? invokeOriginalNativePortalUse(owner, token, draft)
          ? 1
          : 0
        : invokeOriginalNativePortalPermission(owner, token, draft)
    scope.validate()
    return code
  } finally {
    scope.active = false
    nativePortalScopes.delete(token)
  }
}
const nativeRayRows = new WeakMap<object, { current: NativeRayRows | null }>(),
  nativeRayGet = WeakMap.prototype.get,
  nativeRaySet = WeakMap.prototype.set
function nativeRayAccess(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
): NativeRayRows {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(nativeRayRows, image) as { current: NativeRayRows | null } | undefined)
        : undefined,
    row = cell?.current
  check(
    row && live(row.editor) === editor && live(row.ground) === ground && live(row.draft) === draft,
    'foreign or disposed Native ray image tuple',
  )
  return row
}
function nativeRayPair(value: Readonly<{ low: number; high: number }>): readonly [number, number] {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && ownKeys(value).length === 2,
    'Native ray pair requires DATA',
  )
  const low = descriptor(value, 'low'),
    high = descriptor(value, 'high')
  check(
    low &&
      high &&
      Object.hasOwn(low, 'value') &&
      Object.hasOwn(high, 'value') &&
      Number.isSafeInteger(low.value) &&
      Number.isSafeInteger(high.value) &&
      low.value >= 0 &&
      high.value >= 0 &&
      low.value <= 0xffffffff &&
      high.value <= 0xffffffff,
    'Native ray pair accessor or word refused',
  )
  return [low.value, high.value]
}
/** Detached scalar reads do not inspect live World providers. The complete
 * reservation is reviewed around the pure ray and remains enlisted through
 * commit/undo; this is immutable input data, not a cached validation verdict. */
export function queryAuthorityOriginalAttackRayGround(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  tile: Readonly<{ low: number; high: number }>,
  mask: number,
) {
  const row = nativeRayAccess(image, editor, ground, draft),
    [low, high] = nativeRayPair(tile)
  check(mask === 3 || mask === 0x3801f, 'actual native ray mask required')
  return row.query(low, high, mask)
}
export function readAuthorityOriginalAttackRayFact(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  handle: Readonly<{ low: number; high: number }>,
  facet: 'base' | 'flags' | 'spell' | 'portal' | 'life',
): AuthorityOriginalAttackRayFact {
  const row = nativeRayAccess(image, editor, ground, draft),
    [low, high] = nativeRayPair(handle)
  check(['base', 'flags', 'spell', 'portal', 'life'].includes(facet), 'actual native ray facet required')
  return row.read(low, high, facet)
}
export function assertAuthorityOriginalAttackRayImage(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  source: Readonly<{ low: number; high: number }>,
  target: Readonly<{ low: number; high: number }>,
): void {
  const row = nativeRayAccess(image, editor, ground, draft)
  row.review(nativeRayPair(source), nativeRayPair(target))
}
/** Distinct Native scenery query ports. Same retained genuine image, original
 * Wall1/Portal2 masks, and no ordinary Run or actor mutation permission. */
export function queryAuthorityOriginalAttackSceneryGround(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  at: Readonly<{ low: number; high: number }>,
  mask: 1 | 2,
) {
  const row = nativeSceneryAccess(image, editor, ground, draft),
    [low, high] = nativeRayPair(at)
  check(mask === 1 || mask === 2, 'native scenery Wall1/Portal2 mask required')
  return row.query(low, high, mask)
}
export function readAuthorityOriginalAttackSceneryFact(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  handle: Readonly<{ low: number; high: number }>,
) {
  const row = nativeSceneryAccess(image, editor, ground, draft),
    [low, high] = nativeRayPair(handle)
  return row.read(low, high)
}
export function stepAuthorityOriginalAttackSceneryLocation(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  at: Readonly<{ low: number; high: number }>,
  direction: number,
) {
  const row = nativeSceneryAccess(image, editor, ground, draft),
    [low, high] = nativeRayPair(at)
  check(Number.isInteger(direction) && direction >= 0 && direction < 8, 'native scenery direction0..7 required')
  return row.sceneryStep({ low, high }, direction)
}
export function assertAuthorityOriginalAttackSceneryImage(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  source: Readonly<{ low: number; high: number }>,
  at: Readonly<{ low: number; high: number }>,
): void {
  const row = nativeSceneryAccess(image, editor, ground, draft)
  row.reviewScenery(nativeRayPair(source), nativeRayPair(at))
}
/** Distinct next-tile membership; no life/Trap action or Ground writer. */
export function queryAuthorityOriginalAttackNextTileGround(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  at: Readonly<{ low: number; high: number }>,
  mask: 0x18000 | 0x20000,
) {
  const row = nativeSceneryAccess(image, editor, ground, draft)
  check(row.nextTile === true, 'actual Native next-tile image required')
  const [low, high] = nativeRayPair(at)
  check(mask === 0x18000 || mask === 0x20000, 'actual next-tile mask required')
  return row.query(low, high, mask)
}
/** Separate collision capability; a scenery-only image cannot supply it. */
export function queryAuthorityOriginalAttackCollisionGround(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  at: Readonly<{ low: number; high: number }>,
  mask: 3 | 0x3801f,
) {
  const row = nativeSceneryAccess(image, editor, ground, draft)
  check(row.collisionRead, 'actual Native collision image required')
  const [low, high] = nativeRayPair(at)
  check(mask === 3 || mask === 0x3801f, 'actual collision mask required')
  return row.query(low, high, mask)
}
export function readAuthorityOriginalAttackCollisionFact(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  handle: Readonly<{ low: number; high: number }>,
  facet: 'base' | 'flags' | 'spell' | 'portal',
): AuthorityOriginalAttackCollisionFact {
  const row = nativeSceneryAccess(image, editor, ground, draft)
  check(row.collisionRead, 'actual Native collision image required')
  const [low, high] = nativeRayPair(handle)
  check(
    facet === 'base' || facet === 'flags' || facet === 'spell' || facet === 'portal',
    'actual collision facet required',
  )
  return row.collisionRead(low, high, facet)
}
/** Only an actual movement image can acquire a creature's authoritative life
 * reservation. Scenery, membership and ordinary collision receipts cannot. */
export function readAuthorityOriginalAttackMovementLife(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  handle: Readonly<{ low: number; high: number }>,
): boolean {
  const row = nativeSceneryAccess(image, editor, ground, draft)
  check(row.nextTile === true && row.movementLifeRead, 'actual Native movement life image required')
  const [low, high] = nativeRayPair(handle)
  return row.movementLifeRead(low, high)
}
export function readAuthorityOriginalAttackPortalPermission(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  handle: Readonly<{ low: number; high: number }>,
  rotation: number,
): number {
  const row = nativeSceneryAccess(image, editor, ground, draft)
  check(row.permissionRead, 'actual Native Portal permission image required')
  const [low, high] = nativeRayPair(handle)
  check(Number.isInteger(rotation) && rotation >= 0 && rotation < 8, 'original Portal traversal direction required')
  return row.permissionRead(low, high, rotation)
}
/** Unlike permission, Use requires both the real movement image and the
 * Native owner's currently selected428A10 scope. A planning request cannot
 * turn a permission image into an executable Use capability. */
export function readAuthorityOriginalAttackPortalUse(
  image: AuthorityOriginalNpcPlanningReservation,
  editor: object,
  ground: AuthoritySourceGroundOrder,
  draft: ScriptTransactionDraft,
  handle: Readonly<{ low: number; high: number }>,
  rotation: number,
): number {
  const row = nativeSceneryAccess(image, editor, ground, draft)
  check(row.useRead, 'actual Native Portal Use image required')
  const [low, high] = nativeRayPair(handle)
  check(Number.isInteger(rotation) && rotation >= 0 && rotation < 8, 'original Portal traversal direction required')
  return row.useRead(low, high, rotation)
}
declare const pcProbeOriginBrand: unique symbol
export interface AuthorityOriginalPcProbeOrigin {
  readonly [pcProbeOriginBrand]: true
}
export interface AuthorityOriginalPcProbeNext {
  readonly next: Readonly<{ low: number; high: number }> | null
  readonly rotation: number
  readonly terrainBlocked: 0 | 1 | null
}
interface PcNearRows {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly player: WeakRef<AuthorityEntity>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly read: (target: Readonly<{ low: number; high: number }>) => AuthorityOriginalAttackRayFact
  readonly readPair: (
    first: Readonly<{ low: number; high: number }>,
    second: Readonly<{ low: number; high: number }>,
  ) => readonly [AuthorityOriginalAttackRayFact, AuthorityOriginalAttackRayFact]
  readonly query: (
    target: Readonly<{ low: number; high: number }>,
    collisionFlags: number,
  ) => OriginalPcNearCollisionResult
  readonly queryLocation: (
    at: Readonly<{ low: number; high: number }>,
    mask: 0x18000 | 0x20000,
  ) => readonly Readonly<{ low: number; high: number }>[]
  readonly movement: (kind: 'scenery' | 'blocker', direction: number) => OriginalPcMovementGeometryResult
  readonly probeNext: () => AuthorityOriginalPcProbeNext
  readonly probeCollision: (
    flags: number,
  ) => Readonly<{ blocked: 0 | 1; origin: AuthorityOriginalPcProbeOrigin | null }>
  readonly searchOffset: (
    origin: AuthorityOriginalPcProbeOrigin,
    request: OriginalGreedyPathRequest,
    budget: OriginalNpcPlanningBudget,
    policy: OriginalNpcPlanningPolicy,
  ) => OriginalNpcPlanningSearchResult
  readonly permission: (target: Readonly<{ low: number; high: number }>, rotation: number) => number
  readonly use: (
    target: Readonly<{ low: number; high: number }>,
    rotation: number,
    step: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcPortalUseStep,
  ) => boolean
  readonly sound: () => 'server-muted-v1'
}
const pcNearRows = new WeakMap<object, { current: PcNearRows | null }>()
export function readAuthorityOriginalPcPlanningFact(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  target: Readonly<{ low: number; high: number }>,
): AuthorityOriginalAttackRayFact {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(pcNearRows, image) as { current: PcNearRows | null } | undefined)
        : undefined,
    row = cell?.current
  check(
    row && live(row.world) === world && live(row.player) === parent && live(row.draft) === draft,
    'actual retained PC planning fact tuple required',
  )
  const [low, high] = nativeRayPair(target)
  return row.read(Object.freeze({ low, high }))
}
/** One complete fresh observation for a logical operand pair. Projection uses
 * only private captured scalar facts, with no provider between the operands. */
export function readAuthorityOriginalPcPlanningPair(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  first: Readonly<{ low: number; high: number }>,
  second: Readonly<{ low: number; high: number }>,
): readonly [AuthorityOriginalAttackRayFact, AuthorityOriginalAttackRayFact] {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(pcNearRows, image) as { current: PcNearRows | null } | undefined)
        : undefined,
    row = cell?.current
  check(
    row && live(row.world) === world && live(row.player) === parent && live(row.draft) === draft,
    'actual retained PC planning pair tuple required',
  )
  const [firstLow, firstHigh] = nativeRayPair(first),
    [secondLow, secondHigh] = nativeRayPair(second)
  return row.readPair(
    Object.freeze({ low: firstLow, high: firstHigh }),
    Object.freeze({ low: secondLow, high: secondHigh }),
  )
}
/** Actual retained PC image only. A Native ray receipt or a copied header
 * cannot supply this query, and caller coordinates cannot replace LOCATION. */
export function queryAuthorityOriginalPcNearCollision(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  target: Readonly<{ low: number; high: number }>,
  collisionFlags: number,
): OriginalPcNearCollisionResult {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(pcNearRows, image) as { current: PcNearRows | null } | undefined)
        : undefined,
    row = cell?.current
  check(
    row && live(row.world) === world && live(row.player) === parent && live(row.draft) === draft,
    'actual retained PC near-collision tuple required',
  )
  const [low, high] = nativeRayPair(target)
  return row.query(Object.freeze({ low, high }), collisionFlags)
}
/**427110 reads maintained4407C0 order, with the actual normal-game exclusions.
 * A PC observation cannot borrow Native/NPC Ground or caller-built rows. */
export function queryAuthorityOriginalPcNextTileGround(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  at: Readonly<{ low: number; high: number }>,
  mask: 0x18000 | 0x20000,
): readonly Readonly<{ low: number; high: number }>[] {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(pcNearRows, image) as { current: PcNearRows | null } | undefined)
        : undefined,
    row = cell?.current
  check(
    row && live(row.world) === world && live(row.player) === parent && live(row.draft) === draft,
    'actual retained PC next-tile tuple required',
  )
  const [low, high] = nativeRayPair(at)
  check(mask === 0x18000 || mask === 0x20000, 'actual PC next-tile creature or Trap mask required')
  return row.queryLocation(Object.freeze({ low, high }), mask)
}
/** Read-only4273B0/440700 over this PC's retained location and linked order.
 * Native/NPC image headers cannot supply the distinct PC observation. */
export function queryAuthorityOriginalPcMovementGeometry(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  kind: 'scenery' | 'blocker',
  direction: number,
): OriginalPcMovementGeometryResult {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(pcNearRows, image) as { current: PcNearRows | null } | undefined)
        : undefined,
    row = cell?.current
  check(
    row && live(row.world) === world && live(row.player) === parent && live(row.draft) === draft,
    'actual retained PC movement-geometry tuple required',
  )
  return row.movement(kind, direction)
}
export function readAuthorityOriginalPcPortalPermission(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  target: Readonly<{ low: number; high: number }>,
  rotation: number,
): number {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(pcNearRows, image) as { current: PcNearRows | null } | undefined)
        : undefined,
    row = cell?.current
  check(
    row && live(row.world) === world && live(row.player) === parent && live(row.draft) === draft,
    'actual retained PC Portal-permission tuple required',
  )
  const [low, high] = nativeRayPair(target)
  return row.permission(Object.freeze({ low, high }), rotation)
}
/** A read-only image alone cannot run Use. The defining World must hold the
 * actual selected428A10 callback throughout this synchronous invocation. */
export function useAuthorityOriginalPcPortal(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  target: Readonly<{ low: number; high: number }>,
  rotation: number,
  step: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcPortalUseStep,
): boolean {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(pcNearRows, image) as { current: PcNearRows | null } | undefined)
        : undefined,
    row = cell?.current
  check(
    row && live(row.world) === world && live(row.player) === parent && live(row.draft) === draft,
    'actual retained PC Portal-Use tuple required',
  )
  const [low, high] = nativeRayPair(target)
  return row.use(Object.freeze({ low, high }), rotation, step)
}
export function readAuthorityOriginalPcPortalSoundPolicy(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 'server-muted-v1' {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(pcNearRows, image) as { current: PcNearRows | null } | undefined)
        : undefined,
    row = cell?.current
  check(
    row && live(row.world) === world && live(row.player) === parent && live(row.draft) === draft,
    'actual retained PC Portal-sound tuple required',
  )
  return row.sound()
}
function pcProbeAccess(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): PcNearRows {
  const cell =
      image && typeof image === 'object' && !types.isProxy(image)
        ? (nativeRayGet.call(pcNearRows, image) as { current: PcNearRows | null } | undefined)
        : undefined,
    row = cell?.current
  check(
    row && live(row.world) === world && live(row.player) === parent && live(row.draft) === draft,
    'actual retained PC probe tuple required',
  )
  return row
}
/**426560 derives this step from actual ART/offset, never caller coordinates. */
export function readAuthorityOriginalPcProbeNext(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcProbeNext {
  return pcProbeAccess(image, world, parent, draft).probeNext()
}
export function queryAuthorityOriginalPcProbeCollision(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  flags: number,
): Readonly<{ blocked: 0 | 1; origin: AuthorityOriginalPcProbeOrigin | null }> {
  return pcProbeAccess(image, world, parent, draft).probeCollision(flags)
}
/** Only the same image's successful actual terrain/collision step can authorize
 * its one adjacent search origin. Ordinary image.search remains LOCATION-only. */
export function searchAuthorityOriginalPcOffsetProbe(
  image: AuthorityOriginalNpcPlanningReservation,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  origin: AuthorityOriginalPcProbeOrigin,
  request: OriginalGreedyPathRequest,
  budget: OriginalNpcPlanningBudget,
  policy: OriginalNpcPlanningPolicy,
): OriginalNpcPlanningSearchResult {
  return pcProbeAccess(image, world, parent, draft).searchOffset(origin, request, budget, policy)
}
function planningReceipt(
  implementation: AuthorityOriginalNpcPlanningReservation,
  ray?: NativeRayRows,
  scenery?: NativeSceneryRows,
  pc?: PcNearRows,
): AuthorityOriginalNpcPlanningReservation {
  const cell: { current: AuthorityOriginalNpcPlanningReservation | null } = { current: implementation },
    rayCell = { current: ray ?? null },
    sceneryCell = { current: scenery ?? null },
    pcCell = { current: pc ?? null }
  const current = () => {
    check(cell.current, 'planning reservation is disposed')
    return cell.current
  }
  const receipt: AuthorityOriginalNpcPlanningReservation = {
    search: (request, budget, policy) => current().search(request, budget, policy),
    review: (rewound = false) => current().review(rewound),
    assert: (rewound = false) => current().assert(rewound),
    bindGroundRewind: (prepared, references) => current().bindGroundRewind(prepared, references),
    rewind: () => current().rewind(),
    dispose() {
      const value = cell.current
      cell.current = null
      rayCell.current = null
      sceneryCell.current = null
      pcCell.current = null
      value?.dispose()
    },
  }
  if (pc) nativeRaySet.call(pcNearRows, receipt, pcCell)
  if (ray) nativeRaySet.call(nativeRayRows, receipt, rayCell)
  if (scenery) nativeRaySet.call(nativeSceneryRows, receipt, sceneryCell)
  return Object.freeze(receipt)
}
function planningActor(actor: AuthorityEntity): actor is ActorEntity {
  return actor.critter !== undefined
}
type PlanningOptions = Omit<AuthorityOriginalNpcRouteWorldOptions, 'inputs' | 'planner' | 'motion' | 'portals'>
type PlanningRole =
  | {
      readonly kind: 'pc'
      readonly server: AuthorityServer
      readonly services: import('./AuthorityServer').AuthorityServerPcPlanningServices
      readonly owners: import('./AuthorityServer').AuthorityServerPcPlanningOwners
      readonly worldOwners: ReturnType<typeof readAuthorityOriginalSourcePcPlanningOwners>
    }
  | {
      readonly kind: 'run'
      readonly route: AuthorityOriginalNpcRouteWorld
      readonly server: AuthorityServer
      readonly options: AuthorityOriginalNpcRouteWorldOptions
    }
  | {
      readonly kind: 'attack'
      readonly native: AuthorityOriginalAttackNative
      readonly capture: AuthorityOriginalAttackPlanningCapture
      readonly state: AuthorityOriginalAttackNativeActorState
      readonly target: AuthorityEntity
      readonly owners: ReturnType<
        typeof import('./AuthorityOriginalAttackNative').readAuthorityOriginalAttackNativePlanningWorldServices
      >
      readonly worldOwners: ReturnType<typeof readAuthorityOriginalAttackPlanningOwners>
    }
let nativeRoutes:
  | Readonly<
      Pick<
        typeof import('./AuthorityOriginalAttackNative'),
        | 'assertAuthorityOriginalAttackPortalUsePlanning'
        | 'readAuthorityOriginalAttackNativePlanningOrigin'
        | 'readAuthorityOriginalAttackNativeBindings'
        | 'readAuthorityOriginalAttackNativeActivePlanning'
        | 'readAuthorityOriginalAttackNativePlanningWorldServices'
        | 'assertAuthorityOriginalAttackNativePlanningWorldServices'
        | 'readAuthorityOriginalAttackNativePlanningActorState'
        | 'assertAuthorityOriginalAttackNativePlanningSceneryGoalPolicy'
      >
    >
  | undefined
function attackRoutes() {
  if (!nativeRoutes) {
    const m = require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative')
    nativeRoutes = Object.freeze({
      assertAuthorityOriginalAttackPortalUsePlanning: m.assertAuthorityOriginalAttackPortalUsePlanning,
      readAuthorityOriginalAttackNativePlanningOrigin: m.readAuthorityOriginalAttackNativePlanningOrigin,
      readAuthorityOriginalAttackNativeBindings: m.readAuthorityOriginalAttackNativeBindings,
      readAuthorityOriginalAttackNativeActivePlanning: m.readAuthorityOriginalAttackNativeActivePlanning,
      readAuthorityOriginalAttackNativePlanningWorldServices: m.readAuthorityOriginalAttackNativePlanningWorldServices,
      assertAuthorityOriginalAttackNativePlanningWorldServices:
        m.assertAuthorityOriginalAttackNativePlanningWorldServices,
      readAuthorityOriginalAttackNativePlanningActorState: m.readAuthorityOriginalAttackNativePlanningActorState,
      assertAuthorityOriginalAttackNativePlanningSceneryGoalPolicy:
        m.assertAuthorityOriginalAttackNativePlanningSceneryGoalPolicy,
    })
  }
  return nativeRoutes
}
export function captureAuthorityOriginalNpcPlanningImage(
  route: AuthorityOriginalNpcRouteWorld,
  server: AuthorityServer,
  o: AuthorityOriginalNpcRouteWorldOptions,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  return materialize({ kind: 'run', route, server, options: o }, o, draft)
}
/** Complete PC-owned planning observation. Requests must name its actual PC
 * and current location. This read-only milestone grants no Goal40 execution,
 * movement, Portal Use, Ground rewind or checkpoint admission. */
export function captureAuthorityOriginalPcPlanningImage(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  const w = readAuthorityOriginalSourcePcPlanningOwners(world, parent),
    server = live(w.server),
    r = pcPlanningRoutes()
  check(planningActor(parent), 'actual controlled PC Critter required for planning')
  const services = r.captureAuthorityServerPcPlanningServices(server, world, parent, draft)
  try {
    const owners = r.readAuthorityServerPcPlanningServices(server, services, world, parent, draft),
      o: PlanningOptions = Object.freeze({
        manager: w.manager,
        maps: w.maps,
        map: w.map,
        player: parent,
        actor: parent,
        scripts: w.scripts,
        resources: w.resources,
        references: w.references,
        ground: owners.ground,
        sources: owners.sources,
        world,
        terrain: owners.terrain,
        doors: owners.doors,
        ownership: w.ownership,
        social: w.social,
        catalog: w.catalog,
      })
    return materialize({ kind: 'pc', server, services, owners, worldOwners: w }, o, draft)
  } catch (error) {
    r.disposeAuthorityServerPcPlanningServices(server, services)
    throw error
  }
}
let pcPlanningApi:
  | Readonly<
      Pick<
        typeof import('./AuthorityServer'),
        | 'captureAuthorityServerPcPlanningServices'
        | 'readAuthorityServerPcPlanningServices'
        | 'assertAuthorityServerPcPlanningServices'
        | 'disposeAuthorityServerPcPlanningServices'
        | 'assertAuthorityServerPcPlanningSceneryGoalPolicy'
      >
    >
  | undefined
function pcPlanningRoutes() {
  if (!pcPlanningApi) {
    const r = require('./AuthorityServer') as typeof import('./AuthorityServer')
    pcPlanningApi = Object.freeze({
      captureAuthorityServerPcPlanningServices: r.captureAuthorityServerPcPlanningServices,
      readAuthorityServerPcPlanningServices: r.readAuthorityServerPcPlanningServices,
      assertAuthorityServerPcPlanningServices: r.assertAuthorityServerPcPlanningServices,
      disposeAuthorityServerPcPlanningServices: r.disposeAuthorityServerPcPlanningServices,
      assertAuthorityServerPcPlanningSceneryGoalPolicy: r.assertAuthorityServerPcPlanningSceneryGoalPolicy,
    })
  }
  return pcPlanningApi
}
/** Distinct actual Native body. No ordinary Route, Motion or Run header can
 * substitute for its private pair/current capture and retained service capsule. */
export function captureAuthorityOriginalAttackPlanningImage(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  const n = attackRoutes(),
    b = n.readAuthorityOriginalAttackNativeBindings(native)
  check(
    n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual active Native image capture required',
  )
  check(planningActor(b.player), 'actual controlled PC Critter required for Native planning')
  const inputs =
      require('./AuthorityOriginalSourceAttackInputs') as typeof import('./AuthorityOriginalSourceAttackInputs'),
    target = inputs.withAuthorityOriginalSourceAttackActiveInputs(b.inputs, b.world, draft, scope => scope.target())
  const owners = n.readAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft),
    worldOwners = readAuthorityOriginalAttackPlanningOwners(b.world, native),
    physical = readAuthorityOriginalSourceAttackNativeOwners(b.world, native),
    state = n.readAuthorityOriginalAttackNativePlanningActorState(native, capture, draft)
  check(
    worldOwners.pcMotion && worldOwners.pcInputs && worldOwners.social && worldOwners.otherNpcMotions === 0,
    'Native image needs actual PC owners and no uncaptured secondary NPC Motion',
  )
  const o: PlanningOptions = Object.freeze({
    manager: b.manager,
    maps: physical.maps,
    map: b.map,
    player: b.player,
    actor: b.actor,
    scripts: b.scripts,
    resources: b.resources,
    references: b.references,
    ground: physical.ground,
    sources: owners.sources,
    world: b.world,
    terrain: owners.terrain,
    doors: physical.doors,
    ownership: b.ownership,
    social: worldOwners.social,
    catalog: b.catalog,
  })
  return materialize({ kind: 'attack', native, capture, state, owners, worldOwners, target }, o, draft)
}
/** Scenery4273B0 reads only maintained Wall/Portal order and Wall AID.
 * Retain the same complete Reference/Ground/Source and Native artwork proofs,
 * without granting or sampling combat life, party, AI, terrain or Door actions. */
export function captureAuthorityOriginalAttackSceneryPlanningImage(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  return captureNativeGeometryImage(native, capture, draft, 'scenery')
}
export function captureAuthorityOriginalAttackCollisionPlanningImage(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  return captureNativeGeometryImage(native, capture, draft, 'collision')
}
/**427110 and its425760 child share one real population/Ground reservation.
 * Creature life is reserved lazily only if43FE00 actually reaches45D8D0.
 * This grants neither search nor another actor's mutation authority. */
export function captureAuthorityOriginalAttackMovementPlanningImage(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  return captureNativeGeometryImage(native, capture, draft, 'movement')
}
/** Dedicated next-tile read set. Complete population/Ground/Source/artwork
 * remains reserved; scalar interpretation is limited to membership and bounds. */
export function captureAuthorityOriginalAttackNextTilePlanningImage(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  const n = attackRoutes(),
    b = n.readAuthorityOriginalAttackNativeBindings(native)
  check(
    n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual active Native next-tile capture required',
  )
  const services = n.readAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft),
    physical = readAuthorityOriginalSourceAttackNativeOwners(b.world, native),
    aid = live(services.currentAid),
    editor = live(services.editor),
    raw = createAuthorityRawPlanningData(),
    cleanups: (() => void)[] = [() => disposeAuthorityRawPlanningData(raw)]
  let disposed = false
  const dispose = () => {
    if (disposed) return
    disposed = true
    const errors: unknown[] = []
    for (let i = cleanups.length - 1; i >= 0; i--)
      try {
        cleanups[i]!()
      } catch (error) {
        errors.push(error)
      }
    cleanups.length = 0
    if (errors.length) throw new AggregateError(errors, 'Native next-tile cleanup failed')
  }
  try {
    assertAmbient()
    check(editor && services.queryExclusionMask === 3, 'actual next-tile normal-game roles required')
    reviewPopulation.call(b.references)
    reviewGround.call(physical.ground)
    const script = captureEngine.call(b.engine, draft)
    cleanups.push(() => releaseEngine.call(b.engine, script.proof))
    check(
      !script.values.pendingTravel && !script.values.pendingRegistration,
      'Native next-tile cannot mix travel or registration',
    )
    const population = captureAuthorityRuntimeReferencePlanningPopulation(b.references)
    cleanups.push(() => disposeAuthorityRuntimeReferencePlanningPopulation(b.references, population))
    const artwork = captureAuthorityOriginalCurrentAidAttackPlanningState(aid, native, capture, draft)
    cleanups.push(() => artwork.dispose())
    const ground = captureAuthoritySourceGroundPlanningImageForAttack(
      physical.ground,
      population,
      native,
      capture,
      artwork,
      draft,
    )
    cleanups.push(() => disposeAuthoritySourceGroundPlanningImage(physical.ground, ground))
    const { value: data, actors } = capturedGroundSeed(
        { references: b.references, manager: b.manager, maps: physical.maps, ground: physical.ground },
        ground,
        population,
      ),
      mapId = own(raw, b.map, 'id') as string,
      width = own(raw, b.map, 'width') as number,
      height = own(raw, b.map, 'height') as number
    check(
      Number.isSafeInteger(width) &&
        Number.isSafeInteger(height) &&
        width > 0 &&
        height > 0 &&
        width <= 0x1ffffff &&
        height <= 0x1ffffff,
      'actual Native next-tile map dimensions required',
    )
    const byKey = new Map<string, (typeof data.rows)[number]>(),
      off = new Map(script.values.off),
      offInstalled = new Map<string, boolean>()
    let source: (typeof data.rows)[number] | undefined
    for (const row of data.rows) {
      if (!row.active || row.pose?.mapId !== mapId) continue
      check(row.raw, 'actual Native next-tile Ground facts required')
      byKey.set(row.key, row)
      const actor = row.actorIndex === null ? null : live(actors[row.actorIndex]!)
      if (actor === b.actor) source = row
      let candidateOff: boolean | undefined
      if (actor) {
        const id = own(raw, actor, 'id') as string,
          path = own(raw, actor, 'sourcePath') as string
        candidateOff = actor === b.player && off.has(id) ? off.get(id) : off.get(path)
        if (actor === b.player && off.has(id) && off.has(path))
          check(off.get(id) === off.get(path), 'PC next-tile Off aliases differ')
      }
      offInstalled.set(row.key, candidateOff === undefined || candidateOff === ((row.raw.effectiveBaseFlags & 2) !== 0))
    }
    check(source && source.pose, 'actual Native next-tile mover missing')
    const sourceHandle = source.handle,
      sourceLocation = Object.freeze({ low: source.pose.location[1], high: source.pose.location[0] }),
      buckets = new Map(
        data.loaded
          .filter(row => row.tile.mapId === mapId)
          .map(row => [row.tile.location[0] + ',' + row.tile.location[1], row.keys]),
      )
    const assert = (rewound = false) => {
      check(!disposed, 'Native next-tile image disposed')
      assertAmbient()
      assertAuthorityRawPlanningData(raw)
      n.assertAuthorityOriginalAttackNativePlanningWorldServices(
        native,
        capture,
        draft,
        rewound ? 'outer-undo' : 'pre-motion',
      )
      assertAuthoritySourceGroundPlanningImage(physical.ground, ground, population)
      if (rewound) metadataEngine.call(b.engine, script.proof, draft)
      else assertEngine.call(b.engine, script.proof, draft)
      if (rewound) assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(artwork, aid, native, capture, draft)
      else assertAuthorityOriginalCurrentAidAttackPlanningState(artwork, aid, native, capture, draft, 'pre-motion')
    }
    assert()
    return planningReceipt(
      {
        assert,
        review: assert,
        dispose,
        search() {
          return fail('next-tile membership cannot search or approve combat inputs')
        },
        bindGroundRewind() {
          fail('next-tile membership cannot bind Ground writes')
        },
        rewind() {
          assert(true)
        },
      },
      undefined,
      {
        nextTile: true,
        editor: services.editor,
        ground: new WeakRef(physical.ground),
        draft: new WeakRef(draft),
        query: (low, high, mask) => {
          check(
            !disposed &&
              (mask === 0x18000 || mask === 0x20000) &&
              low >= 0 &&
              high >= 0 &&
              low < height * 64 &&
              high < width * 64,
            'actual next-tile query mask/bounds required',
          )
          check(
            data.coverage.some(
              row =>
                row.mapId === mapId &&
                row.sector[0] === Math.floor(high / 64) &&
                row.sector[1] === Math.floor(low / 64),
            ),
            'Native next-tile query reaches unloaded Source sector',
          )
          const result = []
          for (const key of buckets.get(high + ',' + low) ?? []) {
            const row = byKey.get(key)
            check(row && row.raw, 'Native next-tile loaded key missing')
            if (((1 << row.typeId) & mask) === 0) continue
            check(offInstalled.get(key) === true, 'Native next-tile candidate Off requires installed spatial state')
            if ((row.raw.effectiveBaseFlags & services.queryExclusionMask) === 0) result.push(row.handle)
          }
          return Object.freeze(result)
        },
        read: () => fail('next-tile membership grants no interpreted artwork facts'),
        reviewScenery: (handle, at) => {
          check(
            handle[0] === sourceHandle.low &&
              handle[1] === sourceHandle.high &&
              at[0] === sourceLocation.low &&
              at[1] === sourceLocation.high,
            'Native next-tile Source handle/LOCATION changed',
          )
          assert()
        },
        sceneryStep: (at, direction) =>
          originalSpellLocationInDirection(at, direction, {
            mode: 'isometric',
            origin: { x: 0n, y: 0n },
            limits: { x: BigInt(height) * 64n, y: BigInt(width) * 64n },
            zoom: 1,
          }),
      },
    )
  } catch (error) {
    try {
      dispose()
    } catch (e) {
      throw new AggregateError([error, e], 'Native next-tile capture and cleanup failed')
    }
    throw error
  }
}
function captureNativeGeometryImage(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  kind: 'scenery' | 'collision' | 'movement',
): AuthorityOriginalNpcPlanningReservation {
  const n = attackRoutes(),
    b = n.readAuthorityOriginalAttackNativeBindings(native)
  check(
    n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual active Native scenery capture required',
  )
  const services = n.readAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft),
    physical = readAuthorityOriginalSourceAttackNativeOwners(b.world, native),
    aid = live(services.currentAid),
    editor = live(services.editor),
    raw = createAuthorityRawPlanningData(),
    cleanups: (() => void)[] = [() => disposeAuthorityRawPlanningData(raw)]
  let disposed = false
  const dispose = () => {
    if (disposed) return
    disposed = true
    const errors: unknown[] = []
    for (let i = cleanups.length - 1; i >= 0; i--)
      try {
        cleanups[i]!()
      } catch (e) {
        errors.push(e)
      }
    cleanups.length = 0
    if (errors.length) throw new AggregateError(errors, 'Native scenery image cleanup failed')
  }
  try {
    assertAmbient()
    check(services.queryExclusionMask === 3, 'actual normal-game query policy required')
    reviewPopulation.call(b.references)
    reviewGround.call(physical.ground)
    const script = captureEngine.call(b.engine, draft)
    cleanups.push(() => releaseEngine.call(b.engine, script.proof))
    check(
      !script.values.pendingTravel && !script.values.pendingRegistration,
      'Native geometry cannot mix travel or registration',
    )
    const editorData =
      kind !== 'scenery'
        ? captureAuthorityEditorNpcPlanningSupplement(editor, {
            manager: b.manager,
            map: b.map,
            player: b.player,
            scripts: b.scripts,
            references: b.references,
            resources: b.resources,
            doors: physical.doors,
            sources: services.sources,
          })
        : null
    if (editorData) cleanups.push(() => editorData.dispose())
    const doors = kind !== 'scenery' ? captureOriginalPortalPlanningSupplement(physical.doors, b.map, draft) : null
    if (doors) cleanups.push(() => doors.dispose())
    const population = captureAuthorityRuntimeReferencePlanningPopulation(b.references)
    cleanups.push(() => disposeAuthorityRuntimeReferencePlanningPopulation(b.references, population))
    const artwork = captureAuthorityOriginalCurrentAidAttackPlanningState(aid, native, capture, draft)
    cleanups.push(() => artwork.dispose())
    const ground = captureAuthoritySourceGroundPlanningImageForAttack(
      physical.ground,
      population,
      native,
      capture,
      artwork,
      draft,
    )
    cleanups.push(() => disposeAuthoritySourceGroundPlanningImage(physical.ground, ground))
    const { value: data, actors } = capturedGroundSeed(
        { references: b.references, manager: b.manager, maps: physical.maps, ground: physical.ground },
        ground,
        population,
      ),
      mapId = own(raw, b.map, 'id') as string,
      width = own(raw, b.map, 'width') as number,
      height = own(raw, b.map, 'height') as number
    check(
      Number.isSafeInteger(width) &&
        Number.isSafeInteger(height) &&
        width > 0 &&
        height > 0 &&
        width <= 0x1ffffff &&
        height <= 0x1ffffff,
      'actual Native scenery map dimensions required',
    )
    const facts = new Map<string, AuthorityOriginalAttackCollisionFact>(),
      byKey = new Map<string, (typeof data.rows)[number]>(),
      off = new Map(script.values.off),
      offInstalled = new Map<string, boolean>(),
      lifeRows = new Map<string, (typeof data.rows)[number]>(),
      permissionRows = new Map<string, (typeof data.rows)[number]>(),
      lives = new Map<string, ReturnType<typeof captureAuthorityResourceCollisionLife>>(),
      editorActors = new Map<object, number>(),
      doorActors = new Map<object, number>(),
      editorForHandle = new Map<string, number>(),
      doorForHandle = new Map<string, number>(),
      spellReached = new Set<number>(),
      portalReached = new Set<number>()
    if (editorData)
      for (let i = 0; i < editorData.rows.length; i++) editorActors.set(live(editorData.rows[i]!.actor), i)
    if (doors) for (let i = 0; i < doors.rows.length; i++) doorActors.set(live(doors.rows[i]!.actor), i)
    let source: (typeof data.rows)[number] | undefined
    for (const row of data.rows) {
      if (!row.active || row.pose?.mapId !== mapId) continue
      check(row.raw && row.recordedScreenOffset, 'active Native scenery Ground row lacks facts')
      byKey.set(row.key, row)
      const actor = row.actorIndex === null ? null : live(actors[row.actorIndex]!),
        base = row.raw,
        handle = row.handle.low + ':' + row.handle.high
      if (actor === b.actor) source = row
      let candidateOff: boolean | undefined
      if (actor) {
        const id = own(raw, actor, 'id') as string,
          path = own(raw, actor, 'sourcePath') as string
        candidateOff = actor === b.player && off.has(id) ? off.get(id) : off.get(path)
        if (actor === b.player && off.has(id) && off.has(path))
          check(off.get(id) === off.get(path), 'PC geometry Off aliases differ')
      }
      offInstalled.set(row.key, candidateOff === undefined || candidateOff === ((base.effectiveBaseFlags & 2) !== 0))
      const ei = actor ? editorActors.get(actor) : undefined,
        di = actor ? doorActors.get(actor) : undefined,
        door = di === undefined ? null : doors!.rows[di]!,
        sourceRow = ei === undefined ? null : editorData!.rows[ei]!
      let currentArt = base.visualRawAid
      // Excluded Destroyed/Off rows must not demand interpreted ART or Portal
      // controller state;4407C0 filters them before a caller reads CURRENT_AID.
      if ((row.typeId === 0 || row.typeId === 1) && (base.effectiveBaseFlags & services.queryExclusionMask) === 0) {
        check(
          samePoint(base.baseOffset, row.recordedScreenOffset),
          'Native Wall/Portal offset differs from loaded order',
        )
        if (actor) {
          const visual = own(raw, actor, 'visual')
          check(
            visual && field(raw, visual, 'getCurrent') === visualCurrent,
            'Native Wall/Portal Visual reader changed',
          )
        }
        if (door?.available) {
          check(door.rawId !== null && door.rawId === currentArt, 'Native Portal controller/current word differs')
          currentArt = door.currentAid ?? door.rawId
        }
        const order = originalGroundObjectOrderKey({
            id: row.key,
            type: row.typeId,
            baseFlags: base.effectiveBaseFlags,
            screenOffset: base.baseOffset,
            currentArtId: currentArt,
          }),
          signature = '[' + row.typeId + ',' + (base.effectiveBaseFlags & 4) + ',0,' + order[0] + ',' + order[1] + ']'
        check(signature === row.ordering, 'Native Wall/Portal current AID order differs from loaded links')
      }
      if (ei !== undefined) editorForHandle.set(handle, ei)
      if (di !== undefined && door?.available) doorForHandle.set(handle, di)
      if (kind === 'movement' && (row.typeId === 15 || row.typeId === 16)) lifeRows.set(handle, row)
      if (kind === 'movement' && row.typeId === 1) permissionRows.set(handle, row)
      if (kind !== 'scenery' || row.typeId === 0 || row.typeId === 1)
        facts.set(
          handle,
          Object.freeze({
            type: row.typeId,
            currentArt,
            flags: door?.available
              ? ((base.effectiveBaseFlags | (door.setFlags ?? 0)) & ~(door.clearFlags ?? 0)) >>> 0
              : base.effectiveBaseFlags,
            spellFlags: base.spellFlags.available ? base.spellFlags.value : (sourceRow?.spellFallback ?? null),
            portalOpen:
              row.typeId === 1
                ? door?.available && door.open !== null
                  ? door.open
                  : originalNpcPlanningWindowOpen(currentArt)
                : null,
            location: Object.freeze({ low: row.pose.location[1], high: row.pose.location[0] }),
          }),
        )
    }
    check(source && source.pose, 'actual Native scenery mover missing from captured Ground')
    const sourceHandle = source.handle,
      sourceLocation = Object.freeze({ low: source.pose.location[1], high: source.pose.location[0] }),
      buckets = new Map(
        data.loaded
          .filter(row => row.tile.mapId === mapId)
          .map(row => [row.tile.location[0] + ',' + row.tile.location[1], row.keys]),
      )
    const assert = (rewound = false) => {
      check(!disposed, 'Native scenery image disposed')
      assertAmbient()
      assertAuthorityRawPlanningData(raw)
      n.assertAuthorityOriginalAttackNativePlanningWorldServices(
        native,
        capture,
        draft,
        rewound ? 'outer-undo' : 'pre-motion',
      )
      assertAuthoritySourceGroundPlanningImage(physical.ground, ground, population)
      if (rewound) metadataEngine.call(b.engine, script.proof, draft)
      else assertEngine.call(b.engine, script.proof, draft)
      if (editorData) assertAuthorityEditorNpcPlanningSupplement(editorData)
      if (doors) assertOriginalPortalPlanningSupplement(doors)
      for (const life of lives.values()) assertAuthorityResourceCollisionLife(life.proof, b.resources, draft)
      if (rewound) assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(artwork, aid, native, capture, draft)
      else assertAuthorityOriginalCurrentAidAttackPlanningState(artwork, aid, native, capture, draft, 'pre-motion')
    }
    const review = (rewound = false) => {
      assert(rewound)
      if (spellReached.size) {
        check(editorData, 'actual collision Editor proof required')
        reviewAuthorityEditorNpcPlanningSupplement(editorData, [...spellReached])
      }
      if (portalReached.size) {
        check(doors, 'actual collision Portal proof required')
        reviewOriginalPortalPlanningSupplement(doors, [...portalReached])
      }
      for (const life of lives.values()) reviewAuthorityResourceCollisionLife(life.proof, b.resources, draft)
      if (spellReached.size || portalReached.size || lives.size) assert(rewound)
    }
    assert()
    return planningReceipt(
      {
        assert,
        review,
        dispose,
        search() {
          return fail('geometry image cannot search or approve combat inputs')
        },
        bindGroundRewind() {
          fail('scenery read cannot bind physical Ground writes')
        },
        rewind() {
          assert(true)
        },
      },
      undefined,
      {
        ...(kind === 'movement'
          ? {
              nextTile: true as const,
              useRead: (low: number, high: number, rotation: number) => {
                const row = permissionRows.get(low + ':' + high)
                check(
                  row &&
                    row.actorIndex !== null &&
                    row.raw?.portalFlags.available &&
                    offInstalled.get(row.key) === true &&
                    (row.raw.effectiveBaseFlags & services.queryExclusionMask) === 0,
                  'actual loaded Use Portal allocation required',
                )
                return nativePortalOperation(
                  native,
                  capture,
                  draft,
                  {
                    map: b.map,
                    doors: physical.doors,
                    scripts: b.scripts,
                    ownership: b.ownership,
                    social: live(services.social),
                  },
                  b.actor,
                  b.player,
                  live(actors[row.actorIndex]!),
                  rotation,
                  () => review(),
                  'use',
                )
              },
              permissionRead: (low: number, high: number, rotation: number) => {
                const row = permissionRows.get(low + ':' + high)
                check(
                  row &&
                    row.actorIndex !== null &&
                    row.raw?.portalFlags.available &&
                    offInstalled.get(row.key) === true &&
                    (row.raw.effectiveBaseFlags & services.queryExclusionMask) === 0,
                  'actual loaded Portal allocation required',
                )
                return nativePortalOperation(
                  native,
                  capture,
                  draft,
                  {
                    map: b.map,
                    doors: physical.doors,
                    scripts: b.scripts,
                    ownership: b.ownership,
                    social: live(services.social),
                  },
                  b.actor,
                  b.player,
                  live(actors[row.actorIndex]!),
                  rotation,
                  () => review(),
                )
              },
              movementLifeRead: (low: number, high: number) => {
                check(
                  n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
                  'actual active movement life invocation required',
                )
                assert()
                const key = low + ':' + high,
                  row = lifeRows.get(key)
                check(
                  row &&
                    row.actorIndex !== null &&
                    row.raw &&
                    offInstalled.get(row.key) === true &&
                    (row.raw.effectiveBaseFlags & services.queryExclusionMask) === 0,
                  'actual queried live-map creature allocation required',
                )
                let value = lives.get(key)
                if (!value) {
                  value = captureAuthorityResourceCollisionLife(b.resources, draft, live(actors[row.actorIndex]!))
                  const retained = value
                  cleanups.push(() => discardAuthorityResourceCollisionLife(retained.proof, b.resources))
                  lives.set(key, value)
                }
                assert()
                return value.dead
              },
            }
          : {}),
        editor: services.editor,
        ground: new WeakRef(physical.ground),
        draft: new WeakRef(draft),
        query: (low, high, mask) => {
          check(
            !disposed &&
              (mask === 1 ||
                mask === 2 ||
                (kind !== 'scenery' && (mask === 3 || mask === 0x3801f)) ||
                (kind === 'movement' && (mask === 0x18000 || mask === 0x20000))) &&
              low >= 0 &&
              high >= 0 &&
              low < height * 64 &&
              high < width * 64,
            'Native geometry query outside actual map',
          )
          check(
            data.coverage.some(
              row =>
                row.mapId === mapId &&
                row.sector[0] === Math.floor(high / 64) &&
                row.sector[1] === Math.floor(low / 64),
            ),
            'Native geometry query reaches unloaded Source sector',
          )
          const result = []
          for (const key of buckets.get(high + ',' + low) ?? []) {
            const row = byKey.get(key)
            check(row && row.raw, 'Native geometry loaded key missing')
            if (((1 << row.typeId) & mask) === 0) continue
            check(offInstalled.get(key) === true, 'Native query candidate Off requires installed spatial state')
            if ((row.raw.effectiveBaseFlags & services.queryExclusionMask) === 0) result.push(row.handle)
          }
          return Object.freeze(result)
        },
        ...(kind !== 'scenery'
          ? {
              collisionRead: (low: number, high: number, facet: 'base' | 'flags' | 'spell' | 'portal') => {
                check(!disposed, 'Native collision image disposed')
                const key = low + ':' + high,
                  fact = facts.get(key)
                check(fact, 'Native collision handle outside actual map')
                if (facet === 'spell') {
                  check(fact.spellFlags !== null, 'actual Wall Spell flags unavailable')
                  const ei = editorForHandle.get(key)
                  if (ei !== undefined) spellReached.add(ei)
                }
                if (facet === 'portal') {
                  check(fact.portalOpen !== null, 'actual Portal open state unavailable')
                  const di = doorForHandle.get(key)
                  if (di !== undefined) portalReached.add(di)
                }
                return fact
              },
            }
          : {}),
        read: (low, high) => {
          check(!disposed, 'Native scenery image disposed')
          const fact = facts.get(low + ':' + high)
          check(fact, 'Native scenery handle outside Wall/Portal projection')
          return fact
        },
        reviewScenery: (handle, at) => {
          check(
            handle[0] === sourceHandle.low &&
              handle[1] === sourceHandle.high &&
              at[0] === sourceLocation.low &&
              at[1] === sourceLocation.high,
            'Native scenery Source handle/LOCATION changed',
          )
          review()
        },
        sceneryStep: (at, direction) =>
          originalSpellLocationInDirection(at, direction, {
            mode: 'isometric',
            origin: { x: 0n, y: 0n },
            limits: { x: BigInt(height) * 64n, y: BigInt(width) * 64n },
            zoom: 1,
          }),
      },
    )
  } catch (error) {
    try {
      dispose()
    } catch (e) {
      throw new AggregateError([error, e], 'Native scenery capture and cleanup failed')
    }
    throw error
  }
}
function materialize(
  role: PlanningRole,
  o: PlanningOptions,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  assertAmbient()
  const cleanups: (() => void)[] = [],
    retainCleanup = (cleanup: () => void) => {
      push.call(cleanups, cleanup)
    },
    raw = createAuthorityRawPlanningData()
  retainCleanup(() => disposeAuthorityRawPlanningData(raw))
  let disposed = false,
    stage = 'Server roles'
  const dispose = () => {
    if (disposed) return
    disposed = true
    const errors: unknown[] = []
    for (let i = cleanups.length - 1; i >= 0; i--)
      try {
        cleanups[i]!()
      } catch (error) {
        errors.push(error)
      }
    cleanups.length = 0
    if (errors.length) throw new AggregateError(errors, 'NPC planning reservation cleanup failed')
  }
  try {
    // Match World's existing late Server bridge: importing Server eagerly
    // here would enter its World.prototype captures before World initializes.
    const {
      captureAuthorityServerNpcPlanningServices,
      readAuthorityServerNpcPlanningServices,
      assertAuthorityServerNpcPlanningServices,
      disposeAuthorityServerNpcPlanningServices,
    } = require('./AuthorityServer') as typeof import('./AuthorityServer')
    const run = role.kind === 'run' ? role : null,
      attack = role.kind === 'attack' ? role : null,
      pcRole = role.kind === 'pc' ? role : null,
      services = run ? captureAuthorityServerNpcPlanningServices(run.server, run.route, run.options) : null
    if (pcRole)
      retainCleanup(() => pcPlanningRoutes().disposeAuthorityServerPcPlanningServices(pcRole.server, pcRole.services))
    if (run && services) retainCleanup(() => disposeAuthorityServerNpcPlanningServices(run.server, services))
    const owners =
        run && services
          ? readAuthorityServerNpcPlanningServices(run.server, services, run.route, run.options)
          : pcRole
            ? pcRole.owners
            : attack!.owners,
      worldOwners = run
        ? readAuthorityOriginalNpcPlanningOwners(o.world, run.options)
        : pcRole
          ? pcRole.worldOwners
          : attack!.worldOwners,
      npc = run
        ? live((owners as import('./AuthorityServer').AuthorityServerNpcPlanningServiceOwners).npcMotion)
        : null,
      pc = live(owners.pcMotion),
      aid = live(owners.currentAid)
    check(
      worldOwners.pcMotion === pc && worldOwners.currentAid === aid && (!run || npc === run.options.motion),
      'Server/World motion roles differ',
    )
    check(worldOwners.pcInputs, 'actual PC motion input owner required')
    const engine = own(raw, o.scripts, 'engine') as ScriptEngine,
      script = captureEngine.call(engine, draft)
    retainCleanup(() => releaseEngine.call(engine, script.proof))
    check(
      !script.values.pendingTravel && !script.values.pendingRegistration,
      'planning cannot mix travel or allocation registration',
    )
    stage = 'reference population'
    let population = captureAuthorityRuntimeReferencePlanningPopulation(o.references),
      referenceRewind: AuthorityRuntimeReferencePlanningRewind | undefined
    retainCleanup(() => {
      if (referenceRewind) disposeAuthorityRuntimeReferencePlanningRewind(o.references, referenceRewind)
      disposeAuthorityRuntimeReferencePlanningPopulation(o.references, population)
    })
    const nativeAidEarly = attack
      ? captureAuthorityOriginalCurrentAidAttackPlanningState(aid, attack.native, attack.capture, draft)
      : null
    if (nativeAidEarly) retainCleanup(() => nativeAidEarly.dispose())
    const pcAidEarly = pcRole ? captureAuthorityOriginalCurrentAidPcPlanningState(aid, o.world, o.player, draft) : null
    if (pcAidEarly) retainCleanup(() => pcAidEarly.dispose())
    stage = 'Ground rows'
    let ground =
        attack && nativeAidEarly
          ? captureAuthoritySourceGroundPlanningImageForAttack(
              o.ground,
              population,
              attack.native,
              attack.capture,
              nativeAidEarly,
              draft,
            )
          : pcRole && pcAidEarly
            ? captureAuthoritySourceGroundPlanningImageForPc(
                o.ground,
                population,
                pcRole.server,
                pcRole.services,
                o.world,
                o.player,
                pcAidEarly,
                draft,
              )
            : captureAuthoritySourceGroundPlanningImageForNpc(o.ground, population),
      groundRewind: AuthoritySourceGroundPlanningRewind | undefined,
      groundRebased = false
    retainCleanup(() => {
      if (groundRewind) disposeAuthoritySourceGroundPlanningRewind(o.ground, groundRewind)
      disposeAuthoritySourceGroundPlanningImage(o.ground, ground)
    })
    stage = 'NPC motion'
    const { value: groundData, actors } = capturedGroundSeed(o, ground, population),
      npcState =
        run && npc
          ? captureAuthorityOriginalNpcMotionPlanningState(
              npc,
              {
                manager: o.manager,
                map: o.map,
                player: o.player,
                actor: o.actor,
                scripts: o.scripts,
                resources: o.resources,
                references: o.references,
                inputs: run.options.inputs,
              },
              draft,
            )
          : null
    if (npcState) retainCleanup(() => npcState.dispose())
    stage = 'PC motion'
    const pcState = captureAuthorityOriginalPcMotionPlanningState(
      pc,
      {
        manager: o.manager,
        map: o.map,
        player: o.player,
        scripts: o.scripts,
        resources: o.resources,
        references: o.references,
        currentAid: aid,
        inputs: worldOwners.pcInputs,
      },
      draft,
    )
    retainCleanup(() => pcState.dispose())
    stage = 'current artwork'
    const aidState =
      nativeAidEarly ??
      pcAidEarly ??
      captureAuthorityOriginalCurrentAidPlanningState(
        aid,
        {
          manager: o.manager,
          map: o.map,
          player: o.player,
          scripts: o.scripts,
          resources: o.resources,
          content: worldOwners.currentAidContent,
        },
        draft,
      )
    if (!nativeAidEarly && !pcAidEarly) retainCleanup(() => aidState.dispose())
    stage = 'AI offsets'
    const aiRow = owners.ais.find(row => row.mapId === o.map.id)
    check(aiRow, 'selected map lacks genuine Server AI association')
    const mapActorIndices = groundData.rows
        .filter(row => row.active && row.pose?.mapId === o.map.id && row.actorIndex !== null)
        .map(row => row.actorIndex!),
      mapActors = mapActorIndices.map(index => actors[index]!),
      ai = aiRow.owner ? live(aiRow.owner) : null,
      aiState = ai ? captureAuthorityAiPlanningOffsets(ai, o.map, mapActors) : null
    if (aiState) retainCleanup(() => aiState.dispose())
    stage = 'Editor script facts'
    const editor = captureAuthorityEditorNpcPlanningSupplement(
      run
        ? readAuthorityOriginalNpcRouteEditor(o.world, run.options)
        : pcRole
          ? live(pcRole.owners.editor)
          : live(attack!.owners.editor),
      {
        manager: o.manager,
        map: o.map,
        player: o.player,
        scripts: o.scripts,
        references: o.references,
        resources: o.resources,
        doors: o.doors,
        sources: o.sources,
      },
    )
    retainCleanup(() => editor.dispose())
    stage = 'Door state'
    const doors = captureOriginalPortalPlanningSupplement(o.doors, o.map, draft)
    retainCleanup(() => doors.dispose())
    const currentLockFlags = new Map<AuthorityEntity, number>()
    for (const row of doors.lockRows) {
      const actor = live(row.actor)
      currentLockFlags.set(actor, row.flags)
    }
    const lifeActors: AuthorityEntity[] = [],
      lifeIndices = new Map<number, number>()
    for (const row of groundData.rows)
      if (
        row.active &&
        row.pose?.mapId === o.map.id &&
        (row.typeId === 15 || row.typeId === 16) &&
        row.actorIndex !== null
      ) {
        lifeIndices.set(row.actorIndex, lifeActors.length)
        lifeActors.push(live(actors[row.actorIndex]!))
      }
    stage = 'canonical resources'
    const life = captureAuthorityResourcePlanningLife(o.resources, draft, lifeActors)
    retainCleanup(() => discardAuthorityResourcePlanningLife(life.proof, o.resources))
    assertAmbient()
    stage = 'party leader'
    const socialBindings = { map: o.map, player: o.player, catalog: o.catalog, engine },
      id = own(raw, o.actor, 'sourcePath') as string
    // Request planning precedes433C80's Social admission. Enroll the actual
    // PC-leader operand before retaining its passive party proof, so that
    // later reads share this same genuine candidate rather than replacing it.
    // Selected animation callbacks keep their existing lazy enrollment.
    if (
      attack &&
      attackRoutes().readAuthorityOriginalAttackNativePlanningOrigin(attack.native, attack.capture, draft) === 'request'
    )
      readLeader.call(o.social, id, draft)
    let social = pcRole ? null : captureOriginalSocialPlanningLeader(o.social, socialBindings, draft, id)
    retainCleanup(() => {
      if (social) disposeOriginalSocialPlanningLeader(o.social, social)
    })
    assertAmbient()
    const leader = social
      ? readOriginalSocialPlanningLeader(o.social, social, draft)
      : Object.freeze({ candidatePcLeaderId: null, committedPcLeaderId: null })
    check(
      leader.candidatePcLeaderId === leader.committedPcLeaderId,
      'pending party topology has no admitted route prefix',
    )
    stage = 'scalar projection'
    const offsets = new Map<number, readonly [number, number] | null>(),
      words = new Map<number, number>(),
      editorIndices = new Map<number, number>(),
      doorIndices = new Map<number, number>(),
      actorIndices = new Map<object, number>(),
      aiWords = new Set<number>(),
      off = new Map(script.values.off),
      bound = new Set(script.values.boundAttachmentIds)
    for (let index = 0; index < actors.length; index++) {
      const actor = live(actors[index]!)
      actorIndices.set(actor, index)
      own(raw, actor, 'id')
      own(raw, actor, 'sourcePath')
    }
    const project = (
      row: { actor: WeakRef<AuthorityEntity>; offset: readonly [number, number] | null; currentAid: number | null },
      override = false,
    ) => {
      const index = actorIndices.get(live(row.actor))
      check(index !== undefined, 'motion supplement has no Ground allocation')
      if (row.offset !== null && (override || !offsets.has(index))) offsets.set(index, row.offset)
      if (row.currentAid !== null) {
        check(!aiWords.has(index), 'AI pose projection overlaps a Native current-word owner')
        words.set(index, row.currentAid)
      }
    }
    if (aiState)
      for (const row of aiState.rows) {
        project(row)
        if (row.currentAid !== null) aiWords.add(actorIndices.get(live(row.actor))!)
      }
    project(pcState.row, true)
    if (npcState) project(npcState.row, true)
    for (const row of aidState.rows) project(row)
    const nativeAid =
      aidState.profile === 'original-current-aid-attack-planning-state-v1' ||
      aidState.profile === 'original-current-aid-pc-planning-state-v1'
        ? aidState
        : null
    if (nativeAid?.selected) project(nativeAid.selected, true)
    for (let index = 0; index < editor.rows.length; index++) {
      const actorIndex = actorIndices.get(live(editor.rows[index]!.actor))
      check(actorIndex !== undefined, 'Editor supplement has no current Ground allocation')
      editorIndices.set(actorIndex, index)
    }
    for (let index = 0; index < doors.rows.length; index++) {
      const actorIndex = actorIndices.get(live(doors.rows[index]!.actor))
      check(actorIndex !== undefined, 'Door supplement has no current Ground allocation')
      doorIndices.set(actorIndex, index)
    }
    const selected = groundData.rows.filter(row => row.active && row.pose?.mapId === o.map.id),
      indices = new Map<string, number>(),
      portalIds = new Map<number, string>(),
      rows: OriginalNpcPlanningRow[] = [],
      rayFacts: AuthorityOriginalAttackRayFact[] = [],
      editorForRow: number[] = [],
      doorForRow: number[] = []
    let pcLeader: OriginalNpcPlanningData['pcLeader'] = null,
      raySource: Readonly<{ low: number; high: number }> | null = null,
      rayTarget: Readonly<{ low: number; high: number }> | null = null
    for (const row of selected) {
      const index = rows.length,
        base = row.raw
      check(base && row.pose && row.recordedScreenOffset, 'active Ground row lacks captured facts')
      indices.set(row.key, index)
      const actor = row.actorIndex === null ? null : live(actors[row.actorIndex]!),
        editorIndex = row.actorIndex === null ? undefined : editorIndices.get(row.actorIndex),
        doorIndex = row.actorIndex === null ? undefined : doorIndices.get(row.actorIndex),
        source = editorIndex === undefined ? null : editor.rows[editorIndex]!,
        door = doorIndex === undefined ? null : doors.rows[doorIndex]!,
        offset = row.actorIndex === null ? base.baseOffset : (offsets.get(row.actorIndex) ?? base.baseOffset)
      check(samePoint(offset, row.recordedScreenOffset), 'authoritative motion/AI offset differs from linked order')
      let currentArt = row.actorIndex === null ? base.visualRawAid : (words.get(row.actorIndex) ?? base.visualRawAid)
      if (actor && (row.typeId === 0 || row.typeId === 1)) {
        const visual = own(raw, actor, 'visual')
        check(
          visual && field(raw, visual, 'getCurrent') === visualCurrent,
          'Wall/Portal requires canonical DATA Visual current reader',
        )
        if (door?.available) {
          check(door.rawId !== null && door.rawId === currentArt, 'Door/Visual current words differ')
          currentArt = door.currentAid ?? door.rawId
        }
      }
      const orderKey = originalGroundObjectOrderKey({
          id: row.key,
          type: row.typeId,
          baseFlags: base.effectiveBaseFlags,
          screenOffset: offset,
          currentArtId: currentArt,
          ...(base.sceneryFlags.available ? { sceneryFlags: base.sceneryFlags.value } : {}),
        }),
        ordering =
          '[' +
          row.typeId +
          ',' +
          (base.effectiveBaseFlags & 4) +
          ',' +
          (row.typeId === 3 && (base.effectiveBaseFlags & 4) !== 0 && base.sceneryFlags.available
            ? base.sceneryFlags.value & 0x200
            : 0) +
          ',' +
          orderKey[0] +
          ',' +
          orderKey[1] +
          ']'
      check(ordering === row.ordering, 'actual current word/offset differs from recorded linked ordering')
      let flags = door?.available
        ? ((base.effectiveBaseFlags | (door.setFlags ?? 0)) & ~(door.clearFlags ?? 0)) >>> 0
        : base.effectiveBaseFlags
      if (actor === o.actor) raySource = row.handle
      if (actor === (attack ? attack.target : o.player)) rayTarget = row.handle
      if (actor) {
        const sourcePath = own(raw, actor, 'sourcePath') as string,
          actorId = own(raw, actor, 'id') as string,
          candidate = off.has(actorId) && actor === o.player ? off.get(actorId) : off.get(sourcePath)
        if (candidate !== undefined) flags = (candidate ? flags | 2 : flags & ~2) >>> 0
        if (actor === o.player && off.has(actorId) && off.has(sourcePath))
          check(off.get(actorId) === off.get(sourcePath), 'PC Off aliases differ')
        if (
          leader.candidatePcLeaderId !== null &&
          (leader.candidatePcLeaderId === actorId || leader.candidatePcLeaderId === sourcePath)
        ) {
          check(actor === o.player, 'only actual controlled PC leader admitted')
          pcLeader = row.handle
        }
        portalIds.set(index, sourcePath + '#3')
      }
      // A live Window has Portal flags and an original Unlock slot, but no
      // interactive Door controller. Its actual CURRENT_AID supplies open state.
      const portalOpen =
          door?.available && door.open !== null
            ? door.open
            : row.typeId === 1
              ? originalNpcPlanningWindowOpen(currentArt)
              : null,
        resourceIndex = row.actorIndex === null ? undefined : lifeIndices.get(row.actorIndex),
        resource = resourceIndex === undefined ? undefined : life.rows[resourceIndex],
        bootstrap = source?.sceneryBootstrap,
        empty =
          bootstrap &&
          base.sceneryFlags.available &&
          (bootstrap.flags & 0x10) === 0 &&
          (base.sceneryFlags.value & 0x10) === 0 &&
          bootstrap.fore.length === 7 &&
          bootstrap.back.length === 7 &&
          bootstrap.underlay.length === 4 &&
          [...bootstrap.fore, ...bootstrap.back, ...bootstrap.underlay].every(word => word === 0xffffffff)
      rows.push(
        Object.freeze({
          handle: row.handle,
          type: row.typeId,
          baseFlags: flags,
          currentArt,
          spellFlags:
            nativeAid?.selected && actor === live(nativeAid.selected.actor)
              ? nativeAid.selected.spellFlags
              : base.spellFlags.available
                ? base.spellFlags.value
                : (source?.spellFallback ?? null),
          dead: resource && resource.status !== 'unavailable' ? resource.life === 'dead' : null,
          portal:
            row.typeId === 1 && portalOpen !== null && base.portalFlags.available && actor
              ? Object.freeze({
                  flags: currentLockFlags.get(actor) ?? base.portalFlags.value,
                  open: portalOpen,
                  unlock:
                    bound.has(portalIds.get(index)!) || source?.portalUnlock === 'bound'
                      ? 'bound'
                      : (source?.portalUnlock ?? 'unavailable'),
                })
              : null,
          sceneryGoals: empty ? 'empty' : bootstrap ? 'unsupported' : 'unavailable',
        }),
      )
      const fact = rows[index]!
      rayFacts.push(
        Object.freeze({
          type: fact.type,
          flags: fact.baseFlags,
          currentArt: fact.currentArt,
          spellFlags: fact.spellFlags,
          dead: fact.dead,
          portalOpen,
          location: Object.freeze({ low: row.pose.location[1], high: row.pose.location[0] }),
          offset: Object.freeze([offset[0], offset[1]]) as readonly [number, number],
          offInstalled: ((flags ^ base.effectiveBaseFlags) & 2) === 0,
        }),
      )
      editorForRow.push(editorIndex ?? -1)
      doorForRow.push(doorIndex ?? -1)
    }
    check(leader.candidatePcLeaderId === null || pcLeader !== null, 'PC leader has no active allocation')
    const mapId = own(raw, o.map, 'id') as string,
      width = own(raw, o.map, 'width') as number,
      height = own(raw, o.map, 'height') as number
    check(
      typeof width === 'number' &&
        Number.isSafeInteger(width) &&
        width > 0 &&
        width <= 0x1ffffff &&
        typeof height === 'number' &&
        Number.isSafeInteger(height) &&
        height > 0 &&
        height <= 0x1ffffff,
      'native map dimensions must be positive bounded integer DATA',
    )
    const rayBuckets = new Map(
      groundData.loaded
        .filter(row => row.tile.mapId === mapId)
        .map(row => [
          row.tile.location[0] + ',' + row.tile.location[1],
          row.keys.map(key => {
            const index = indices.get(key)
            check(index !== undefined, 'ray loaded key has no active image row')
            return index
          }),
        ]),
    )
    const rayHandles = new Map(rows.map((row, index) => [row.handle.low + ':' + row.handle.high, index])),
      raySpellRows = new Set<number>(),
      rayPortalRows = new Set<number>()
    const pcFact = (target: Readonly<{ low: number; high: number }>): AuthorityOriginalAttackRayFact => {
      const index = rayHandles.get(target.low + ':' + target.high)
      check(
        index !== undefined && rayFacts[index]!.offInstalled,
        'PC planning fact requires an actual installed active operand',
      )
      return rayFacts[index]!
    }
    const pcPermissions: OriginalPcPortalPermission[] = []
    const pcPermission = (handle: Readonly<{ low: number; high: number }>, rotation: number): number => {
      check(
        pcRole && Number.isInteger(rotation) && rotation >= 0 && rotation < 8,
        'actual PC Portal permission direction required',
      )
      review()
      const cached = pcPermissions.find(
        p => p.portal.low === handle.low && p.portal.high === handle.high && p.rotation === rotation,
      )
      if (cached) return cached.code
      const index = rayHandles.get(handle.low + ':' + handle.high),
        row = index === undefined ? undefined : selected[index],
        fact = index === undefined ? undefined : rows[index]
      check(
        row &&
          fact?.portal?.unlock === 'unbound' &&
          row.typeId === 1 &&
          row.actorIndex !== null &&
          pcPermissions.length < 256,
        'PC Portal dependency requires an actual absent Unlock and allocated Portal',
      )
      const id = portalIds.get(index!)
      check(id, 'PC Portal has no Source attachment identity')
      requireAbsent.call(engine, draft, id)
      const owner = pcRole.owners.portalActions && live(pcRole.owners.portalActions)
      check(owner, 'actual PC Portal action service required')
      rayPortalRows.add(index!)
      const scope = {
          active: true,
          owner: new WeakRef(owner),
          draft: new WeakRef(draft),
          claim: Object.freeze({
            operation: 'permission' as const,
            actor: o.player,
            player: o.player,
            portal: live(actors[row.actorIndex]!),
            rotation,
            bindings: { map: o.map, doors: o.doors, scripts: o.scripts, ownership: o.ownership, social: o.social },
            validate: () => {
              check(scope.active, 'PC default Portal invocation expired')
              pcPlanningRoutes().assertAuthorityServerPcPlanningServices(
                pcRole.server,
                pcRole.services,
                o.world,
                o.player,
                draft,
              )
              review()
            },
          }),
        },
        token = Object.freeze({}) as AuthorityOriginalPcPortalInvocation
      nativeRaySet.call(pcPortalScopes, token, scope)
      try {
        scope.claim.validate()
        const code = invokeOriginalPcPlanningPortalPermission(owner, token, draft)
        scope.claim.validate()
        pcPermissions.push(Object.freeze({ portal: handle, rotation, code }))
        return code
      } finally {
        scope.active = false
        pcPortalRemove.call(pcPortalScopes, token)
      }
    }
    const withPcPermissions = <T>(solve: (permissions: readonly OriginalPcPortalPermission[]) => T): T => {
      for (let attempt = 0; attempt <= 256; attempt++) {
        try {
          return solve(pcPermissions)
        } catch (error) {
          if (!pcRole || !(error instanceof OriginalPcPortalPermissionRequired)) throw error
          check(
            !pcPermissions.some(
              p =>
                p.portal.low === error.portal.low &&
                p.portal.high === error.portal.high &&
                p.rotation === error.rotation,
            ),
            'PC Portal dependency replay made no progress',
          )
          pcPermission(error.portal, error.rotation)
        }
      }
      return fail('PC Portal permission dependency limit reached')
    }
    let result: OriginalNpcPlanningSearchResult | undefined,
      started = false
    const results: (
      | OriginalNpcPlanningSearchResult
      | OriginalPcNearCollisionResult
      | OriginalPcMovementGeometryResult
      | OriginalPcProbeCollisionResult
    )[] = []
    const assert = (rewound = false) => {
      check(!disposed, 'planning reservation is disposed')
      check(!pcRole || !rewound, 'read-only PC planning has no outer-undo permission')
      assertAmbient()
      assertAuthorityRawPlanningData(raw)
      if (pcRole)
        pcPlanningRoutes().assertAuthorityServerPcPlanningServices(
          pcRole.server,
          pcRole.services,
          o.world,
          o.player,
          draft,
        )
      if (run && services) assertAuthorityServerNpcPlanningServices(run.server, services, run.route, run.options)
      if (attack)
        attackRoutes().assertAuthorityOriginalAttackNativePlanningWorldServices(
          attack.native,
          attack.capture,
          draft,
          rewound ? 'outer-undo' : 'pre-motion',
        )
      // Ground owns this exact population and performs its complete passive
      // review before its own DATA/Source tail. Do not repeat the same proof.
      assertAuthoritySourceGroundPlanningImage(o.ground, ground, population)
      if (attack && rewound) metadataEngine.call(engine, script.proof, draft)
      else assertEngine.call(engine, script.proof, draft, rewound)
      const phase = rewound ? 'outer-undo' : 'pre-motion'
      if (npcState && npc) assertAuthorityOriginalNpcMotionPlanningState(npcState, npc, draft, phase)
      if (attack && rewound)
        assertAuthorityOriginalPcMotionPlanningBeforeEngineUndo(
          pcState,
          pc,
          draft,
          attack.native,
          attack.capture,
          attack.state,
        )
      else assertAuthorityOriginalPcMotionPlanningState(pcState, pc, draft, phase)
      if (pcRole && pcAidEarly)
        assertAuthorityOriginalCurrentAidPcPlanningState(aid, pcAidEarly, o.world, o.player, draft, phase)
      else if (attack && nativeAidEarly) {
        if (rewound)
          assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(
            nativeAidEarly,
            aid,
            attack.native,
            attack.capture,
            draft,
          )
        else
          assertAuthorityOriginalCurrentAidAttackPlanningState(
            nativeAidEarly,
            aid,
            attack.native,
            attack.capture,
            draft,
            phase,
          )
      } else
        assertAuthorityOriginalCurrentAidPlanningState(
          aidState as import('./AuthorityOriginalCurrentAid').AuthorityOriginalCurrentAidPlanningState,
          aid,
          draft,
          phase,
        )
      if (aiState && ai) assertAuthorityAiPlanningOffsets(aiState, ai, o.map)
      assertAuthorityEditorNpcPlanningSupplement(editor)
      assertOriginalPortalPlanningSupplement(doors)
      assertAuthorityResourcePlanningLife(life.proof, o.resources, draft)
      if (social) {
        if (attack && rewound)
          assertOriginalSocialPlanningBeforeEngineUndo(
            o.social,
            social,
            draft,
            attack.native,
            attack.capture,
            attack.state,
          )
        else assertOriginalSocialPlanningLeader(o.social, social, draft, rewound)
      }
    }
    const review = (rewound = false) => {
      assert(rewound)
      reviewPopulation.call(o.references)
      reviewGround.call(o.ground)
      reviewAuthorityResourcePlanningLife(life.proof, o.resources, draft)
      reviewAuthorityEditorNpcPlanningSupplement(editor, [
        ...new Set([...raySpellRows, ...rayPortalRows].map(index => editorForRow[index]!).filter(index => index >= 0)),
      ])
      reviewOriginalPortalPlanningSupplement(doors, [
        ...new Set([...rayPortalRows].map(index => doorForRow[index]!).filter(index => index >= 0)),
      ])
      for (const result of results) {
        const editorReached = new Set(
            [...result.spellRows, ...result.sceneryGoalRows, ...result.portalPermissionRows]
              .map(index => editorForRow[index]!)
              .filter(index => index >= 0),
          ),
          doorReached = new Set(
            [...result.portalStateRows, ...result.portalPermissionRows]
              .map(index => doorForRow[index]!)
              .filter(index => index >= 0),
          )
        reviewAuthorityEditorNpcPlanningSupplement(editor, [...editorReached])
        reviewOriginalPortalPlanningSupplement(doors, [...doorReached])
        if (result.sceneryGoalRows.length) {
          if (pcRole)
            pcPlanningRoutes().assertAuthorityServerPcPlanningSceneryGoalPolicy(
              pcRole.server,
              pcRole.services,
              o.world,
              o.player,
              draft,
            )
          else if (run) assertAuthorityOriginalNpcRouteSceneryGoalPolicy(o.world, run.options)
          else {
            check(attack, 'actual Native Scenery role required')
            attackRoutes().assertAuthorityOriginalAttackNativePlanningSceneryGoalPolicy(
              attack.native,
              attack.capture,
              draft,
              rewound ? 'outer-undo' : 'pre-motion',
            )
          }
        }
      }
      assert(rewound)
    }
    let probeNext: AuthorityOriginalPcProbeNext | null = null
    const probeOrigins = new WeakMap<
        AuthorityOriginalPcProbeOrigin,
        { from: readonly [number, number]; used: boolean }
      >(),
      pcProbeSource = () => {
        review()
        check(pcRole && raySource, 'actual PC probe observation required')
        const index = rayHandles.get(raySource.low + ':' + raySource.high)
        check(index !== undefined, 'PC probe source absent')
        const fact = rayFacts[index]!
        check(
          fact.offInstalled &&
            fact.type === 15 &&
            fact.currentArt !== null &&
            (fact.offset[0] !== 0 || fact.offset[1] !== 0),
          'PC offset probe requires actual noncentered Source artwork',
        )
        return fact
      }
    const performSearch = (
      request: OriginalGreedyPathRequest,
      budget: OriginalNpcPlanningBudget,
      policy: OriginalNpcPlanningPolicy,
      offsetFrom?: readonly [number, number],
    ) => {
      check(
        !started || (attack && results.length < 2) || (pcRole && results.length < 4),
        'native image allows two approach attempts, PC observation four, ordinary image one',
      )
      if (attack)
        check(
          attackRoutes().readAuthorityOriginalAttackNativeActivePlanning(attack.native, draft) === attack.capture,
          'actual same Native body required for each search',
        )
      if (pcRole) {
        assertAmbient()
        request = copyPcPlanningRequest(request)
        const h = raySource,
          index = h ? rayHandles.get(h.low + ':' + h.high) : undefined,
          at = index === undefined ? null : rayFacts[index]!.location
        check(
          h && request.actor.low === h.low && request.actor.high === h.high,
          'PC search mover must be its actual controlled Reference',
        )
        check(
          at && request.from[0] === (offsetFrom?.[0] ?? at.low) && request.from[1] === (offsetFrom?.[1] ?? at.high),
          'PC search must start at its actual captured LOCATION or authorized probe step',
        )
      }
      started = true
      review()
      const data: OriginalNpcPlanningData = {
        limits: [height * 64, width * 64],
        rows,
        pcLeader,
        coverage: groundData.coverage
          .filter(row => row.mapId === mapId)
          .map(row => [row.sector[1], row.sector[0]] as const),
        loaded: groundData.loaded
          .filter(row => row.tile.mapId === mapId)
          .map(row => ({
            location: [row.tile.location[1], row.tile.location[0]] as const,
            rows: row.keys.map(key => {
              const index = indices.get(key)
              check(index !== undefined, 'loaded key has no active image row')
              return index
            }),
          })),
        terrain: captureOriginalRouteTerrainPlanningCells(o.terrain, mapId, request.from, request.target),
      }
      assert()
      result = pcRole
        ? withPcPermissions(portalPermissions =>
            searchOriginalPcPlanningImage(
              { ...data, restrictionMode: pcRole.owners.restrictionMode, portalPermissions },
              request,
              budget,
              policy,
            ),
          )
        : searchOriginalNpcPlanningImage(data, request, budget, policy)
      results.push(result)
      assert()
      if (result.leaderRead) {
        check(social, 'PC search cannot enroll an NPC leader')
        const actual = readLeader.call(o.social, id, draft)
        check(actual === leader.candidatePcLeaderId, 'party leader changed during actual enrollment')
        disposeOriginalSocialPlanningLeader(o.social, social)
        social = captureOriginalSocialPlanningLeader(o.social, socialBindings, draft, id)
        const enrolled = readOriginalSocialPlanningLeader(o.social, social, draft)
        check(
          enrolled.candidatePcLeaderId === leader.candidatePcLeaderId &&
            enrolled.committedPcLeaderId === leader.committedPcLeaderId,
          'enrolled leader prefix differs',
        )
      }
      for (const index of result.absentUnlockRows) {
        const id = portalIds.get(index)
        check(id, 'reached absent Unlock has no executable Source attachment')
        requireAbsent.call(engine, draft, id)
      }
      review()
      return result
    }
    assert()
    return planningReceipt(
      {
        assert,
        review,
        dispose,
        search: (request, budget, policy) => performSearch(request, budget, policy),
        bindGroundRewind(prepared: PreparedSourceGroundOrder, references?: PreparedRuntimeReferences) {
          check(!pcRole, 'read-only PC planning cannot authorize Ground writes or rewind')
          check(!disposed && !groundRewind && !referenceRewind, 'planning Ground rewind already bound')
          if (references)
            referenceRewind = prepareAuthorityRuntimeReferencePlanningRewind(o.references, population, references)
          groundRewind = prepareAuthoritySourceGroundPlanningRewind(o.ground, ground, prepared, referenceRewind)
        },
        rewind() {
          check(!pcRole, 'read-only PC planning cannot authorize Ground rewind')
          check(!disposed, 'planning reservation is disposed')
          if (groundRewind && !groundRebased) {
            if (referenceRewind)
              population = rebaseAuthorityRuntimeReferencePlanningAfterRewind(o.references, referenceRewind)
            ground = rebaseAuthoritySourceGroundPlanningAfterRewind(
              o.ground,
              groundRewind,
              referenceRewind ? population : undefined,
            )
            groundRebased = true
          }
          assert(true)
        },
      },
      attack
        ? {
            editor: attack.owners.editor,
            ground: new WeakRef(o.ground),
            draft: new WeakRef(draft),
            query: (low, high, mask) => {
              check(
                !disposed && low >= 0 && high >= 0 && low < height * 64 && high < width * 64,
                'Native ray LOCATION outside actual map',
              )
              check(
                groundData.coverage.some(
                  row =>
                    row.mapId === mapId &&
                    row.sector[0] === Math.floor(high / 64) &&
                    row.sector[1] === Math.floor(low / 64),
                ),
                'Native ray reaches an unloaded Source sector',
              )
              // Ground supplies exact maintained link order. Mask filtering is native
              //4407C0 with the actual normal-game exclusions3; the real Editor still projects Off and fields.
              const handles = []
              for (const index of rayBuckets.get(high + ',' + low) ?? []) {
                if (((1 << rows[index]!.type) & mask) === 0) continue
                check(rayFacts[index]!.offInstalled, 'Native ray candidate Off requires installed spatial state')
                check(attack!.owners.queryExclusionMask === 3, 'actual normal-game ray exclusion policy required')
                if ((rows[index]!.baseFlags & attack!.owners.queryExclusionMask) === 0)
                  handles.push(rows[index]!.handle)
              }
              return Object.freeze(handles)
            },
            permissionRead: (low, high, rotation) => {
              const index = rayHandles.get(low + ':' + high),
                row = index === undefined ? undefined : selected[index]
              check(
                attack &&
                  row &&
                  row.typeId === 1 &&
                  row.actorIndex !== null &&
                  row.raw?.portalFlags.available &&
                  rayFacts[index!]!.offInstalled &&
                  (rows[index!]!.baseFlags & attack.owners.queryExclusionMask) === 0,
                'actual retained Native Portal allocation required',
              )
              return nativePortalOperation(
                attack.native,
                attack.capture,
                draft,
                { map: o.map, doors: o.doors, scripts: o.scripts, ownership: o.ownership, social: o.social },
                o.actor,
                o.player,
                live(actors[row.actorIndex]!),
                rotation,
                () => review(),
              )
            },
            read: (low, high, facet) => {
              check(!disposed, 'Native ray image disposed')
              const index = rayHandles.get(low + ':' + high)
              check(index !== undefined, 'Native ray handle is outside captured active map')
              const fact = rayFacts[index]!
              if (facet === 'flags')
                check(fact.offInstalled, 'uninstalled Source attack ray Off change requires a candidate spatial view')
              if (facet === 'spell') {
                check(fact.spellFlags !== null, 'reached Native ray Spell flags unavailable')
                raySpellRows.add(index)
              }
              if (facet === 'portal') {
                check(fact.portalOpen !== null, 'reached Native ray Portal state unavailable')
                rayPortalRows.add(index)
              }
              if (facet === 'life')
                check(
                  fact.dead !== null,
                  'reached Native ray canonical life unavailable: ' +
                    selected[index]!.key +
                    ' (' +
                    low +
                    ':' +
                    high +
                    ')',
                )
              return fact
            },
            review: (source, target) => {
              check(
                raySource &&
                  rayTarget &&
                  source[0] === raySource.low &&
                  source[1] === raySource.high &&
                  target[0] === rayTarget.low &&
                  target[1] === rayTarget.high,
                'Native ray selected source/target tuple changed',
              )
              review()
            },
            reviewScenery: (source, at) => {
              check(
                raySource && source[0] === raySource.low && source[1] === raySource.high,
                'Native scenery source handle changed',
              )
              const index = rayHandles.get(source[0] + ':' + source[1])
              check(index !== undefined, 'Native scenery source absent')
              const fact = rayFacts[index]!
              check(fact.location.low === at[0] && fact.location.high === at[1], 'Native scenery LOCATION changed')
              review()
            },
            sceneryStep: (at, direction) =>
              originalSpellLocationInDirection(at, direction, {
                mode: 'isometric',
                origin: { x: 0n, y: 0n },
                limits: { x: BigInt(height) * 64n, y: BigInt(width) * 64n },
                zoom: 1,
              }),
          }
        : undefined,
      undefined,
      pcRole
        ? {
            world: new WeakRef(o.world),
            player: new WeakRef(o.player),
            draft: new WeakRef(draft),
            read: target => {
              review()
              return pcFact(target)
            },
            readPair: (first, second) => {
              review()
              return Object.freeze([pcFact(first), pcFact(second)] as const)
            },
            queryLocation: (at, mask) => {
              review()
              check(pcRole.owners.queryExclusionMask === 3, 'actual normal-game PC next-tile policy required')
              check(at.low < height * 64 && at.high < width * 64, 'PC next-tile LOCATION outside actual map')
              check(
                groundData.coverage.some(
                  row =>
                    row.mapId === mapId &&
                    row.sector[0] === Math.floor(at.high / 64) &&
                    row.sector[1] === Math.floor(at.low / 64),
                ),
                'PC next-tile reaches an unloaded Source sector',
              )
              const handles: Readonly<{ low: number; high: number }>[] = []
              for (const index of rayBuckets.get(at.high + ',' + at.low) ?? []) {
                const row = rows[index]!,
                  fact = rayFacts[index]!
                if (((1 << row.type) & mask) === 0) continue
                check(fact.offInstalled, 'PC next-tile candidate Off requires installed spatial state')
                if ((row.baseFlags & pcRole.owners.queryExclusionMask) === 0) handles.push(row.handle)
              }
              review()
              return Object.freeze(handles)
            },
            query: (target, collisionFlags) => {
              review()
              check(raySource, 'PC near-collision source absent')
              const sourceIndex = rayHandles.get(raySource.low + ':' + raySource.high),
                targetIndex = rayHandles.get(target.low + ':' + target.high)
              check(
                sourceIndex !== undefined && targetIndex !== undefined,
                'PC near-collision operand is outside the actual active map',
              )
              const source = rayFacts[sourceIndex]!,
                destination = rayFacts[targetIndex]!
              check(
                source.offInstalled && destination.offInstalled,
                'PC near-collision requires installed operand flags',
              )
              const from = [source.location.low, source.location.high] as const,
                to = [destination.location.low, destination.location.high] as const,
                data: OriginalNpcPlanningData = {
                  limits: [height * 64, width * 64],
                  rows,
                  pcLeader: null,
                  coverage: groundData.coverage
                    .filter(row => row.mapId === mapId)
                    .map(row => [row.sector[1], row.sector[0]] as const),
                  loaded: groundData.loaded
                    .filter(row => row.tile.mapId === mapId)
                    .map(row => ({
                      location: [row.tile.location[1], row.tile.location[0]] as const,
                      rows: row.keys.map(key => {
                        const index = indices.get(key)
                        check(index !== undefined, 'PC near loaded row missing')
                        return index
                      }),
                    })),
                  //425840 always reads the target tile, including co-located actors.
                  // The path-only capture intentionally omits same-endpoint searches.
                  terrain:
                    from[0] === to[0] && from[1] === to[1]
                      ? [
                          Object.freeze({
                            location: to,
                            blocked: readOriginalRouteTerrainBlocked(o.terrain, mapId, [to[1], to[0]], 0),
                            ignoreBlocked: readOriginalRouteTerrainBlocked(o.terrain, mapId, [to[1], to[0]], 1),
                          }),
                        ]
                      : captureOriginalRouteTerrainPlanningCells(o.terrain, mapId, from, to),
                }
              assert()
              const sourceHandle = raySource,
                consumed = withPcPermissions(portalPermissions =>
                  queryOriginalPcNearCollision(
                    { ...data, restrictionMode: pcRole.owners.restrictionMode, portalPermissions },
                    {
                      actor: sourceHandle,
                      targetHandle: target,
                      from,
                      target: to,
                      rotation: originalSpellRotationBetween(source.location, destination.location),
                      collisionFlags,
                    },
                  ),
                )
              results.push(consumed)
              assert()
              check(!consumed.leaderRead, 'PC near-collision cannot enroll an NPC leader')
              for (const index of consumed.absentUnlockRows) {
                const id = portalIds.get(index)
                check(id, 'PC near absent Unlock lacks actual Source attachment')
                requireAbsent.call(engine, draft, id)
              }
              review()
              return consumed
            },
            probeNext: () => {
              const fact = pcProbeSource(),
                rotation = originalActorSceneryArtRotation(fact.currentArt!),
                next = originalSpellLocationInDirection(fact.location, rotation, {
                  mode: 'isometric',
                  origin: { x: 0n, y: 0n },
                  limits: { x: BigInt(height) * 64n, y: BigInt(width) * 64n },
                  zoom: 1,
                }),
                blocked =
                  next === null ? null : readOriginalRouteTerrainBlocked(o.terrain, mapId, [next.high, next.low], 0)
              probeNext = Object.freeze({
                next: next === null ? null : Object.freeze({ ...next }),
                rotation,
                terrainBlocked: blocked,
              })
              review()
              return probeNext
            },
            probeCollision: flags => {
              const source = pcProbeSource(),
                step = probeNext
              check(pcRole && raySource, 'actual PC probe collision role required')
              check(
                step && step.next && step.terrainBlocked === 0,
                'PC probe collision requires its actual clear terrain step',
              )
              check(Number.isInteger(flags) && flags >= 0 && flags <= 7, 'PC probe ordinary collision flags required')
              const from = [source.location.low, source.location.high] as const,
                data = {
                  limits: [height * 64, width * 64] as const,
                  rows,
                  pcLeader: null,
                  coverage: groundData.coverage
                    .filter(row => row.mapId === mapId)
                    .map(row => [row.sector[1], row.sector[0]] as const),
                  loaded: groundData.loaded
                    .filter(row => row.tile.mapId === mapId)
                    .map(row => ({
                      location: [row.tile.location[1], row.tile.location[0]] as const,
                      rows: row.keys.map(key => {
                        const index = indices.get(key)
                        check(index !== undefined, 'PC probe loaded row missing')
                        return index
                      }),
                    })),
                  terrain: [],
                }
              assert()
              const consumed = withPcPermissions(portalPermissions =>
                queryOriginalPcProbeCollision(
                  { ...data, restrictionMode: pcRole.owners.restrictionMode, portalPermissions },
                  { actor: raySource!, from, rotation: step.rotation, collisionFlags: flags },
                ),
              )
              results.push(consumed)
              assert()
              check(!consumed.leaderRead, 'PC probe collision cannot enroll an NPC leader')
              for (const index of consumed.absentUnlockRows) {
                const id = portalIds.get(index)
                check(id, 'PC probe absent Unlock lacks actual Source attachment')
                requireAbsent.call(engine, draft, id)
              }
              let origin: AuthorityOriginalPcProbeOrigin | null = null
              if (consumed.blocked === 0) {
                origin = Object.freeze({}) as AuthorityOriginalPcProbeOrigin
                nativeRaySet.call(probeOrigins, origin, {
                  from: Object.freeze([step.next.low, step.next.high]),
                  used: false,
                })
              }
              review()
              return Object.freeze({ blocked: consumed.blocked, origin })
            },
            searchOffset: (origin, request, budget, policy) => {
              pcProbeSource()
              const selected =
                origin && typeof origin === 'object' && !types.isProxy(origin)
                  ? (nativeRayGet.call(probeOrigins, origin) as
                      | { from: readonly [number, number]; used: boolean }
                      | undefined)
                  : undefined
              check(selected && !selected.used, 'actual unused same-image PC probe origin required')
              selected.used = true
              return performSearch(request, budget, policy, selected.from)
            },
            sound: () => {
              review()
              check(pcRole?.owners.soundPresentation === 'server-muted-v1', 'actual PC Server sound policy required')
              return pcRole.owners.soundPresentation
            },
            permission: pcPermission,
            use: (handle, rotation, step) => {
              check(
                pcRole && Number.isInteger(rotation) && rotation >= 0 && rotation < 8,
                'actual PC Portal Use direction required',
              )
              review()
              const index = rayHandles.get(handle.low + ':' + handle.high),
                row = index === undefined ? undefined : selected[index],
                fact = index === undefined ? undefined : rayFacts[index]
              check(
                row && row.typeId === 1 && row.actorIndex !== null && fact?.offInstalled && (fact.flags & 3) === 0,
                'actual installed PC Use Portal required',
              )
              const portal = live(actors[row.actorIndex]!),
                owner = pcRole.owners.portalActions && live(pcRole.owners.portalActions)
              check(owner, 'actual PC Use Portal action owner required')
              const validateStep = (
                require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
              ).assertAuthorityOriginalPcPortalUseStep
              const validate = () => {
                validateStep(step, o.world, o.player, portal, draft)
                pcPlanningRoutes().assertAuthorityServerPcPlanningServices(
                  pcRole.server,
                  pcRole.services,
                  o.world,
                  o.player,
                  draft,
                )
                review()
              }
              validate()
              rayPortalRows.add(index!)
              const scope = {
                  active: true,
                  owner: new WeakRef(owner),
                  draft: new WeakRef(draft),
                  claim: Object.freeze({
                    operation: 'use' as const,
                    actor: o.player,
                    player: o.player,
                    portal,
                    rotation,
                    bindings: {
                      map: o.map,
                      doors: o.doors,
                      scripts: o.scripts,
                      ownership: o.ownership,
                      social: o.social,
                    },
                    validate: () => {
                      check(scope.active, 'PC Portal Use invocation expired')
                      validate()
                    },
                  }),
                },
                token = Object.freeze({}) as AuthorityOriginalPcPortalUseInvocation
              nativeRaySet.call(pcPortalUseScopes, token, scope)
              try {
                scope.claim.validate()
                const result = invokeOriginalPcItemUsePortalUse(owner, token, draft)
                scope.claim.validate()
                return result
              } finally {
                scope.active = false
                pcPortalRemove.call(pcPortalUseScopes, token)
              }
            },
            movement: (kind, direction) => {
              review()
              check(raySource, 'PC movement geometry source absent')
              const sourceIndex = rayHandles.get(raySource.low + ':' + raySource.high)
              check(sourceIndex !== undefined, 'PC movement geometry source is outside the actual map')
              const source = rayFacts[sourceIndex]!
              check(source.offInstalled, 'PC movement geometry requires installed source flags')
              const from = [source.location.low, source.location.high] as const,
                data: OriginalNpcPlanningData = {
                  limits: [height * 64, width * 64],
                  rows,
                  pcLeader: null,
                  coverage: groundData.coverage
                    .filter(row => row.mapId === mapId)
                    .map(row => [row.sector[1], row.sector[0]] as const),
                  loaded: groundData.loaded
                    .filter(row => row.tile.mapId === mapId)
                    .map(row => ({
                      location: [row.tile.location[1], row.tile.location[0]] as const,
                      rows: row.keys.map(key => {
                        const index = indices.get(key)
                        check(index !== undefined, 'PC movement loaded row missing')
                        return index
                      }),
                    })),
                  terrain: captureOriginalRouteTerrainPlanningCells(o.terrain, mapId, from, from),
                }
              assert()
              const consumed = queryOriginalPcMovementGeometry(
                { ...data, restrictionMode: pcRole.owners.restrictionMode },
                { actor: raySource, from, direction },
                kind,
              )
              results.push(consumed)
              assert()
              check(
                !consumed.leaderRead &&
                  consumed.absentUnlockRows.length === 0 &&
                  consumed.portalPermissionRows.length === 0 &&
                  consumed.lifeRows.length === 0,
                'PC movement geometry reached a non-geometric service',
              )
              review()
              return consumed
            },
          }
        : undefined,
    )
  } catch (error) {
    try {
      dispose()
    } catch (release) {
      throw new AggregateError([error, release], 'NPC planning ' + stage + ' capture and cleanup failed')
    }
    throw Object.assign(
      new Error('NPC planning ' + stage + ': ' + (error instanceof Error ? error.message : String(error)), {
        cause: error,
      }),
      { code: 'UNSUPPORTED_ORIGINAL_NPC_PLANNING_RESERVATION' },
    )
  }
}
