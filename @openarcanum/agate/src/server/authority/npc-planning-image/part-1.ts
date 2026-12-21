import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'
// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine from '../../../shared/scripting/ScriptEngine'
import Visual from '../../../shared/entity/components/Visual'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type { AuthorityEntity, ActorEntity } from '../AuthorityTypes'
import type AuthorityOriginalNpcRouteWorld from '../AuthorityOriginalNpcRouteWorld'
import type { AuthorityOriginalNpcRouteWorldOptions } from '../AuthorityOriginalNpcRouteWorld'
import type { AuthorityServer } from '../AuthorityServer'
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
} from '../AuthorityRuntimeReferences'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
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
} from '../AuthoritySourceGroundOrder'
import {
  captureAuthorityResourcePlanningLife,
  assertAuthorityResourcePlanningLife,
  reviewAuthorityResourcePlanningLife,
  discardAuthorityResourcePlanningLife,
} from '../AuthorityResources'
import {
  captureAuthorityResourceCollisionLife,
  assertAuthorityResourceCollisionLife,
  reviewAuthorityResourceCollisionLife,
  discardAuthorityResourceCollisionLife,
} from '../AuthorityResources'
import {
  captureAuthorityOriginalNpcMotionPlanningState,
  assertAuthorityOriginalNpcMotionPlanningState,
} from '../AuthorityOriginalNpcMotion'
import {
  captureAuthorityOriginalPcMotionPlanningState,
  assertAuthorityOriginalPcMotionPlanningState,
  assertAuthorityOriginalPcMotionPlanningBeforeEngineUndo,
} from '../AuthorityOriginalPcMotion'
import {
  captureAuthorityOriginalCurrentAidPcPlanningState,
  assertAuthorityOriginalCurrentAidPcPlanningState,
  captureAuthorityOriginalCurrentAidPlanningState,
  assertAuthorityOriginalCurrentAidPlanningState,
  captureAuthorityOriginalCurrentAidAttackPlanningState,
  assertAuthorityOriginalCurrentAidAttackPlanningState,
  assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo,
} from '../AuthorityOriginalCurrentAid'
import { captureAuthorityAiPlanningOffsets, assertAuthorityAiPlanningOffsets } from '../AuthorityAi'
import {
  readAuthorityOriginalSourcePcPlanningOwners,
  readAuthorityOriginalNpcPlanningOwners,
  readAuthorityOriginalNpcRouteEditor,
  assertAuthorityOriginalNpcRouteSceneryGoalPolicy,
  readAuthorityOriginalAttackPlanningOwners,
  readAuthorityOriginalSourceAttackNativeOwners,
} from '../AuthorityOriginalSpellWorld'
import {
  captureAuthorityEditorNpcPlanningSupplement,
  assertAuthorityEditorNpcPlanningSupplement,
  reviewAuthorityEditorNpcPlanningSupplement,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  captureOriginalPortalPlanningSupplement,
  assertOriginalPortalPlanningSupplement,
  reviewOriginalPortalPlanningSupplement,
} from '../DoorInteractions'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn as own,
  readAuthorityRawPlanningField as field,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import { originalActorSceneryArtRotation } from '../OriginalActorScenery'
import { originalSpellLocationInDirection, originalSpellRotationBetween } from '../OriginalSpellGeometry'
import { captureOriginalRouteTerrainPlanningCells, readOriginalRouteTerrainBlocked } from '../OriginalItemBirthTerrain'
import { originalGroundObjectOrderKey } from '../OriginalGroundObjectOrder'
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
} from '../OriginalNpcPlanningSearch'
import type { OriginalGreedyPathRequest } from '../OriginalGreedyPath'
import OriginalConversationState, {
  captureOriginalSocialPlanningLeader,
  readOriginalSocialPlanningLeader,
  assertOriginalSocialPlanningLeader,
  disposeOriginalSocialPlanningLeader,
  assertOriginalSocialPlanningBeforeEngineUndo,
} from '../OriginalConversationState'
import type OriginalPortalActions from '../OriginalPortalActions'
import type { OriginalPortalOwnerBindings } from '../OriginalPortalActions'
import {
  invokeOriginalPcPlanningPortalPermission,
  invokeOriginalPcItemUsePortalUse,
  invokeOriginalNativePortalPermission,
  invokeOriginalNativePortalUse,
} from '../OriginalPortalActions'
import {
  materialize,
} from './part-2'


export const metadataEngine = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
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
export const ambientTargets = [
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
export function assertAmbient(): void {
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
export function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC planning reservation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_PLANNING_RESERVATION',
  })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export function live<T extends object>(value: WeakRef<T>): T {
  const result = deref.call(value) as T | undefined
  check(result, 'captured owner expired')
  return result
}
export const samePoint = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1]

/** Borrow the immutable seed already acquired by Ground. The temporary indexes
 * carry private allocation lifetimes, rather than making another mutable ECS
 * observation. The reservation below still owns its complete pre-search,
 * installation, callback and undo reviews. These views grant no live queries. */
export function capturedGroundSeed(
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
export function copyPcPlanningRequest(value: OriginalGreedyPathRequest): OriginalGreedyPathRequest {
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
export interface NativeRayRows {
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
export interface NativeSceneryRows {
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
export const nativeSceneryRows = new WeakMap<object, { current: NativeSceneryRows | null }>()
export function nativeSceneryAccess(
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
export interface NativePortalScope {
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
export const pcPortalRemove = WeakMap.prototype.delete
export const pcPortalScopes = new WeakMap<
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
export const pcPortalUseScopes = new WeakMap<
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
export const nativePortalScopes = new WeakMap<object, NativePortalScope>()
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
export function nativePortalOperation(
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
export const nativeRayRows = new WeakMap<object, { current: NativeRayRows | null }>(),
  nativeRayGet = WeakMap.prototype.get,
  nativeRaySet = WeakMap.prototype.set
export function nativeRayAccess(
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
export function nativeRayPair(value: Readonly<{ low: number; high: number }>): readonly [number, number] {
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
export interface PcNearRows {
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
    step: import('../AuthorityOriginalSpellWorld').AuthorityOriginalPcPortalUseStep,
  ) => boolean
  readonly sound: () => 'server-muted-v1'
}
export const pcNearRows = new WeakMap<object, { current: PcNearRows | null }>()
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
  step: import('../AuthorityOriginalSpellWorld').AuthorityOriginalPcPortalUseStep,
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
export function pcProbeAccess(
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
export function planningReceipt(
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
export function planningActor(actor: AuthorityEntity): actor is ActorEntity {
  return actor.critter !== undefined
}
export type PlanningOptions = Omit<AuthorityOriginalNpcRouteWorldOptions, 'inputs' | 'planner' | 'motion' | 'portals'>
export type PlanningRole =
  | {
      readonly kind: 'pc'
      readonly server: AuthorityServer
      readonly services: import('../AuthorityServer').AuthorityServerPcPlanningServices
      readonly owners: import('../AuthorityServer').AuthorityServerPcPlanningOwners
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
        typeof import('../AuthorityOriginalAttackNative').readAuthorityOriginalAttackNativePlanningWorldServices
      >
      readonly worldOwners: ReturnType<typeof readAuthorityOriginalAttackPlanningOwners>
    }
export let nativeRoutes:
  | Readonly<
      Pick<
        typeof import('../AuthorityOriginalAttackNative'),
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
export function attackRoutes() {
  if (!nativeRoutes) {
    const m = require('../AuthorityOriginalAttackNative') as typeof import('../AuthorityOriginalAttackNative')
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
export let pcPlanningApi:
  | Readonly<
      Pick<
        typeof import('../AuthorityServer'),
        | 'captureAuthorityServerPcPlanningServices'
        | 'readAuthorityServerPcPlanningServices'
        | 'assertAuthorityServerPcPlanningServices'
        | 'disposeAuthorityServerPcPlanningServices'
        | 'assertAuthorityServerPcPlanningSceneryGoalPolicy'
      >
    >
  | undefined
export function pcPlanningRoutes() {
  if (!pcPlanningApi) {
    const r = require('../AuthorityServer') as typeof import('../AuthorityServer')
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
      require('../AuthorityOriginalSourceAttackInputs') as typeof import('../AuthorityOriginalSourceAttackInputs'),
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
export function captureNativeGeometryImage(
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
