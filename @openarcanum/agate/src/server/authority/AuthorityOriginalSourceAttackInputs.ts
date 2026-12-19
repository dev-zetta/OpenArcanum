// SPDX-License-Identifier: GPL-3.0-or-later
import { originalSourceNpcCombatResourceProfile } from './OriginalSourceNpcCombatProfiles'
import { types } from 'node:util'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type AuthorityOriginalCurrentAid from './AuthorityOriginalCurrentAid'
import type AuthorityOriginalPcMotion from './AuthorityOriginalPcMotion'
import { readOriginalSpellActorState } from './OriginalSpellActorState'
import {
  originalObjectFieldDefinition,
  type OriginalSparseArray,
} from '@openarcanum/original-formats/maps/OriginalObject'
import type Entity from '../../shared/entity/Entity'
import Manager, {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../shared/entity/Manager'
import ScriptEngine, { type ScriptNativePlanningState } from '../../shared/scripting/ScriptEngine'
import GameMap from '../../shared/map/GameMap'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { readOwnedRegistryProperty, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type { AuthorityOriginalAttackPlanningCapture } from './AuthorityOriginalAttackNative'
import type { ActorEntity, AuthorityEntity, ItemEntity } from './AuthorityTypes'
import type { OriginalGroundSources } from './OriginalGroundSources'
import {
  assertOriginalNpcEquipmentContent,
  assertOriginalNpcEquipmentContentPlanningMetadata,
  assertOriginalNpcEquipmentAttackActorPhysical,
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentSource,
} from './OriginalNpcEquipmentContent'
import { assertOriginalSocialCatalog, originalSocialActor } from '../dialogue/OriginalSocialCatalog'
import InventoryOwnership, {
  assertInventoryOwnershipBindings,
  readInventoryNativePlanningHeld,
  readInventoryNativePlanningAmmo,
  readInventoryUnmanagedInitialAmmo,
  type ItemRecord,
} from './InventoryOwnership'
import OriginalMerchantInventoryHost from './OriginalMerchantInventoryHost'
import AuthorityRuntimeReferences, {
  isAuthorityRuntimeReferenceAllocationTableMetadataCurrent,
  type AuthorityRuntimeReferenceCandidateRow,
} from './AuthorityRuntimeReferences'
import {
  readAuthorityResourceActor,
  assertAuthorityResourceSourceMetadata,
  readAuthorityResourceSourceNpcStrength,
  readAuthorityResourceSourceNpcCarryCapacity,
  readAuthorityResourceSourceNpcArmorClass,
  readAuthorityResourceSourcePcCriticalHitChart,
  type AuthorityResourceReading,
} from './AuthorityResources'
import type { OriginalNpcArmorSource } from '../combat/OriginalArmorClass'
import type { OriginalSourceWeaponAttackFacts, OriginalWeaponAttackScalar } from './OriginalSourceWeaponAttack'
import { originalEncumbranceLevel, type OriginalEncumbranceLevel } from '../../shared/character/OriginalEncumbrance'
import { originalInventoryItemWeight, type OriginalInventoryItemType } from '../trade/OriginalInventoryGrid'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningOwn,
  pinAuthorityRawPlanningAccessor,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningPoint,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

export interface AuthorityOriginalSourceAttackInputOptions {
  readonly world: AuthorityOriginalSpellWorld
  readonly host: OriginalMerchantInventoryHost
  readonly sources: OriginalGroundSources
  readonly metadata: OriginalNpcEquipmentContent
  readonly actor: AuthorityEntity
}
export interface AuthorityOriginalSourceAttackPoseProjection {
  readonly location: Readonly<{ low: number; high: number }>
  readonly physicalLocation: Readonly<{ low: number; high: number }>
  /** Actual immutable Native state (or the initial unpaired Source image),
   * consumed as identity only; no caller DTO is accepted as a writer grant. */
  readonly physicalIdentity: object
}
type WorldOwners = ReturnType<
  typeof import('./AuthorityOriginalSpellWorld').readAuthorityOriginalSourceAttackInputOwners
>
/** These ports expire when withReview returns. Source facts and ordinary
 * identities grant no Attack slot, wield, resource write or mutation authority. */
export type AuthorityOriginalSourceAttackWornSlot = 1000 | 1001 | 1002 | 1003 | 1004 | 1005 | 1006 | 1007 | 1008
export interface AuthorityOriginalSourceAttackReadScope {
  actor(): AuthorityEntity
  target(): AuthorityEntity
  basicPrototype(entity: AuthorityEntity): number
  intField(entity: AuthorityEntity, field: number): number
  intArrayField(entity: AuthorityEntity, field: number, index: number): number
  location(entity: AuthorityEntity): Readonly<{ low: number; high: number }>
  worn(slot: AuthorityOriginalSourceAttackWornSlot): ItemEntity | null
  targetWorn(slot: AuthorityOriginalSourceAttackWornSlot): ItemEntity | null
  weapon(entity: ItemEntity): OriginalSourceWeaponAttackFacts | null
  resources(entity?: AuthorityEntity): AuthorityResourceReading
  npcArmorSource(entity: AuthorityEntity): OriginalNpcArmorSource
  encumbrance(entity?: AuthorityEntity): OriginalEncumbranceLevel
  /** Approved controlled-character PC_FLAGS projection, also in NPC reviews. */
  controlledPcFlags(): number
}
/** Retained public ports keep only this empty lease after return, not the
 * implementation's World, draft, Source graph or Raw/Reference holds. */
function inputPorts(
  implementation: AuthorityOriginalSourceAttackReadScope,
): Readonly<{ scope: AuthorityOriginalSourceAttackReadScope; revoke(): void }> {
  let current: AuthorityOriginalSourceAttackReadScope | undefined = implementation
  const live = () => {
    check(current, 'Source input ports expired')
    return current
  }
  const scope: AuthorityOriginalSourceAttackReadScope = freeze({
    actor: () => live().actor(),
    target: () => live().target(),
    basicPrototype: (entity: AuthorityEntity) => live().basicPrototype(entity),
    intField: (entity: AuthorityEntity, field: number) => live().intField(entity, field),
    intArrayField: (entity: AuthorityEntity, field: number, index: number) =>
      live().intArrayField(entity, field, index),
    location: (entity: AuthorityEntity) => live().location(entity),
    targetWorn: (slot: AuthorityOriginalSourceAttackWornSlot) => live().targetWorn(slot),
    worn: (slot: AuthorityOriginalSourceAttackWornSlot) => live().worn(slot),
    weapon: (entity: ItemEntity) => live().weapon(entity),
    resources: (entity?: AuthorityEntity) => (entity === undefined ? live().resources() : live().resources(entity)),
    npcArmorSource: (entity: AuthorityEntity) => live().npcArmorSource(entity),
    encumbrance: (entity?: AuthorityEntity) =>
      entity === undefined ? live().encumbrance() : live().encumbrance(entity),
    controlledPcFlags: () => live().controlledPcFlags(),
  })
  return freeze({
    scope,
    revoke() {
      current = undefined
    },
  })
}
interface Selected {
  readonly entity: AuthorityEntity
  readonly source: OriginalNpcEquipmentSource | null | undefined
  readonly content?: OriginalNpcEquipmentContent
  readonly registry: Manager['entities']
  readonly stamp: EntityPlanningAllocationStamp
  readonly reference: AuthorityRuntimeReferenceCandidateRow
}
declare const sourcePlanningDataBrand: unique symbol
/** A retained DATA/allocation recipe, never a cached Source read result or a
 * Native planning/mutation grant. Resource/Script projections require their
 * own owners. Release it after the owning receipt closes. */
export interface AuthorityOriginalSourceAttackPlanningData {
  readonly [sourcePlanningDataBrand]: true
}
interface PlanningPin {
  readonly entity: WeakRef<AuthorityEntity>
  readonly registry: WeakRef<Manager['entities']>
  readonly stamp: EntityPlanningAllocationStamp
}
interface PlanningData {
  readonly owner: WeakRef<AuthorityOriginalSourceAttackInputs>
  readonly options: WeakRef<AuthorityOriginalSourceAttackInputOptions>
  readonly owners: WeakRef<WorldOwners>
  readonly manager: WeakRef<Manager>
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly token: WeakRef<AuthorityOriginalSourceAttackPlanningData>
  readonly raw: AuthorityRawPlanningData
  readonly script: ScriptNativePlanningState
  pins: readonly PlanningPin[]
  phase: 'active' | 'retained' | 'released'
}
export interface AuthorityOriginalSourceAttackMovementTerms {
  readonly actor: Readonly<{
    actorId: string
    sourcePath: string
    prototypeId: number
    resourceProfile: AuthorityResourceReading['profile']
    strength: number
    baseFire: number
  }>
  readonly equipment: readonly Readonly<{
    slot: AuthorityOriginalSourceAttackWornSlot
    itemId: string | null
    type: ItemEntity['base']['type'] | null
    magicTechComplexity?: number
    fire?: number
    magicFire?: number
  }>[]
}
type FixedNativeRoutes = Pick<
  typeof import('./AuthorityOriginalAttackNative'),
  'readAuthorityOriginalAttackNativeBindings' | 'readAuthorityOriginalAttackNativeActivePlanning'
>
let fixedNativeRoutes: Readonly<FixedNativeRoutes> | undefined
function fixedNative(): Readonly<FixedNativeRoutes> {
  if (!fixedNativeRoutes) {
    const m = require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative')
    fixedNativeRoutes = freeze({
      readAuthorityOriginalAttackNativeBindings: m.readAuthorityOriginalAttackNativeBindings,
      readAuthorityOriginalAttackNativeActivePlanning: m.readAuthorityOriginalAttackNativeActivePlanning,
    })
  }
  return fixedNativeRoutes
}
interface ActiveReview {
  readonly draft: ScriptTransactionDraft | undefined
  readonly scope: AuthorityOriginalSourceAttackReadScope
  readonly raw: AuthorityRawPlanningData
  readonly selected: Selected[]
  data: PlanningData | null
  arming: boolean
}
const planningData = new WeakMap<object, PlanningData>(),
  planningGet = WeakMap.prototype.get,
  planningSet = WeakMap.prototype.set,
  planningDelete = WeakMap.prototype.delete,
  NativeSet = Set,
  planningAdd = Set.prototype.add,
  planningRemove = Set.prototype.delete,
  planningEach = Set.prototype.forEach
const NativeError = Error,
  NativeAggregate = AggregateError,
  assign = Object.assign,
  arrayIterator = Array.prototype[Symbol.iterator],
  apply = Reflect.apply,
  freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  keys = Reflect.ownKeys,
  create = Object.create,
  nativeString = String,
  NativeWeakRef = WeakRef,
  deref = WeakRef.prototype.deref,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  isArray = Array.isArray,
  isInteger = Number.isInteger,
  same = Object.is,
  stringLower = String.prototype.toLowerCase,
  stringSlice = String.prototype.slice,
  charCode = String.prototype.charCodeAt,
  ownPrototype = Object.getPrototypeOf,
  define = Object.defineProperty,
  mapManagerGetter = descriptor(GameMap.prototype, 'entityManager')!.get!,
  resourceRead = readAuthorityResourceActor,
  resourceMetadata = assertAuthorityResourceSourceMetadata,
  sourceCarry = readAuthorityResourceSourceNpcCarryCapacity,
  unmanagedAmmo = readInventoryUnmanagedInitialAmmo,
  metadataRead = assertOriginalNpcEquipmentContent,
  actorPhysical = assertOriginalNpcEquipmentAttackActorPhysical,
  itemMetadata = readOriginalNpcEquipmentItem,
  hostMetadata = OriginalMerchantInventoryHost.prototype.assertSourceWorldMetadata,
  hostWorld = OriginalMerchantInventoryHost.prototype.assertSourceWorld,
  assertDraft = ScriptEngine.prototype.assertDraft,
  capturePlanning = ScriptEngine.prototype.captureNativePlanningState,
  assertPlanning = ScriptEngine.prototype.assertNativePlanningState,
  releasePlanning = ScriptEngine.prototype.releaseNativePlanningState,
  planningMetadata = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  refRevision = AuthorityRuntimeReferences.prototype.allocationRevision,
  refMember = AuthorityRuntimeReferences.prototype.allocationFor,
  refBrand = AuthorityRuntimeReferences.isOrdinaryRoutePrefixOwner,
  refCurrent = isAuthorityRuntimeReferenceAllocationTableMetadataCurrent,
  registryGet = registryMapGet,
  targetStateRead = readOriginalSpellActorState,
  baseFlagNames = freeze(projectOriginalFlags('FLAGS', 0x7fffffff)),
  blitFlagNames = freeze(projectOriginalFlags('BLIT_FLAGS', 0x003fffff)),
  pcFlagNames = freeze(projectOriginalFlags('PC_FLAGS', 0x3f))
type WorldReader = (world: AuthorityOriginalSpellWorld) => WorldOwners
let worldReader: WorldReader | undefined
function definingWorld(): WorldReader {
  return (worldReader ??= (
    require('./AuthorityOriginalSpellWorld') as { readAuthorityOriginalSourceAttackInputOwners: WorldReader }
  ).readAuthorityOriginalSourceAttackInputOwners)
}
interface PoseMethods {
  read(
    world: AuthorityOriginalSpellWorld,
    inputs: AuthorityOriginalSourceAttackInputs,
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
  ): AuthorityOriginalSourceAttackPoseProjection
  binding(
    world: AuthorityOriginalSpellWorld,
    inputs: AuthorityOriginalSourceAttackInputs,
    native: AuthorityOriginalAttackNative,
    actor: AuthorityEntity,
  ): void
}
let poseMethods: Readonly<PoseMethods> | undefined
function definingPose(): Readonly<PoseMethods> {
  if (!poseMethods) {
    const m = require('./AuthorityOriginalSpellWorld') as {
      readAuthorityOriginalSourceAttackPoseProjection: PoseMethods['read']
      assertAuthorityOriginalSourceAttackInputPoseBinding: PoseMethods['binding']
    }
    poseMethods = freeze({
      read: m.readAuthorityOriginalSourceAttackPoseProjection,
      binding: m.assertAuthorityOriginalSourceAttackInputPoseBinding,
    })
  }
  return poseMethods
}
type SourceActorWordsReader = typeof import('./AuthorityOriginalSpellWorld').peekAuthorityOriginalSourceAttackPose
let sourceActorWordsReader: SourceActorWordsReader | undefined
function definingSourceActorWords(): SourceActorWordsReader {
  return (sourceActorWordsReader ??= (
    require('./AuthorityOriginalSpellWorld') as { peekAuthorityOriginalSourceAttackPose: SourceActorWordsReader }
  ).peekAuthorityOriginalSourceAttackPose)
}
type TargetAidReader = (world: AuthorityOriginalSpellWorld) => AuthorityOriginalCurrentAid
let targetAidReader: TargetAidReader | undefined
function definingTargetAid(): TargetAidReader {
  return (targetAidReader ??= (
    require('./AuthorityOriginalSpellWorld') as { readAuthorityOriginalSourceAttackCurrentAidOwner: TargetAidReader }
  ).readAuthorityOriginalSourceAttackCurrentAidOwner)
}
type DefenderAidRead = (
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
) => boolean
let defenderAidRead: DefenderAidRead | undefined
function definingDefenderAidRead(): DefenderAidRead {
  if (!defenderAidRead) {
    const module = require('./AuthorityOriginalSpellWorld') as {
        acceptsAuthorityOriginalDefenderSelectionWordRead: DefenderAidRead
        acceptsAuthorityOriginalDefenderAttackBodyWordRead: DefenderAidRead
        acceptsAuthorityOriginalDefenderCombatExitWordRead: DefenderAidRead
        acceptsAuthorityOriginalDefenderDeathWordRead: DefenderAidRead
        acceptsAuthorityOriginalNpcCriticalTurnRead: DefenderAidRead
        acceptsAuthorityOriginalNpcDeathTurnRead: DefenderAidRead
        acceptsAuthorityOriginalNpcKnockdownWordRead: DefenderAidRead
        acceptsAuthorityOriginalNpcStunWordRead: DefenderAidRead
      },
      selection = module.acceptsAuthorityOriginalDefenderSelectionWordRead,
      body = module.acceptsAuthorityOriginalDefenderAttackBodyWordRead,
      exit = module.acceptsAuthorityOriginalDefenderCombatExitWordRead,
      death = module.acceptsAuthorityOriginalDefenderDeathWordRead,
      turn = module.acceptsAuthorityOriginalNpcDeathTurnRead,
      criticalTurn = module.acceptsAuthorityOriginalNpcCriticalTurnRead,
      knockdown = module.acceptsAuthorityOriginalNpcKnockdownWordRead,
      stun = module.acceptsAuthorityOriginalNpcStunWordRead
    defenderAidRead = (...args) =>
      apply(selection, undefined, args) ||
      apply(body, undefined, args) ||
      apply(exit, undefined, args) ||
      apply(death, undefined, args) ||
      apply(turn, undefined, args) ||
      apply(criticalTurn, undefined, args) ||
      apply(knockdown, undefined, args) ||
      apply(stun, undefined, args)
  }
  return defenderAidRead
}
type DefenderOffsetMethods = Pick<
  typeof import('./AuthorityOriginalSpellWorld'),
  'readAuthorityOriginalDefenderScreenOffset' | 'acceptsAuthorityOriginalDefenderScreenOffsetRead'
>
let defenderOffsetMethods: DefenderOffsetMethods | undefined
function definingDefenderOffset(): DefenderOffsetMethods {
  if (!defenderOffsetMethods) {
    const m = require('./AuthorityOriginalSpellWorld') as DefenderOffsetMethods
    defenderOffsetMethods = freeze({
      readAuthorityOriginalDefenderScreenOffset: m.readAuthorityOriginalDefenderScreenOffset,
      acceptsAuthorityOriginalDefenderScreenOffsetRead: m.acceptsAuthorityOriginalDefenderScreenOffsetRead,
    })
  }
  return defenderOffsetMethods
}
type TargetMotionReader = (this: AuthorityOriginalSpellWorld) => AuthorityOriginalPcMotion | null
let targetMotionReader: TargetMotionReader | undefined
function definingTargetMotion(): TargetMotionReader {
  if (!targetMotionReader) {
    const module = require('./AuthorityOriginalSpellWorld') as { default: { prototype: object } },
      getter = descriptor(module.default.prototype, 'pcMotion')?.get
    check(getter, 'defining World PC motion getter required')
    targetMotionReader = getter as TargetMotionReader
  }
  return targetMotionReader
}
type TargetMotionMetadata = (
  owner: AuthorityOriginalPcMotion,
  expected: Pick<WorldOwners, 'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references'>,
  world?: AuthorityOriginalSpellWorld,
  draft?: ScriptTransactionDraft,
) => void
let targetMotionMetadata: TargetMotionMetadata | undefined
function definingTargetMotionMetadata(): TargetMotionMetadata {
  return (targetMotionMetadata ??= (
    require('./AuthorityOriginalPcMotion') as {
      assertAuthorityOriginalPcMotionTargetInputMetadata: TargetMotionMetadata
    }
  ).assertAuthorityOriginalPcMotionTargetInputMetadata)
}
interface TargetAidMethods {
  read(owner: AuthorityOriginalCurrentAid, actor: AuthorityEntity, draft?: ScriptTransactionDraft): number
  peek(owner: AuthorityOriginalCurrentAid, actor: AuthorityEntity, draft?: ScriptTransactionDraft): number
  combatRead(
    owner: AuthorityOriginalCurrentAid,
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean
  metadata(owner: AuthorityOriginalCurrentAid, resources: WorldOwners['resources']): void
}
let targetAidMethods: Readonly<TargetAidMethods> | undefined
function definingTargetAidMethods(): Readonly<TargetAidMethods> {
  if (!targetAidMethods) {
    const module = require('./AuthorityOriginalCurrentAid') as {
      readAuthorityOriginalCurrentAid: TargetAidMethods['read']
      peekAuthorityOriginalCurrentAid: TargetAidMethods['peek']
      assertAuthorityOriginalCurrentAidMetadata: TargetAidMethods['metadata']
      acceptsAuthorityOriginalSourcePcCombatAidRead: TargetAidMethods['combatRead']
    }
    targetAidMethods = freeze({
      combatRead: module.acceptsAuthorityOriginalSourcePcCombatAidRead,
      read: module.readAuthorityOriginalCurrentAid,
      peek: module.peekAuthorityOriginalCurrentAid,
      metadata: module.assertAuthorityOriginalCurrentAidMetadata,
    })
  }
  return targetAidMethods
}
function fail(detail: string): never {
  throw assign(new NativeError('Original Source Attack inputs: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK_INPUTS',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function object(value: unknown): value is object {
  return value !== null && typeof value === 'object' && !isProxy(value)
}
function own(value: unknown, key: PropertyKey): unknown {
  check(object(value), 'actual own DATA required')
  const d = descriptor(value, key)
  check(d && hasOwn(d, 'value'), 'own DATA input required: ' + String(key))
  return d.value
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'explicit signed32 native integer required',
  )
  return value
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && isInteger(value) && value >= 0 && value <= 0xffffffff,
    'native DWORD location required',
  )
  return value
}
function append<T>(rows: T[], value: T): void {
  define(rows, nativeString(rows.length), {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
function sparseCell(input: unknown, index: number, raw: AuthorityRawPlanningData): number {
  check(isInteger(index) && index >= 0 && index <= 2047, 'bounded native array index required')
  if (input === null) return 0
  const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key)
  check(
    object(input) && field(input, 'kind') === 'sparse-array' && field(input, 'elementSize') === 4,
    'authenticated native a4 Source array required',
  )
  const mask = readAuthorityRawPlanningArray(raw, field(input, 'mask')),
    entries = readAuthorityRawPlanningArray(raw, field(input, 'entries'))
  check(mask.length <= 64 && entries.length <= 2048, 'bounded native Source array required')
  let count = 0,
    previous = -1,
    result = 0
  for (let i = 0; i < mask.length; i++) {
    const bits = word(mask[i])
    for (let bit = 0; bit < 32; bit++) if ((bits >>> bit) & 1) count++
  }
  check(count === entries.length, 'native Source sparse mask count differs')
  for (let i = 0; i < entries.length; i++) {
    const row = entries[i],
      slot = field(row, 'slot'),
      bytes = field(row, 'bytes')
    check(
      typeof slot === 'number' &&
        isInteger(slot) &&
        slot > previous &&
        slot >= 0 &&
        slot < mask.length * 32 &&
        (((mask[slot >>> 5] as number) >>> (slot & 31)) & 1) !== 0 &&
        typeof bytes === 'string' &&
        bytes.length === 8 &&
        field(row, 'value') === bytes,
      'ordered native a4 Source cell required',
    )
    previous = slot
    let value = 0
    for (let byte = 0; byte < 4; byte++) {
      let next = 0
      for (let nibble = 0; nibble < 2; nibble++) {
        const c = apply(charCode, bytes, [byte * 2 + nibble]) as number,
          digit = c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1
        check(digit >= 0, 'native a4 hex cell required')
        next = next * 16 + digit
      }
      value |= next << (8 * byte)
    }
    if (slot === index) result = value | 0
  }
  return result
}
const weaponScalars: readonly OriginalWeaponAttackScalar[] = freeze([
  'CURRENT_AID',
  'ITEM_FLAGS',
  'ITEM_INV_AID',
  'ITEM_USE_AID_FRAGMENT',
  'ITEM_MAGIC_TECH_COMPLEXITY',
  'WEAPON_FLAGS',
  'WEAPON_PAPER_DOLL_AID',
  'WEAPON_BONUS_TO_HIT',
  'WEAPON_MAGIC_HIT_ADJ',
  'WEAPON_SPEED_FACTOR',
  'WEAPON_MAGIC_SPEED_ADJ',
  'WEAPON_RANGE',
  'WEAPON_MAGIC_RANGE_ADJ',
  'WEAPON_MIN_STRENGTH',
  'WEAPON_MAGIC_MIN_STRENGTH_ADJ',
  'WEAPON_AMMO_TYPE',
  'WEAPON_AMMO_CONSUMPTION',
  'WEAPON_MISSILE_AID',
  'WEAPON_VISUAL_EFFECT_AID',
  'WEAPON_CRIT_HIT_CHART',
  'WEAPON_MAGIC_CRIT_HIT_CHANCE',
  'WEAPON_MAGIC_CRIT_HIT_EFFECT',
  'WEAPON_CRIT_MISS_CHART',
  'WEAPON_MAGIC_CRIT_MISS_CHANCE',
  'WEAPON_MAGIC_CRIT_MISS_EFFECT',
])
const actorParts = freeze([
  freeze(['Base', 'base'] as const),
  freeze(['Critter', 'critter'] as const),
  freeze(['Spell', 'spell'] as const),
  freeze(['Visual', 'visual'] as const),
])
const tupleKeys = ['world', 'host', 'sources', 'metadata', 'actor'] as const,
  worldKeys = ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'ownership', 'catalog'] as const
function options(input: AuthorityOriginalSourceAttackInputOptions): AuthorityOriginalSourceAttackInputOptions {
  check(
    object(input) &&
      (ownPrototype(input) === Object.prototype || ownPrototype(input) === null) &&
      keys(input).length === tupleKeys.length,
    'exact Source input tuple required',
  )
  const result = create(null) as Record<string, unknown>
  for (let i = 0; i < tupleKeys.length; i++) {
    const key = tupleKeys[i]!
    result[key] = own(input, key)
    check(object(result[key]), 'actual Source input owner required')
  }
  return freeze(result) as unknown as AuthorityOriginalSourceAttackInputOptions
}
/** Full DATA comparison of the selected immutable physical Source values.
 * Loader components authenticate through Raw's private proxy target. Runtime
 * Critter AI and Npc waypoint objects are not used as Source attack inputs. */
function physical(actual: unknown, expected: unknown, raw: AuthorityRawPlanningData, depth = 0): void {
  check(depth <= 24, 'bounded Source physical shape required')
  if (expected === null || typeof expected !== 'object') {
    check(same(actual, expected), 'physical Source scalar differs')
    return
  }
  check(actual !== null && typeof actual === 'object', 'physical Source node required')
  if (isArray(expected)) {
    const source = readAuthorityRawPlanningArray(raw, expected)
    if (isArray(actual)) {
      const value = readAuthorityRawPlanningArray(raw, actual)
      check(value.length === source.length, 'physical Source array length differs')
      for (let i = 0; i < source.length; i++) physical(value[i], source[i], raw, depth + 1)
      return
    }
    if (source.length === 2 && typeof source[0] === 'number' && typeof source[1] === 'number') {
      const point = readAuthorityRawPlanningPoint(raw, actual)
      check(point[0] === source[0] && point[1] === source[1], 'physical Source point differs')
      return
    }
    const names: string[] = []
    for (let i = 0; i < source.length; i++) {
      check(typeof source[i] === 'string', 'Source Flags names required')
      append(names, source[i] as string)
    }
    const flags = readAuthorityRawPlanningFlags(raw, actual, names),
      mask = names.length === 32 ? 0xffffffff : 2 ** names.length - 1
    check(flags === mask, 'physical Source Flags differ')
    return
  }
  readAuthorityRawPlanningRecord(raw, actual)
  const fields = readAuthorityRawPlanningRecord(raw, expected)
  for (let i = 0; i < fields.length; i++) {
    const row = fields[i]!
    physical(readAuthorityRawPlanningField(raw, actual, row[0]), row[1], raw, depth + 1)
  }
}

/** Explicit reviewed Source17139/17208/17092 input producer only. The logical combat/AID owner
 * may overlay these raw inputs independently; this service never writes the
 * physical Source or turns a detached fact object into permission. */
export default class AuthorityOriginalSourceAttackInputs {
  #options: AuthorityOriginalSourceAttackInputOptions | null
  #owners: WorldOwners | null
  #pose: AuthorityOriginalAttackNative | null = null
  #poseRetired = false
  #initialPose: AuthorityOriginalSourceAttackPoseProjection
  #targetAid: AuthorityOriginalCurrentAid | null
  #targetMotion: AuthorityOriginalPcMotion | null
  readonly #engine: WeakRef<ScriptEngine>
  #busy = false
  #currentReview: ActiveReview | null = null
  #fixedMovement: ActiveReview | null = null
  readonly #planningData = new NativeSet<PlanningData>()
  constructor(input: AuthorityOriginalSourceAttackInputOptions) {
    const o = options(input),
      owners = apply(definingWorld(), undefined, [o.world]) as WorldOwners
    this.#options = o
    this.#owners = owners
    this.#targetAid = apply(definingTargetAid(), undefined, [o.world]) as AuthorityOriginalCurrentAid
    this.#targetMotion = apply(definingTargetMotion(), o.world, []) as AuthorityOriginalPcMotion | null
    this.#engine = new NativeWeakRef(owners.scripts.engine)
    this.#bindings()
    check(o.metadata.actorSource.typeId === 16, 'explicit original NPC Source profile required')
    originalSourceNpcCombatResourceProfile(o.metadata.actorSource.prototypeId)
    const initial = own(own(o.metadata.actorSource.raw, 'Base'), 'location')
    check(isArray(initial) && initial.length === 2, 'complete Source initial LOCATION required')
    const point = freeze({ low: word(own(initial, '1')), high: word(own(initial, '0')) })
    this.#initialPose = freeze({ location: point, physicalLocation: point, physicalIdentity: point })
    // Initial capture is a fresh Source/Reference/resource query. It grants
    // no CanStart result; original Off/Invulnerable words remain unchanged.
    this.withReview(undefined, () => undefined)
  }
  #open(): AuthorityOriginalSourceAttackInputOptions {
    check(this.#options, 'Source input service disposed')
    return this.#options
  }
  #bound(): WorldOwners {
    this.#open()
    check(this.#owners, 'Source input World owners expired')
    return this.#owners
  }
  #bindings(): void {
    const o = this.#open(),
      a = this.#bound(),
      current = apply(definingWorld(), undefined, [o.world]) as WorldOwners
    for (let i = 0; i < worldKeys.length; i++) {
      const key = worldKeys[i]!
      check(current[key] === a[key], 'Source input World owners changed')
    }
    apply(hostMetadata, o.host, [a.ownership])
    assertInventoryOwnershipBindings(a.ownership, a.map, a.player as ActorEntity)
    apply(metadataRead, undefined, [o.metadata, { sources: o.sources, manager: a.manager, map: a.map, actor: o.actor }])
    assertOriginalSocialCatalog(a.catalog)
    const source = originalSocialActor(a.catalog, o.metadata.actorSource.sourcePath),
      record = o.metadata.actorSource
    check(
      source.type === 'Npc' &&
        source.role === 'source' &&
        source.prototype === record.prototypeId &&
        source.mapId === a.map.id &&
        source.source.sourceSha256 === record.mobile.sha256 &&
        source.prototypeSource.sourceSha256 === record.prototype.sha256,
      'Ground/Equipment/Social actor Source provenance differs',
    )
    check(apply(refBrand, AuthorityRuntimeReferences, [a.references]), 'actual Reference owner required')
    check(
      this.#targetAid && apply(definingTargetAid(), undefined, [o.world]) === this.#targetAid,
      'Source target CurrentAid owner changed',
    )
    apply(definingTargetAidMethods().metadata, undefined, [this.#targetAid, a.resources])
    check(apply(definingTargetMotion(), o.world, []) === this.#targetMotion, 'Source target PC motion owner changed')
    check(
      this.#options === o && this.#owners === a,
      'Source input service disposed or superseded during binding suppliers',
    )
  }
  assertBindings(world: AuthorityOriginalSpellWorld): void {
    check(this.#open().world === world, 'Source input belongs to another genuine World')
    this.#bindings()
  }
  /** Passive identity/liveness only, including during an actual review.
   * No Source, Reference, World, Resource, CurrentAid or PCMotion provider is
   * called; this grants no successful read or state-writing permission. */
  assertMetadata(world: AuthorityOriginalSpellWorld): void {
    const o = this.#options,
      a = this.#owners,
      engine = apply(deref, this.#engine, []) as ScriptEngine | undefined
    check(
      o && a && o.world === world && engine && !isProxy(a.scripts),
      'Source input metadata belongs to another World or was retired',
    )
    const binding = descriptor(a.scripts, 'engine')
    check(
      binding && hasOwn(binding, 'value') && binding.value === engine,
      'Source input original Engine identity changed',
    )
    check(this.#options === o && this.#owners === a, 'Source input metadata was retired or superseded')
  }
  assertContentBindings(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    sources: OriginalGroundSources,
    metadata: OriginalNpcEquipmentContent,
  ): void {
    const o = this.#options
    check(
      o && o.world === world && o.actor === actor && o.sources === sources && o.metadata === metadata,
      'Source input content metadata belongs to another actual tuple',
    )
    apply(sourceInputMetadata, this, [world])
    check(this.#options === o, 'Source input content metadata retired')
  }
  /** Actual paired content identities only; no field/equipment read grant. */
  planningContentOwners(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
  ): Readonly<{ sources: OriginalGroundSources; metadata: OriginalNpcEquipmentContent }> {
    const o = this.#options
    check(
      o && o.world === world && this.#pose === native && !this.#poseRetired,
      'actual paired Native/Input content owner required',
    )
    apply(sourceInputMetadata, this, [world])
    return freeze({ sources: o.sources, metadata: o.metadata })
  }
  bindPose(native: AuthorityOriginalAttackNative, world: AuthorityOriginalSpellWorld): void {
    const o = this.#open()
    check(o.world === world && !this.#pose && !this.#poseRetired, 'Source pose role cannot be rebound')
    apply(definingPose().binding, undefined, [world, this, native, o.actor])
    check(this.#options === o && !this.#pose && !this.#poseRetired, 'Source pose binding retired')
    this.#pose = native
  }
  retireFailedPoseBinding(native: AuthorityOriginalAttackNative, world: AuthorityOriginalSpellWorld): void {
    const o = this.#open()
    check(o.world === world && this.#pose === native, 'foreign failed Source pose binding')
    apply(definingPose().binding, undefined, [world, this, native, o.actor])
    this.#pose = null
    this.#poseRetired = true
  }
  physicalPose(
    metadata: OriginalNpcEquipmentContent,
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
  ): AuthorityOriginalSourceAttackPoseProjection {
    const o = this.#open()
    check(
      o.metadata === metadata && o.world === world && o.actor === actor && !this.#poseRetired,
      'foreign or retired Source physical pose role',
    )
    const native = this.#pose
    const value = native
      ? (apply(definingPose().read, undefined, [
          world,
          this,
          actor,
          draft,
        ]) as AuthorityOriginalSourceAttackPoseProjection)
      : this.#initialPose
    check(
      this.#options === o && this.#pose === native && !this.#poseRetired,
      'Source physical pose role retired during projection',
    )
    return value
  }
  /** Reuse only this invocation's existing review. This cannot open Source
   * from a closing provider or recursively reenter another active consumer. */
  withActiveReview<T>(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    body: (scope: AuthorityOriginalSourceAttackReadScope) => T,
  ): T {
    const engine = apply(deref, this.#engine, []) as ScriptEngine | undefined
    check(engine, 'Source invocation Engine expired')
    apply(assertDraft, engine, [draft])
    return draft.guard(() => {
      const o = this.#open(),
        cursor = this.#currentReview
      check(
        o.world === world && cursor && this.#busy && cursor.draft === draft && !cursor.arming,
        'actual open Source invocation required',
      )
      check(typeof body === 'function' && !isProxy(body), 'synchronous Source invocation consumer required')
      cursor.arming = true
      let value: T | undefined,
        failed = false,
        fault: unknown
      try {
        assertAuthorityRawPlanningData(cursor.raw)
        value = body(cursor.scope)
        check(!isPromise(value), 'active Source consumer must finish synchronously')
      } catch (error) {
        failed = true
        fault = error
      }
      try {
        check(
          this.#options === o && this.#currentReview === cursor && cursor.arming,
          'active Source invocation retired',
        )
        assertAuthorityRawPlanningData(cursor.raw)
      } catch (error) {
        if (failed)
          throw new NativeAggregate([fault, error], 'Active Source consumer and independent DATA close failed')
        throw error
      } finally {
        cursor.arming = false
      }
      if (failed) throw fault
      return value as T
    })
  }
  /** Fixed actor-then-nine-slots operation, never a caller callback. Generic
   * consumers retain per-port full checks. Here all individual DATA/Source,
   * first-match and allocation observations remain; the aggregate Raw recipe
   * is independently checked once before/after this nonreentrant defining body.
   * No verdict survives this call; the complete recipe remains enlisted. */
  readMovementTerms(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    capture: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalSourceAttackMovementTerms {
    const o = this.#options,
      a = this.#owners,
      cursor = this.#currentReview
    check(
      o &&
        a &&
        o.world === world &&
        this.#pose === native &&
        !this.#poseRetired &&
        cursor &&
        cursor.draft === draft &&
        !cursor.arming &&
        this.#busy &&
        !this.#fixedMovement,
      'fixed movement read requires its actual open Native/Input body',
    )
    const n = fixedNative(),
      bindings = n.readAuthorityOriginalAttackNativeBindings(native)
    check(
      bindings.inputs === this &&
        bindings.world === world &&
        bindings.actor === o.actor &&
        n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
      'fixed movement read belongs to another actual Native capture',
    )
    const engine = apply(deref, this.#engine, []) as ScriptEngine | undefined
    check(engine, 'fixed movement Engine expired')
    apply(assertDraft, engine, [draft])
    return draft.guard(() => {
      assertAuthorityRawPlanningData(cursor.raw)
      cursor.arming = true
      this.#fixedMovement = cursor
      let result: AuthorityOriginalSourceAttackMovementTerms | undefined,
        failed = false,
        fault: unknown
      try {
        const scope = cursor.scope,
          actor = scope.actor(),
          resources = scope.resources(),
          id = descriptor(actor, 'id'),
          path = descriptor(actor, 'sourcePath')
        check(
          actor === o.actor && id && path && hasOwn(id, 'value') && hasOwn(path, 'value'),
          'fixed movement actual actor DATA required',
        )
        check(scope.intField(actor, 0x14f) === 16, 'fixed movement actual Source NPC required')
        const terms = freeze({
            actorId: id.value as string,
            sourcePath: path.value as string,
            prototypeId: actor.base.prototype,
            resourceProfile: resources.profile,
            strength: readAuthorityResourceSourceNpcStrength(a.resources, actor, draft),
            baseFire: scope.intArrayField(actor, 0x1f, 1),
          }),
          equipment: AuthorityOriginalSourceAttackMovementTerms['equipment'][number][] = []
        for (let i = 0; i < 9; i++) {
          const slot = (1000 + i) as AuthorityOriginalSourceAttackWornSlot,
            item = scope.worn(slot)
          if (item === null) {
            append(equipment, freeze({ slot, itemId: null, type: null }))
            continue
          }
          const itemId = descriptor(item, 'sourcePath')
          check(itemId && hasOwn(itemId, 'value'), 'fixed movement actual item DATA required')
          const type = scope.intField(item, 0x14f),
            base = freeze({ slot, itemId: itemId.value as string, type: item.base.type })
          if (type !== 7) {
            append(equipment, base)
            continue
          }
          check(item.base.type === 'Armor', 'fixed movement type7 must be actual Source Armor')
          const row = freeze({
            ...base,
            magicTechComplexity: scope.intField(item, 0x60),
            fire: scope.intArrayField(item, 0x9a, 1),
            magicFire: scope.intArrayField(item, 0x9b, 1),
          })
          check(signed(row.magicTechComplexity) === 0, 'Armor complexity requires the complete native aptitude owner')
          append(equipment, row)
        }
        result = freeze({ actor: terms, equipment: freeze(equipment) })
      } catch (error) {
        failed = true
        fault = error
      } finally {
        this.#fixedMovement = null
        cursor.arming = false
      }
      try {
        check(
          this.#options === o &&
            this.#owners === a &&
            this.#currentReview === cursor &&
            !cursor.arming &&
            this.#pose === native,
          'fixed movement body retired during Source suppliers',
        )
        assertAuthorityRawPlanningData(cursor.raw)
        apply(assertDraft, engine, [draft])
        check(
          n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
          'fixed movement Native body changed',
        )
      } catch (error) {
        if (failed) throw new NativeAggregate([fault, error], 'Fixed movement read and independent DATA close failed')
        throw error
      }
      if (failed) throw fault
      check(result, 'fixed movement result required')
      return result
    })
  }
  capturePlanningData(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalSourceAttackPlanningData {
    const engine = apply(deref, this.#engine, []) as ScriptEngine | undefined
    check(engine, 'Source DATA Engine expired')
    apply(assertDraft, engine, [draft])
    return draft.guard(() => {
      const o = this.#open(),
        a = this.#bound(),
        cursor = this.#currentReview
      check(
        o.world === world && cursor && this.#busy && cursor.draft === draft && !cursor.data,
        'one DATA recipe for this actual open Source invocation required',
      )
      assertAuthorityRawPlanningData(cursor.raw)
      const script = (apply(capturePlanning, engine, [draft]) as ReturnType<ScriptEngine['captureNativePlanningState']>)
        .proof
      const token = freeze({}) as AuthorityOriginalSourceAttackPlanningData,
        row: PlanningData = {
          owner: new NativeWeakRef(this),
          options: new NativeWeakRef(o),
          owners: new NativeWeakRef(a),
          manager: new NativeWeakRef(a.manager),
          world: new NativeWeakRef(world),
          draft: new NativeWeakRef(draft),
          token: new NativeWeakRef(token),
          raw: cursor.raw,
          script,
          pins: freeze([]),
          phase: 'active',
        }
      apply(planningSet, planningData, [token, row])
      apply(planningAdd, this.#planningData, [row])
      cursor.data = row
      try {
        draft.enlist(
          AuthorityOriginalSourceAttackInputs.#planningCleanup(new NativeWeakRef(this), new NativeWeakRef(row)),
        )
      } catch (error) {
        this.#releasePlanningData(row)
        throw error
      }
      return token
    })
  }
  /** Discard follows undo and releases a failed consumer even if it never
   * obtained its result. Successful owners release after their final review. */
  static #planningCleanup(owner: WeakRef<AuthorityOriginalSourceAttackInputs>, data: WeakRef<PlanningData>) {
    return freeze({
      apply() {},
      rollback() {},
      publish() {},
      discard() {
        const self = apply(deref, owner, []) as AuthorityOriginalSourceAttackInputs | undefined,
          row = apply(deref, data, []) as PlanningData | undefined
        if (self && row) self.#releasePlanningData(row)
      },
    })
  }
  #planningRow(
    token: AuthorityOriginalSourceAttackPlanningData,
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): PlanningData {
    const row =
      token && typeof token === 'object' && !isProxy(token)
        ? (apply(planningGet, planningData, [token]) as PlanningData | undefined)
        : undefined
    check(
      row &&
        row.phase !== 'released' &&
        apply(deref, row.owner, []) === this &&
        apply(deref, row.world, []) === world &&
        apply(deref, row.draft, []) === draft,
      'foreign, cloned or retired Source DATA recipe',
    )
    return row
  }
  assertPlanningData(
    token: AuthorityOriginalSourceAttackPlanningData,
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): void {
    const row = this.#planningRow(token, world, draft),
      o = this.#open(),
      a = this.#bound(),
      engine = apply(deref, this.#engine, []) as ScriptEngine | undefined
    check(
      engine && apply(deref, row.options, []) === o && apply(deref, row.owners, []) === a,
      'Source DATA recipe owner tuple retired',
    )
    let liveDraft = false
    try {
      apply(assertDraft, engine, [draft])
      liveDraft = true
    } catch {}
    apply(planningMetadata, engine, [row.script, draft])
    const review = () => {
      apply(sourceInputMetadata, this, [world])
      const current = apply(definingWorld(), undefined, [world]) as WorldOwners
      for (let i = 0; i < worldKeys.length; i++) {
        const key = worldKeys[i]!
        check(current[key] === a[key], 'Source DATA World tuple changed')
      }
      assertOriginalNpcEquipmentContentPlanningMetadata(o.metadata, {
        sources: o.sources,
        manager: a.manager,
        map: a.map,
        actor: o.actor,
      })
      apply(hostMetadata, o.host, [a.ownership])
      apply(resourceMetadata, undefined, [
        a.resources,
        a.map,
        o.metadata.actorSource.sourcePath,
        o.actor,
        originalSourceNpcCombatResourceProfile(o.metadata.actorSource.prototypeId),
      ])
      check(
        this.#planningRow(token, world, draft) === row && this.#options === o && this.#owners === a,
        'Source DATA recipe retired during metadata close',
      )
      assertAuthorityRawPlanningData(row.raw)
      if (row.phase === 'active') {
        const cursor = this.#currentReview
        check(
          cursor && cursor.data === row && cursor.raw === row.raw && cursor.draft === draft,
          'Source DATA active invocation expired',
        )
        for (let i = 0; i < cursor.selected.length; i++) {
          const pin = cursor.selected[i]!
          assertManagerPlanningAllocation(a.manager, pin.stamp, pin.entity as unknown as Entity, pin.registry)
        }
      } else
        for (let i = 0; i < row.pins.length; i++) {
          const pin = row.pins[i]!,
            entity = apply(deref, pin.entity, []) as AuthorityEntity | undefined,
            registry = apply(deref, pin.registry, []) as Manager['entities'] | undefined
          check(entity && registry, 'Source DATA allocation owner expired')
          assertManagerPlanningAllocation(a.manager, pin.stamp, entity as unknown as Entity, registry)
        }
    }
    if (liveDraft) draft.guard(review)
    else review()
  }
  #releasePlanningData(row: PlanningData): void {
    if (row.phase === 'released') return
    const retained = row.phase === 'retained'
    row.phase = 'released'
    const token = apply(deref, row.token, []) as AuthorityOriginalSourceAttackPlanningData | undefined
    if (token) apply(planningDelete, planningData, [token])
    apply(planningRemove, this.#planningData, [row])
    const engine = apply(deref, this.#engine, []) as ScriptEngine | undefined
    if (engine) apply(releasePlanning, engine, [row.script])
    if (retained) {
      const manager = apply(deref, row.manager, []) as Manager | undefined
      try {
        if (manager)
          for (let i = 0; i < row.pins.length; i++) disposeManagerPlanningAllocation(manager, row.pins[i]!.stamp)
      } finally {
        row.pins = freeze([])
        disposeAuthorityRawPlanningData(row.raw)
      }
    }
  }
  releasePlanningData(token: AuthorityOriginalSourceAttackPlanningData): void {
    const row =
      token && typeof token === 'object' && !isProxy(token)
        ? (apply(planningGet, planningData, [token]) as PlanningData | undefined)
        : undefined
    if (!row) return
    check(apply(deref, row.owner, []) === this, 'foreign Source DATA recipe release')
    this.#releasePlanningData(row)
  }
  /** Only an actual paired owner may cross into synchronous cleanup. A
   * returned callback value alone does not grant a surviving Source cursor. */
  assertClosedForInterruption(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    draft: ScriptTransactionDraft,
  ): void {
    const o = this.#open(),
      engine = apply(deref, this.#engine, []) as ScriptEngine | undefined
    check(
      o.world === world &&
        this.#pose === native &&
        !this.#poseRetired &&
        !this.#busy &&
        !this.#currentReview &&
        !this.#fixedMovement,
      'actual closed Native/Input read required before interruption',
    )
    check(engine, 'Source input Engine expired')
    apply(assertDraft, engine, [draft])
    this.#bindings()
  }
  withReview<T>(
    draft: ScriptTransactionDraft | undefined,
    body: (scope: AuthorityOriginalSourceAttackReadScope) => T,
    target?: AuthorityEntity,
  ): T {
    if (draft === undefined) {
      this.#open()
      check(typeof body === 'function', 'synchronous input consumer required')
      return this.#review(undefined, body, target)
    }
    const engine = apply(deref, this.#engine, []) as ScriptEngine | undefined
    check(engine, 'Source input Engine expired')
    apply(assertDraft, engine, [draft])
    return draft.guard(() => {
      this.#open()
      check(typeof body === 'function', 'synchronous input consumer required')
      return this.#review(draft, body, target)
    })
  }
  #review<T>(
    draft: ScriptTransactionDraft | undefined,
    body: (scope: AuthorityOriginalSourceAttackReadScope) => T,
    target?: AuthorityEntity,
  ): T {
    check(!this.#busy, 'Source input query is nonreentrant')
    this.#busy = true
    const o = this.#open(),
      a = this.#bound(),
      raw = createAuthorityRawPlanningData(),
      checks: (() => void)[] = [],
      carryingTails: (() => void)[] = [],
      field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key),
      selected: Selected[] = []
    const engine = apply(deref, this.#engine, []) as ScriptEngine | undefined,
      targetActor = target === undefined ? a.player : target,
      pcTarget = targetActor === a.player
    let targetContent: OriginalNpcEquipmentContent | undefined
    let actorPose: AuthorityOriginalSourceAttackPoseProjection | undefined
    let active = true,
      targetSelected = false,
      targetPlanning: ScriptNativePlanningState | undefined,
      targetObjectFlags: number | undefined,
      targetLocation: Readonly<{ low: number; high: number }> | undefined,
      observedTargetState: ReturnType<typeof readOriginalSpellActorState> | undefined,
      observedTargetAid: number | undefined,
      revision: object | undefined,
      result: T | undefined,
      failed = false,
      fault: unknown
    const error = (value: unknown) => {
      if (failed) {
        const rows = [fault, value]
        define(rows, Symbol.iterator, { __proto__: null, value: arrayIterator } as PropertyDescriptor)
        fault = new NativeAggregate(rows, 'Source Attack input query and independent close failed')
      } else fault = value
      failed = true
    }
    const close = (action: () => void) => {
      try {
        action()
      } catch (value) {
        error(value)
      }
    }
    const live = () => {
      check(active, 'Source input ports expired')
      this.#open()
      if (!this.#fixedMovement || this.#fixedMovement !== this.#currentReview) assertAuthorityRawPlanningData(raw)
    }
    const sourceFor = (entity: AuthorityEntity): OriginalNpcEquipmentSource => {
      if (!pcTarget && entity === targetActor) {
        selectTarget()
        check(targetContent, 'actual captured NPC target Source required')
        return targetContent.actorSource
      }
      live()
      for (let i = 0; i < selected.length; i++)
        if (selected[i]!.entity === entity) {
          const source = selected[i]!.source
          check(source, 'target fields require their actual current Source owner')
          return source
        }
      check(object(entity), 'actual Source entity required')
      let content = o.metadata,
        source =
          entity === o.actor
            ? o.metadata.actorSource
            : (apply(itemMetadata, undefined, [o.metadata, entity as ItemEntity]) as ReturnType<
                typeof readOriginalNpcEquipmentItem
              >)
      if (!source && targetContent) {
        source = apply(itemMetadata, undefined, [targetContent, entity as ItemEntity]) as ReturnType<
          typeof readOriginalNpcEquipmentItem
        >
        content = targetContent
      }
      check(source, 'entity is outside the actual initial Source actor/item partition')
      const id = field(entity, 'id'),
        path = field(entity, 'sourcePath'),
        base = field(entity, 'base')
      check(
        typeof id === 'string' &&
          path === source.sourcePath &&
          field(entity, 'manager') === a.manager &&
          field(entity, 'map') === a.map &&
          field(base, 'type') === source.type &&
          field(base, 'prototype') === source.prototypeId,
        'selected Source allocation header differs',
      )
      const registry = (readOwnedRegistryProperty<string, Entity>(a.manager, 'entities') ??
        field(a.manager, 'entities')) as Manager['entities']
      check(registryGet(registry, id) === (entity as unknown), 'selected Source registry member differs')
      const stamp = captureManagerPlanningAllocation(a.manager, entity as unknown as Entity, registry)
      try {
        const reference = apply(refMember, a.references, [entity]) as AuthorityRuntimeReferenceCandidateRow | null
        check(
          reference &&
            reference.actor === entity &&
            reference.row.active &&
            reference.row.type === source.type &&
            reference.row.prototypeId === source.prototypeId,
          'selected active Source Reference differs',
        )
        append(selected, { entity, source, content, registry, stamp, reference })
      } catch (error) {
        disposeManagerPlanningAllocation(a.manager, stamp)
        throw error
      }
      if (entity !== o.actor) {
        const view = apply(itemView, a.ownership, [source.sourcePath, draft]) as ReturnType<
          InventoryOwnership['itemView']
        >
        check(
          view &&
            view.entity === entity &&
            !view.destroyed &&
            view.map === a.map &&
            view.projectedInventory &&
            view.parent === content.actorSource.sourcePath &&
            view.invLocation === signed(field(source.fields, 'ITEM_INV_LOCATION')),
          'selected item is outside its genuine unchanged Source held role',
        )
        const parts = readAuthorityRawPlanningRecord(raw, source.raw)
        for (let i = 0; i < parts.length; i++) {
          const pair = parts[i]!
          check(typeof pair[0] === 'string', 'Source component name required')
          const key = (apply(stringLower, pair[0][0]!, []) as string) + (apply(stringSlice, pair[0], [1]) as string)
          if (pair[0] === 'Ammo') {
            const managed = readInventoryNativePlanningAmmo(a.ownership, entity as ItemEntity)
            if (managed) {
              const expected = pair[1] as Record<string, unknown>
              check(
                field(expected, 'type') === managed.type,
                'Source Ammo subtype differs from its actual quantity owner',
              )
              physical(field(entity, key), { ...expected, quantity: managed.quantity }, raw)
            } else physical(field(entity, key), pair[1], raw)
          } else physical(field(entity, key), pair[1], raw)
        }
      }
      return source
    }
    const fields = (entity: AuthorityEntity) => sourceFor(entity).fields
    const reviewTargetGold = (entity: ItemEntity) => {
      live()
      check(!pcTarget && draft !== undefined, 'actual NPC Gold invocation required')
      const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityOriginalNativeTargetHeldGold
      read(o.world, this, targetActor, entity, draft)
    }
    const reviewTargetOrdinary = (entity: ItemEntity) => {
      live()
      check(!pcTarget && draft !== undefined, 'actual NPC ordinary inventory invocation required')
      return (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalNativeTargetOrdinaryHeldWeight(o.world, this, targetActor, entity, draft)
    }
    const selectTarget = (): AuthorityEntity => {
      live()
      for (let i = 0; i < selected.length; i++) if (selected[i]!.entity === targetActor) return targetActor
      if (pcTarget && this.#targetMotion)
        apply(definingTargetMotionMetadata(), undefined, [this.#targetMotion, a, o.world, draft])
      if (!pcTarget) {
        const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
            .readAuthorityOriginalSourceAttackTargetInputMetadata,
          view = read(o.world, this, targetActor)
        check(view.actor === targetActor, 'actual declared NPC target required')
        targetContent = view.metadata
        apply(metadataRead, undefined, [
          targetContent,
          { sources: o.sources, manager: a.manager, map: a.map, actor: targetActor },
        ])
      }
      const entity = targetActor,
        id = field(entity, 'id'),
        sourcePath = field(entity, 'sourcePath'),
        base = field(entity, 'base'),
        type = pcTarget ? 'Pc' : 'Npc',
        prototype = pcTarget ? 16086 : 17190
      check(
        object(entity) &&
          entity !== o.actor &&
          (pcTarget
            ? id === '0' && sourcePath === '16086.json'
            : sourcePath === targetContent?.actorSource.sourcePath) &&
          field(entity, 'manager') === a.manager &&
          field(entity, 'map') === a.map &&
          field(base, 'type') === type &&
          field(base, 'prototype') === prototype,
        'actual controlled PC or declared Source NPC target required',
      )
      const registry = (readOwnedRegistryProperty<string, Entity>(a.manager, 'entities') ??
        field(a.manager, 'entities')) as Manager['entities']
      check(
        typeof id === 'string' && registryGet(registry, id) === (entity as unknown),
        'Source target registry changed',
      )
      const stamp = captureManagerPlanningAllocation(a.manager, entity as unknown as Entity, registry)
      try {
        const reference = apply(refMember, a.references, [entity]) as AuthorityRuntimeReferenceCandidateRow | null,
          resource = apply(resourceRead, undefined, [a.resources, entity, draft]) as AuthorityResourceReading
        // Roster lineage is initial-source; currentIdOrigin is a separate
        // identity field and must not be used as the allocation lineage.
        check(
          reference &&
            reference.actor === entity &&
            reference.row.active &&
            reference.row.type === type &&
            reference.row.prototypeId === prototype &&
            (pcTarget ? reference.row.originKind === 'controlled' : reference.row.originKind === 'initial-source') &&
            resource.profile === (pcTarget ? 'original-pc64' : 'original-npc82-68'),
          'actual Source target Reference and Resource admission required',
        )
        // Temporal operands only. The genuine Resource owner independently
        // authenticates canonical PC64 lineage/stat/flag seeds; current mutable
        // damage remains in its actual ledger, not the raw prototype.
        const off = field(entity, 'scriptOff')
        check(off === undefined || typeof off === 'boolean', 'current PC Script Off DATA required')
        const point = field(base, 'location'),
          x = word(field(point, 'x')),
          y = word(field(point, 'y'))
        targetLocation = freeze({ low: y, high: x })
        let flags = readAuthorityRawPlanningFlags(raw, field(base, 'flags'), baseFlagNames)
        if (off !== undefined) flags = off ? (flags | 2) >>> 0 : (flags & ~2) >>> 0
        for (let index = 0; index < 2; index++) {
          const name = index === 0 ? 'critter' : 'spell',
            component = field(entity, name)
          readAuthorityRawPlanningRecord(raw, component)
          readAuthorityRawPlanningFlags(raw, field(component, 'flags'), [])
        }
        // This is only a passive candidate-prefix fence. It authenticates the
        // real Engine's current Off/attachment/travel/registration tables and
        // grants no script, placement, AID or Resource operation. RNG and the
        // canonical Resource candidate are deliberately outside this prefix.
        if (draft !== undefined) {
          check(engine, 'Source target Engine expired')
          const captured = apply(capturePlanning, engine, [draft]) as ReturnType<
            ScriptEngine['captureNativePlanningState']
          >
          targetPlanning = captured.proof
          for (let index = 0; index < captured.values.off.length; index++) {
            const row = captured.values.off[index]!
            if (row[0] === (pcTarget ? '0' : sourcePath)) flags = row[1] ? (flags | 2) >>> 0 : (flags & ~2) >>> 0
          }
        }
        targetObjectFlags = flags
        append(selected, { entity, source: null, registry, stamp, reference })
        targetSelected = true
      } catch (error) {
        disposeManagerPlanningAllocation(a.manager, stamp)
        throw error
      }
      return entity
    }
    const resources = (entity: AuthorityEntity = o.actor) => {
      live()
      check(entity === o.actor || entity === targetActor, 'foreign Source resource target')
      if (entity === targetActor) selectTarget()
      const value = apply(resourceRead, undefined, [a.resources, entity, draft]) as AuthorityResourceReading,
        expected =
          entity === targetActor
            ? pcTarget
              ? 'original-pc64'
              : 'original-npc82-68'
            : originalSourceNpcCombatResourceProfile(o.metadata.actorSource.prototypeId)
      check(value.profile === expected, 'actual selected Source resource admission required')
      assertAuthorityRawPlanningData(raw)
      return value
    }
    const targetState = () => {
      const entity = selectTarget(),
        state = apply(targetStateRead, undefined, [a.resources, entity, draft]) as ReturnType<
          typeof readOriginalSpellActorState
        >
      check(
        state.type === (pcTarget ? 15 : 16) &&
          state.objectFlags === targetObjectFlags &&
          targetLocation &&
          state.location.low === targetLocation.low &&
          state.location.high === targetLocation.high,
        'actual stationary Source target state required',
      )
      if (observedTargetState)
        check(
          state.objectFlags === observedTargetState.objectFlags &&
            state.location.low === observedTargetState.location.low &&
            state.location.high === observedTargetState.location.high,
          'Source target current flags or stationary location changed during consumed reads',
        )
      else observedTargetState = state
      assertAuthorityRawPlanningData(raw)
      return state
    }
    const targetAid = (): number => {
      const entity = selectTarget(),
        owner = this.#targetAid
      check(owner, 'Source target CurrentAid owner expired')
      const methods = definingTargetAidMethods(),
        value = word(apply(methods.read, undefined, [owner, entity, draft]))
      if (observedTargetAid !== undefined)
        check(
          value === observedTargetAid ||
            (pcTarget && apply(methods.combatRead, undefined, [owner, o.world, draft, observedTargetAid, value])) ||
            (!pcTarget &&
              draft !== undefined &&
              apply(definingDefenderAidRead(), undefined, [
                o.world,
                this,
                targetActor,
                draft,
                observedTargetAid,
                value,
              ])),
          'Source target CurrentAid changed during its consumed reads',
        )
      else observedTargetAid = value
      assertAuthorityRawPlanningData(raw)
      return value
    }
    const observedTargetOffsets: Partial<Record<3 | 4, number>> = {}
    const targetOffset = (key: 3 | 4): number | null => {
      const entity = selectTarget(),
        methods = definingDefenderOffset(),
        offset = apply(methods.readAuthorityOriginalDefenderScreenOffset, undefined, [o.world, this, entity, draft]) as
          | readonly [number, number]
          | null
      if (offset === null) return null
      const value = offset[key - 3]! | 0,
        observed = observedTargetOffsets[key]
      if (observed === undefined) observedTargetOffsets[key] = value
      else
        check(
          value === observed ||
            (draft !== undefined &&
              apply(methods.acceptsAuthorityOriginalDefenderScreenOffsetRead, undefined, [
                o.world,
                this,
                entity,
                draft,
                key,
                observed,
                value,
              ])),
          'Source target offset changed during its consumed read',
        )
      return value
    }
    const targetInt = (id: number): number => {
      selectTarget()
      if (id === 9) {
        const visual = field(targetActor, 'visual'),
          render = field(visual, 'render'),
          flags = field(render, 'flags')
        return readAuthorityRawPlanningFlags(raw, flags, blitFlagNames) | 0
      }
      if (id === 0x101 && pcTarget) return signed(field(field(a.player, 'pc'), 'background'))
      if (id === 0xfd && pcTarget)
        return readAuthorityRawPlanningFlags(raw, field(field(a.player, 'pc'), 'flags'), pcFlagNames) | 0
      if (id === 0xe3 && pcTarget) {
        const value = readAuthorityResourceSourcePcCriticalHitChart(a.resources, targetActor, draft)
        append(checks, () => {
          check(
            readAuthorityResourceSourcePcCriticalHitChart(a.resources, targetActor, draft) === value,
            'Source PC critical-hit chart changed during read',
          )
        })
        return value
      }
      if (id === 0x16) return signed(field(field(targetActor, 'base'), 'nameIndex'))
      if (id === 0x1e) return signed(field(field(targetActor, 'base'), 'material'))
      if (id === 0x14f) return pcTarget ? 15 : 16
      if (id === 1) return targetAid() | 0
      if (!pcTarget && (id === 3 || id === 4)) {
        const value = targetOffset(id)
        if (value !== null) return value
      }
      if (id === 0x13) return targetState().objectFlags | 0
      if (id === 0x14) return targetState().spellFlags
      if (id === 0xda) return targetState().critterFlags
      if (id === 0xdb) return targetState().critterFlags2
      if (id === 0x118 && !pcTarget) {
        const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
          .readAuthorityOriginalSourceNpcImpactFlags
        return read(o.world, this, targetActor, draft) | 0
      }
      if (id === 0x11e && !pcTarget) {
        const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
          .readAuthorityOriginalSourceNpcExperience
        return read(o.world, this, targetActor, draft)
      }
      const definition = originalObjectFieldDefinition(pcTarget ? 15 : 16, id)
      if (definition) check(definition.storage === 'i', 'target integer port cannot consume an array/handle/location')
      const name = definition?.name
      if (name === 'HP_DAMAGE') {
        const r = resources(targetActor)
        return (r.maxHitPoints - r.hitPoints) | 0
      }
      if (name === 'CRITTER_FATIGUE_DAMAGE') {
        const r = resources(targetActor)
        return (r.maxFatigue - r.fatiguePoints) | 0
      }
      if (name === 'CRITTER_INVENTORY_NUM' && !pcTarget) {
        const view = apply(ownerView, a.ownership, [targetActor.sourcePath, draft]) as ReturnType<
          InventoryOwnership['inventoryOwnerView']
        >
        check(view.entity === targetActor, 'actual NPC inventory owner required')
        return signed(view.inventoryIndex)
      }
      if (!pcTarget && name !== undefined) {
        check(targetContent, 'actual captured target Source required')
        return signed(field(targetContent.actorSource.fields, name))
      }
      fail('target field needs its actual current Source owner; prototype/default values are not substituted')
    }
    const worn = (slot: AuthorityOriginalSourceAttackWornSlot): ItemEntity | null => {
      live()
      check(isInteger(slot) && slot >= 1000 && slot <= 1008, 'native worn slot1000..1008 required')
      const actorSource = sourceFor(o.actor),
        view = apply(ownerView, a.ownership, [actorSource.sourcePath, draft]) as ReturnType<
          InventoryOwnership['inventoryOwnerView']
        >
      check(
        view.entity === o.actor && view.inventoryIndex === view.entries.length && view.entries.length <= 1024,
        'complete actual native holder count/list required',
      )
      const held: { id: string; slot: number; location: number }[] = []
      for (let i = 0; i < view.entries.length; i++) {
        const entry = view.entries[i]!,
          item = apply(itemView, a.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>
        check(item, 'actual held entry unavailable')
        append(held, { id: entry.id, slot: entry.slot, location: item.invLocation })
      }
      append(checks, () => {
        const current = apply(ownerView, a.ownership, [actorSource.sourcePath, draft]) as ReturnType<
          InventoryOwnership['inventoryOwnerView']
        >
        check(
          current.entity === o.actor &&
            current.inventoryIndex === view.inventoryIndex &&
            current.entries.length === held.length,
          'held owner prefix changed',
        )
        for (let i = 0; i < held.length; i++) {
          const before = held[i]!,
            row = current.entries[i]!,
            item = apply(itemView, a.ownership, [before.id, draft]) as ReturnType<InventoryOwnership['itemView']>
          check(
            row.id === before.id &&
              row.slot === before.slot &&
              item &&
              !item.destroyed &&
              item.parent === actorSource.sourcePath &&
              item.projectedInventory &&
              item.map === a.map &&
              item.invLocation === before.location,
            'held native slot/list prefix changed',
          )
        }
      })
      for (let i = 0; i < view.entries.length; i++) {
        const entry = view.entries[i]!,
          item = apply(itemView, a.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>
        check(
          item &&
            !item.destroyed &&
            item.parent === actorSource.sourcePath &&
            item.projectedInventory &&
            item.map === a.map,
          'actual native held entry differs',
        )
        // Return FIRST slot match regardless of type; native callers decide it.
        if (item.invLocation === slot) {
          sourceFor(item.entity)
          physical(field(item.entity, 'item'), sourceFor(item.entity).raw.Item, raw)
          return item.entity
        }
      }
      return null
    }
    const targetWorn = (slot: AuthorityOriginalSourceAttackWornSlot): ItemEntity | null => {
      live()
      check(
        isInteger(slot) && slot >= 1000 && slot <= 1008 && draft !== undefined,
        'active native target worn slot1000..1008 required',
      )
      const actor = selectTarget(),
        critter = field(actor, 'critter'),
        managed = field(critter, 'equipmentSupported')
      check(managed === undefined || managed === false, 'authored PC equipment requires its genuine equipment ledger')
      // The native inventory view belongs to this invocation, rather than the
      // retained Source recipe. Registration finalization replaces its private
      // candidate owner table (prepareNativeOwnerDraft), even when the selected
      // wearer's entries are unchanged. Review the full passive view on each
      // read and close, retaining selected Source allocations separately below.
      const readHeld = () => {
        const inventoryRaw = createAuthorityRawPlanningData()
        try {
          return readInventoryNativePlanningHeld(a.ownership, inventoryRaw, actor, draft)
        } finally {
          disposeAuthorityRawPlanningData(inventoryRaw)
        }
      }
      const held = readHeld()
      check(
        held.actor === actor && held.ownerId === (pcTarget ? '16086.json' : targetActor.sourcePath),
        'actual complete target native inventory required',
      )
      const registry = (readOwnedRegistryProperty<string, Entity>(a.manager, 'entities') ??
        field(a.manager, 'entities')) as Manager['entities']
      for (let i = 0; i < held.items.length; i++) {
        const item = held.items[i]!,
          entity = item.entity
        let known = false
        for (let j = 0; j < selected.length; j++)
          if (selected[j]!.entity === entity) {
            known = true
            break
          }
        if (known) continue
        const type = field(field(entity, 'base'), 'type'),
          ownedGold = !pcTarget && type === 'Gold',
          ownedOrdinary = !pcTarget && ['Food', 'Generic', 'Written'].includes(type as string)
        if (!pcTarget && !ownedGold && !ownedOrdinary) {
          sourceFor(entity)
          continue
        }
        if (ownedGold) {
          reviewTargetGold(entity as ItemEntity)
          append(checks, () => reviewTargetGold(entity as ItemEntity))
        }
        if (ownedOrdinary) {
          reviewTargetOrdinary(entity as ItemEntity)
          append(checks, () => {
            reviewTargetOrdinary(entity as ItemEntity)
          })
        }
        const id = field(entity, 'id')
        check(
          typeof id === 'string' &&
            field(entity, 'manager') === a.manager &&
            registryGet(registry, id) === (entity as unknown),
          'actual held PC item allocation required',
        )
        const stamp = captureManagerPlanningAllocation(a.manager, entity as unknown as Entity, registry)
        try {
          const reference = apply(refMember, a.references, [entity]) as AuthorityRuntimeReferenceCandidateRow | null
          check(
            reference && reference.actor === entity && reference.row.active,
            'actual held PC item Reference required',
          )
          // Undefined Source marks an ownership-only item. Its lifetime is
          // pinned, but no NPC Source item fields/weapon permission are granted.
          append(selected, { entity, source: undefined, registry, stamp, reference })
        } catch (error) {
          disposeManagerPlanningAllocation(a.manager, stamp)
          throw error
        }
      }
      append(checks, () => {
        const current = readHeld()
        check(
          current.actor === actor &&
            current.ownerId === held.ownerId &&
            current.inventoryIndex === held.inventoryIndex &&
            current.items.length === held.items.length,
          'PC worn inventory prefix changed',
        )
        for (let i = 0; i < held.items.length; i++) {
          const before = held.items[i]!,
            after = current.items[i]!
          check(
            before.id === after.id &&
              before.slot === after.slot &&
              before.invLocation === after.invLocation &&
              before.entity === after.entity,
            'PC worn item prefix changed',
          )
        }
      })
      //4649C0 returns the first matching entry, including a non-Armor item.
      // NPC items above have their own captured Source partition and full
      // physical review. The PC's ownership-only entry grants no such fields.
      for (let i = 0; i < held.items.length; i++)
        if (held.items[i]!.invLocation === slot) {
          if (!pcTarget) {
            check(
              field(field(held.items[i]!.entity, 'base'), 'type') !== 'Gold',
              'ordinary Gold cannot supply worn item Source fields',
            )
            return held.items[i]!.entity as ItemEntity
          }
          fail('present Source PC equipped item requires its original Item metadata owner')
        }
      return null
    }
    const encumbrance = (entity: AuthorityEntity = o.actor): OriginalEncumbranceLevel => {
      live()
      check(
        entity === o.actor || (entity === targetActor && !pcTarget),
        'actual selected Source NPC carrying actor required',
      )
      const actorSource = sourceFor(entity),
        owner = apply(ownerView, a.ownership, [actorSource.sourcePath, draft]) as ReturnType<
          InventoryOwnership['inventoryOwnerView']
        >
      check(
        owner.entity === entity && owner.inventoryIndex === owner.entries.length && owner.entries.length <= 1024,
        'complete current native carrying list/count required',
      )
      const rows: { id: string; slot: number; entity: ItemEntity; location: number; quantity: number | null }[] = []
      let weight = 0
      for (let i = 0; i < owner.entries.length; i++) {
        const entry = owner.entries[i]!,
          view = apply(itemView, a.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>
        check(
          entry.slot === i &&
            view &&
            !view.destroyed &&
            view.parent === actorSource.sourcePath &&
            view.projectedInventory &&
            view.map === a.map,
          'native current carrying membership/order differs',
        )
        if (!pcTarget && entity === targetActor && field(field(view.entity, 'base'), 'type') === 'Gold') {
          //461370 returns literal0 for genuine Gold before querying weight,
          // quantity or aptitude. Its separate owner supplies lifetime only.
          reviewTargetGold(view.entity)
          append(carryingTails, () => reviewTargetGold(view.entity))
          append(rows, {
            id: entry.id,
            slot: entry.slot,
            entity: view.entity,
            location: view.invLocation,
            quantity: null,
          })
          continue
        }
        if (
          !pcTarget &&
          entity === targetActor &&
          ['Food', 'Generic', 'Written'].includes(field(field(view.entity, 'base'), 'type') as string)
        ) {
          const value = reviewTargetOrdinary(view.entity)
          check(
            isInteger(value) && value >= 0 && value <= 0x7fffffff && weight <= 0x7fffffff - value,
            'current ordinary carrying weight exceeds signed32',
          )
          weight += value
          append(carryingTails, () => {
            check(
              reviewTargetOrdinary(view.entity) === value,
              'ordinary carried Source weight changed during consumed reads',
            )
          })
          append(rows, {
            id: entry.id,
            slot: entry.slot,
            entity: view.entity,
            location: view.invLocation,
            quantity: null,
          })
          continue
        }
        const source = sourceFor(view.entity),
          baseWeight = signed(field(source.fields, 'ITEM_WEIGHT')),
          adjustment = signed(field(source.fields, 'ITEM_MAGIC_WEIGHT_ADJ'))
        check(
          baseWeight >= 0 && adjustment === 0,
          'current carrying requires authenticated nonnegative zero-magic-adjustment Source weight',
        )
        // 461590 scales only this adjustment. Literal native zero remains
        // zero even for nonneutral complexity; no aptitude value is invented.
        let quantity: number | null = null
        if (source.type === 'Ammo') {
          const managed = readInventoryNativePlanningAmmo(a.ownership, view.entity, draft)
          if (managed) {
            quantity = signed(managed.quantity)
            check(
              quantity >= 0 && managed.type === field(field(source.raw, 'Ammo'), 'type'),
              'carrying Ammo requires its actual same-draft quantity/subtype',
            )
            append(carryingTails, () => {
              const after = readInventoryNativePlanningAmmo(a.ownership, view.entity, draft)
              check(
                after && after.quantity === quantity && after.type === managed.type,
                'managed carrying Ammo changed during consumed reads',
              )
            })
          } else {
            const table = field(a.ownership, 'items'),
              record = registryGet(table as InventoryOwnership['items'], source.sourcePath) as ItemRecord | undefined
            check(
              record &&
                field(record, 'entity') === view.entity &&
                apply(unmanagedAmmo, undefined, [a.ownership, record]) === true,
              'current carrying requires genuine managed or immutable unmanaged Ammo',
            )
            quantity = signed(field(field(view.entity, 'ammo'), 'quantity'))
            check(
              quantity >= 0 && quantity === signed(field(record, 'quantity')),
              'immutable initial Ammo quantity differs',
            )
            append(carryingTails, () => {
              check(
                field(a.ownership, 'items') === table &&
                  registryGet(table as InventoryOwnership['items'], source.sourcePath) === record &&
                  apply(unmanagedAmmo, undefined, [a.ownership, record]) === true,
                'initial carrying Ammo became managed or changed',
              )
              check(
                field(field(view.entity, 'ammo'), 'quantity') === quantity,
                'initial carrying Ammo quantity changed',
              )
            })
          }
        }
        const value = originalInventoryItemWeight({
          type: source.type as OriginalInventoryItemType,
          baseWeight,
          effectiveMagicWeightAdjustment: 0,
          ammoQuantity: quantity,
        })
        check(
          isInteger(value) && value >= 0 && value <= 0x7fffffff && weight <= 0x7fffffff - value,
          'current carrying total exceeds the supported signed32 profile',
        )
        weight += value
        append(rows, { id: entry.id, slot: entry.slot, entity: view.entity, location: view.invLocation, quantity })
      }
      append(checks, () => {
        const current = apply(ownerView, a.ownership, [actorSource.sourcePath, draft]) as ReturnType<
          InventoryOwnership['inventoryOwnerView']
        >
        check(
          current.entity === entity &&
            current.inventoryIndex === owner.inventoryIndex &&
            current.entries.length === rows.length,
          'current carrying owner prefix changed',
        )
        for (let i = 0; i < rows.length; i++) {
          const before = rows[i]!,
            entry = current.entries[i]!,
            view = apply(itemView, a.ownership, [before.id, draft]) as ReturnType<InventoryOwnership['itemView']>
          check(
            entry.id === before.id &&
              entry.slot === before.slot &&
              view &&
              view.entity === before.entity &&
              !view.destroyed &&
              view.parent === actorSource.sourcePath &&
              view.projectedInventory &&
              view.map === a.map &&
              view.invLocation === before.location,
            'current carrying item prefix changed',
          )
        }
      })
      // Use the same genuine Resource Source raw/effect recipe that supplies
      // HP/FT maxima, rather than ordinary-stat defaults or a cached band.
      const capacity = apply(sourceCarry, undefined, [a.resources, entity, draft]) as number
      check(
        isInteger(capacity) && capacity >= 300 && capacity <= 10000,
        'effective Source NPC carrying capacity is unsupported',
      )
      assertAuthorityRawPlanningData(raw)
      return originalEncumbranceLevel(weight, capacity)
    }
    const controlledPcFlags = () => {
      live()
      const value = apply(resourceRead, undefined, [a.resources, a.player, draft]) as AuthorityResourceReading
      check(value.profile === 'original-pc64', 'actual controlled Source PC flag projection required')
      const flags = readAuthorityRawPlanningFlags(raw, field(field(a.player, 'pc'), 'flags'), pcFlagNames) | 0
      assertAuthorityRawPlanningData(raw)
      return flags
    }
    const scope: AuthorityOriginalSourceAttackReadScope = freeze({
      actor: () => {
        live()
        sourceFor(o.actor)
        return o.actor
      },
      target: selectTarget,
      resources,
      worn,
      targetWorn,
      encumbrance,
      controlledPcFlags,
      //49B290 reads prototype handle150, resolves its immutable ID and
      // subtracts20. The controlled PC is joined to its canonical PC64
      // Resource lineage plus actual allocation/Reference, not a caller ID.
      basicPrototype: (entity: AuthorityEntity) => {
        live()
        if (entity === targetActor) {
          selectTarget()
          resources(entity)
          return signed(field(field(entity, 'base'), 'prototype')) - 20
        }
        return sourceFor(entity).prototypeId - 20
      },
      intField: (entity: AuthorityEntity, id: number) => {
        live()
        check(isInteger(id) && id >= 1 && id <= 0x14f, 'native field ID required')
        if (entity === targetActor) return targetInt(id)
        const source = sourceFor(entity)
        if (id === 0x14f) return source.typeId
        const definition = originalObjectFieldDefinition(source.typeId, id)
        check(definition, 'native field is absent from this actual object schema')
        check(definition.storage === 'i', 'integer port cannot consume a handle/array field')
        const name = definition.name
        if (entity === o.actor && (id === 1 || id === 3 || id === 4 || id === 0xda || id === 0xdb || id === 0x14)) {
          // Source metadata owns the immutable seed. Once paired, the genuine
          // Native owner supplies current words even when this actor is the
          // recipient of another NPC's callback. This is a read, not a grant.
          const current = apply(definingSourceActorWords(), undefined, [
            o.world,
            entity,
            draft,
          ]) as ReturnType<SourceActorWordsReader>
          if (current) {
            const value =
              id === 1
                ? current.currentAid
                : id === 3
                  ? current.screenOffset[0]
                  : id === 4
                    ? current.screenOffset[1]
                    : id === 0xda
                      ? current.critterFlags
                      : id === 0xdb
                        ? current.critterFlags2
                        : current.spellFlags
            return value | 0
          }
        }
        if (entity === o.actor) {
          if (name === 'NPC_FLAGS') {
            const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
                .readAuthorityOriginalSourceNativeNpcFlags,
              value = read(o.world, this, entity, draft)
            if (value !== null) return value | 0
          }
          if (name === 'HP_DAMAGE') {
            const r = resources()
            return (r.maxHitPoints - r.hitPoints) | 0
          }
          if (name === 'CRITTER_FATIGUE_DAMAGE') {
            const r = resources()
            return (r.maxFatigue - r.fatiguePoints) | 0
          }
          if (name === 'CRITTER_INVENTORY_NUM') {
            const v = apply(ownerView, a.ownership, [source.sourcePath, draft]) as ReturnType<
              InventoryOwnership['inventoryOwnerView']
            >
            check(v.entity === entity, 'actual owner changed')
            return signed(v.inventoryIndex)
          }
        }
        if (source.type === 'Ammo' && name === 'AMMO_QUANTITY') {
          const managed = readInventoryNativePlanningAmmo(a.ownership, entity as ItemEntity, draft)
          if (managed) return signed(managed.quantity)
        }
        return signed(field(source.fields, name))
      },
      npcArmorSource: (entity: AuthorityEntity) => {
        live()
        check(
          draft !== undefined && entity !== a.player && (entity === o.actor || entity === targetActor),
          'actual selected NPC armor operand and draft required',
        )
        const source = sourceFor(entity),
          terms = readAuthorityResourceSourceNpcArmorClass(a.resources, entity, draft),
          base = field(entity, 'base'),
          stats = field(field(entity, 'critter'), 'stats')
        check(
          source.typeId === 16 &&
            signed(field(base, 'armorClass')) === terms.base &&
            signed(field(stats, 'dexterity')) === terms.rawDexterity,
          'NPC armor physical/source projection differs',
        )
        // The independent Resource owner validates the raw race projection;
        // retain its actual converted DATA cell through Native commit/undo too.
        field(stats, 'race')
        assertAuthorityRawPlanningData(raw)
        return terms
      },
      intArrayField: (entity: AuthorityEntity, id: number, index: number) => {
        live()
        check(isInteger(id) && id >= 1 && id <= 0x14f, 'native array field ID required')
        check(entity !== a.player, 'target arrays require their effective current Source stat owner')
        const source = sourceFor(entity),
          definition = originalObjectFieldDefinition(source.typeId, id)
        check(definition, 'native array field is absent from actual schema')
        check(definition.storage === 'a4', 'array port requires a native signed32 array')
        return sparseCell(field(source.fields, definition.name), index, raw)
      },
      location: (entity: AuthorityEntity) => {
        live()
        if (entity === targetActor) return targetState().location
        if (entity === o.actor) {
          sourceFor(entity)
          return apply(sourceInputPose, this, [o.metadata, o.world, entity, draft]).location
        }
        const value = field(fields(entity), 'LOCATION')
        check(object(value) && field(value, 'kind') === 'int64', 'explicit native location required')
        return freeze({ low: word(field(value, 'low')), high: word(field(value, 'high')) })
      },
      weapon: (entity: ItemEntity) => {
        live()
        const source = sourceFor(entity)
        if (source.type !== 'Weapon') return null
        const integers = create(null) as Record<OriginalWeaponAttackScalar, number>
        for (let i = 0; i < weaponScalars.length; i++) {
          const name = weaponScalars[i]!
          define(integers, name, {
            __proto__: null,
            value: signed(field(source.fields, name)),
            enumerable: true,
          } as PropertyDescriptor)
        }
        const array = (name: string) => {
          const original = field(source.fields, name),
            values: [number, number, number, number, number] = [0, 0, 0, 0, 0]
          for (let i = 0; i < 5; i++) values[i] = sparseCell(original, i, raw)
          return freeze({ raw: original as OriginalSparseArray | null, nativeValues: freeze(values) })
        }
        return freeze({
          profile: 'original-source-weapon-attack-fields-v1',
          sourceId: source.sourcePath,
          objectId: source.sourcePath,
          allocationId: field(entity, 'id') as string,
          prototypeId: source.prototypeId,
          contentIdentity: o.metadata.identity,
          sourceSha256: source.mobile.sha256,
          prototypeSha256: source.prototype.sha256,
          integers: freeze(integers),
          damageLower: array('WEAPON_DAMAGE_LOWER_IDX'),
          damageUpper: array('WEAPON_DAMAGE_UPPER_IDX'),
          magicDamageAdjustment: array('WEAPON_MAGIC_DAMAGE_ADJ_IDX'),
        })
      },
    })
    const ports = inputPorts(scope),
      cursor: ActiveReview = { draft, scope: ports.scope, raw, selected, data: null, arming: false }
    try {
      try {
        check(engine && field(a.scripts, 'engine') === engine, 'Source Script Engine binding changed')
        if (descriptor(a.map, 'entityManager'))
          check(
            readAuthorityRawPlanningOwn(raw, a.map, 'entityManager') === a.manager,
            'Source map Manager DATA differs',
          )
        else {
          check(ownPrototype(a.map) === GameMap.prototype, 'genuine Source GameMap Manager getter required')
          pinAuthorityRawPlanningAccessor(raw, GameMap.prototype, 'entityManager', mapManagerGetter)
          readAuthorityRawPlanningOwn(raw, a.map, 'entityManager')
          check(field(field(a.map, 'world'), 'entityManager') === a.manager, 'Source world Manager DATA differs')
        }
        this.#bindings()
        if (draft !== undefined) apply(assertDraft, engine, [draft])
        apply(hostWorld, o.host, [a.ownership])
        revision = apply(refRevision, a.references, []) as object
        sourceFor(o.actor)
        actorPose = apply(sourceInputPose, this, [
          o.metadata,
          o.world,
          o.actor,
          draft,
        ]) as AuthorityOriginalSourceAttackPoseProjection
        apply(actorPhysical, undefined, [o.metadata, this, o.world, o.actor, draft, raw])
        resources()
        check(!this.#currentReview, 'Source invocation already active')
        this.#currentReview = cursor
        try {
          result = body(ports.scope)
          check(!isPromise(result), 'Source input consumer must finish synchronously')
        } finally {
          this.#currentReview = null
          ports.revoke()
        }
      } catch (value) {
        error(value)
      }
      // Semantic/provider closes precede the final passive table/DATA/stamps.
      for (let i = 0; i < selected.length; i++) {
        const row = selected[i]!
        close(() => {
          const current = apply(refMember, a.references, [row.entity]) as AuthorityRuntimeReferenceCandidateRow | null
          check(
            current && current.actor === row.entity && current.row === row.reference.row && current.row.active,
            'selected Source Reference changed',
          )
        })
        if (row.source && row.entity !== o.actor)
          close(() =>
            check(
              apply(itemMetadata, undefined, [row.content ?? o.metadata, row.entity as ItemEntity]) === row.source,
              'selected Source item metadata changed',
            ),
          )
        if (row.source === null)
          close(() => {
            targetState()
            resources(targetActor)
          })
      }
      for (let i = 0; i < checks.length; i++) close(checks[i]!)
      close(() => this.#bindings())
      close(() => resources())
      if (revision)
        close(() => check(apply(refRevision, a.references, []) === revision, 'Source Reference world changed'))
      if (draft !== undefined) close(() => apply(assertDraft, engine, [draft]))
      // Reached target words close AFTER all full Source/Reference suppliers.
      // CurrentAid's defining peek still reviews its captured Source operands;
      // treat it as a consistency read, then use private metadata and Raw below.
      if (observedTargetState)
        close(() => {
          targetState()
        })
      if (observedTargetAid !== undefined)
        close(() => {
          const owner = this.#targetAid
          check(owner, 'Source target CurrentAid owner expired')
          const methods = definingTargetAidMethods(),
            current = apply(methods.peek, undefined, [owner, targetActor, draft]) as number
          check(
            current === observedTargetAid ||
              (pcTarget && apply(methods.combatRead, undefined, [owner, o.world, draft, observedTargetAid, current])) ||
              (!pcTarget &&
                draft !== undefined &&
                apply(definingDefenderAidRead(), undefined, [
                  o.world,
                  this,
                  targetActor,
                  draft,
                  observedTargetAid,
                  current,
                ])),
            'Source target CurrentAid changed after its consumed read',
          )
        })
      for (const key of [3, 4] as const)
        if (observedTargetOffsets[key] !== undefined)
          close(() => {
            check(targetOffset(key) !== null, 'Source target offset owner retired after its consumed read')
          })
      // This reader, Resource metadata and Host metadata are defining private
      // liveness checks. No successful resource/state verdict is cached.
      close(() => {
        const current = apply(definingWorld(), undefined, [o.world]) as WorldOwners
        for (let i = 0; i < worldKeys.length; i++) {
          const key = worldKeys[i]!
          check(current[key] === a[key], 'Source World owner tuple changed')
        }
      })
      close(() => apply(hostMetadata, o.host, [a.ownership]))
      close(() =>
        apply(resourceMetadata, undefined, [
          a.resources,
          a.map,
          o.metadata.actorSource.sourcePath,
          o.actor,
          originalSourceNpcCombatResourceProfile(o.metadata.actorSource.prototypeId),
        ]),
      )
      if (targetSelected)
        close(() =>
          apply(resourceMetadata, undefined, [
            a.resources,
            a.map,
            pcTarget ? '0' : targetActor.sourcePath,
            targetActor,
            pcTarget ? 'original-pc64' : 'original-npc82-68',
          ]),
        )
      close(() => {
        check(
          this.#targetAid && apply(definingTargetAid(), undefined, [o.world]) === this.#targetAid,
          'Source target CurrentAid owner changed',
        )
        apply(definingTargetAidMethods().metadata, undefined, [this.#targetAid, a.resources])
      })
      if (revision) close(() => check(refCurrent(a.references, revision!), 'Source Reference table expired'))
      if (targetContent)
        close(() => {
          const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
            .readAuthorityOriginalSourceAttackTargetInputMetadata
          check(read(o.world, this, targetActor).metadata === targetContent, 'Source target metadata was superseded')
          apply(metadataRead, undefined, [
            targetContent,
            { sources: o.sources, manager: a.manager, map: a.map, actor: targetActor },
          ])
        })
      for (let i = 0; i < carryingTails.length; i++) close(carryingTails[i]!)
      if (targetSelected && pcTarget)
        close(() => {
          check(
            apply(definingTargetMotion(), o.world, []) === this.#targetMotion,
            'Source target PC motion owner changed',
          )
          if (this.#targetMotion)
            apply(definingTargetMotionMetadata(), undefined, [this.#targetMotion, a, o.world, draft])
        })
      if (targetPlanning) close(() => apply(assertPlanning, engine, [targetPlanning, draft]))
      close(() =>
        check(this.#options === o && this.#owners === a, 'Source input service retired during target suppliers'),
      )
      if (actorPose)
        close(() => {
          const current = apply(sourceInputPose, this, [
            o.metadata,
            o.world,
            o.actor,
            draft,
          ]) as AuthorityOriginalSourceAttackPoseProjection
          check(
            current.physicalIdentity === actorPose!.physicalIdentity &&
              current.physicalLocation.low === actorPose!.physicalLocation.low &&
              current.physicalLocation.high === actorPose!.physicalLocation.high,
            'Source actor physical placement changed during suppliers',
          )
        })
      close(() => assertAuthorityRawPlanningData(raw))
      for (let i = 0; i < selected.length; i++) {
        const row = selected[i]!
        close(() =>
          assertManagerPlanningAllocation(a.manager, row.stamp, row.entity as unknown as Entity, row.registry),
        )
      }
      if (failed) throw fault
      return result as T
    } finally {
      this.#currentReview = null
      ports.revoke()
      active = false
      let retained = false
      try {
        if (targetPlanning) apply(releasePlanning, engine, [targetPlanning])
        const row = cursor.data
        if (row && row.phase === 'active' && !failed) {
          const pins: PlanningPin[] = []
          for (let i = 0; i < selected.length; i++) {
            const p = selected[i]!
            append(
              pins,
              freeze({ entity: new NativeWeakRef(p.entity), registry: new NativeWeakRef(p.registry), stamp: p.stamp }),
            )
          }
          row.pins = freeze(pins)
          row.phase = 'retained'
          retained = true
        } else if (row) this.#releasePlanningData(row)
      } finally {
        if (!retained) {
          const row = cursor.data
          if (row && row.phase !== 'released') this.#releasePlanningData(row)
          for (let i = 0; i < selected.length; i++) disposeManagerPlanningAllocation(a.manager, selected[i]!.stamp)
          disposeAuthorityRawPlanningData(raw)
        }
        this.#busy = false
      }
    }
  }
  dispose(): void {
    check(!this.#busy, 'cannot dispose an active Source input query')
    apply(planningEach, this.#planningData, [(row: PlanningData) => this.#releasePlanningData(row)])
    this.#options = null
    this.#owners = null
    this.#targetAid = null
    this.#targetMotion = null
    this.#pose = null
    this.#poseRetired = true
  }
}
const sourceInputMetadata = AuthorityOriginalSourceAttackInputs.prototype.assertMetadata,
  sourceInputBindings = AuthorityOriginalSourceAttackInputs.prototype.assertBindings,
  sourceInputReview = AuthorityOriginalSourceAttackInputs.prototype.withReview
export function assertAuthorityOriginalSourceAttackInputBindings(
  owner: AuthorityOriginalSourceAttackInputs,
  world: AuthorityOriginalSpellWorld,
): void {
  apply(sourceInputBindings, owner, [world])
}
export function withAuthorityOriginalSourceAttackInputs<T>(
  owner: AuthorityOriginalSourceAttackInputs,
  draft: ScriptTransactionDraft | undefined,
  body: (scope: AuthorityOriginalSourceAttackReadScope) => T,
  target?: AuthorityEntity,
): T {
  return apply(sourceInputReview, owner, [draft, body, target]) as T
}

/** Defining private metadata fence only; full Source and selected-operation
 * admission remain independent requirements. */
export function assertAuthorityOriginalSourceAttackInputMetadata(
  owner: AuthorityOriginalSourceAttackInputs,
  world: AuthorityOriginalSpellWorld,
): void {
  apply(sourceInputMetadata, owner, [world])
}

const sourceInputPose = AuthorityOriginalSourceAttackInputs.prototype.physicalPose,
  sourceInputBindPose = AuthorityOriginalSourceAttackInputs.prototype.bindPose,
  sourceInputRetirePose = AuthorityOriginalSourceAttackInputs.prototype.retireFailedPoseBinding
export function readAuthorityOriginalSourceAttackInputPhysicalPose(
  owner: AuthorityOriginalSourceAttackInputs,
  metadata: OriginalNpcEquipmentContent,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalSourceAttackPoseProjection {
  return apply(sourceInputPose, owner, [metadata, world, actor, draft])
}
export function bindAuthorityOriginalSourceAttackInputPose(
  owner: AuthorityOriginalSourceAttackInputs,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
): void {
  apply(sourceInputBindPose, owner, [native, world])
}
export function retireAuthorityOriginalSourceAttackInputPoseBinding(
  owner: AuthorityOriginalSourceAttackInputs,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
): void {
  apply(sourceInputRetirePose, owner, [native, world])
}

const sourceInputContentMetadata = AuthorityOriginalSourceAttackInputs.prototype.assertContentBindings
/** Defining private identity/lifetime only. No Source or writer permission. */
export function assertAuthorityOriginalSourceAttackInputContentBindings(
  owner: AuthorityOriginalSourceAttackInputs,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  sources: OriginalGroundSources,
  metadata: OriginalNpcEquipmentContent,
): void {
  apply(sourceInputContentMetadata, owner, [world, actor, sources, metadata])
}

const sourceInputActive = AuthorityOriginalSourceAttackInputs.prototype.withActiveReview,
  sourceInputPlanningCapture = AuthorityOriginalSourceAttackInputs.prototype.capturePlanningData,
  sourceInputPlanningAssert = AuthorityOriginalSourceAttackInputs.prototype.assertPlanningData,
  sourceInputPlanningRelease = AuthorityOriginalSourceAttackInputs.prototype.releasePlanningData
export function withAuthorityOriginalSourceAttackActiveInputs<T>(
  owner: AuthorityOriginalSourceAttackInputs,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  body: (scope: AuthorityOriginalSourceAttackReadScope) => T,
): T {
  return apply(sourceInputActive, owner, [world, draft, body]) as T
}
const sourceInputClosed = AuthorityOriginalSourceAttackInputs.prototype.assertClosedForInterruption
export function assertAuthorityOriginalSourceAttackInputsClosed(
  owner: AuthorityOriginalSourceAttackInputs,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): void {
  apply(sourceInputClosed, owner, [world, native, draft])
}
export function captureAuthorityOriginalSourceAttackPlanningData(
  owner: AuthorityOriginalSourceAttackInputs,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalSourceAttackPlanningData {
  return apply(sourceInputPlanningCapture, owner, [world, draft])
}
export function assertAuthorityOriginalSourceAttackPlanningData(
  owner: AuthorityOriginalSourceAttackInputs,
  token: AuthorityOriginalSourceAttackPlanningData,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  apply(sourceInputPlanningAssert, owner, [token, world, draft])
}
export function releaseAuthorityOriginalSourceAttackPlanningData(
  owner: AuthorityOriginalSourceAttackInputs,
  token: AuthorityOriginalSourceAttackPlanningData,
): void {
  apply(sourceInputPlanningRelease, owner, [token])
}

const inputPlanningContent = AuthorityOriginalSourceAttackInputs.prototype.planningContentOwners
export function readAuthorityOriginalSourceAttackInputPlanningContent(
  owner: AuthorityOriginalSourceAttackInputs,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): ReturnType<AuthorityOriginalSourceAttackInputs['planningContentOwners']> {
  return apply(inputPlanningContent, owner, [world, native])
}

const sourceFixedMovement = AuthorityOriginalSourceAttackInputs.prototype.readMovementTerms
export function readAuthorityOriginalSourceAttackMovementTerms(
  owner: AuthorityOriginalSourceAttackInputs,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalSourceAttackMovementTerms {
  return apply(sourceFixedMovement, owner, [world, native, capture, draft])
}
