// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import Entity from '../../shared/entity/Entity'
import Manager, {
  matchesManagerNativeRegistrationProxyCheck,
  type StagedEntityRegistration,
} from '../../shared/entity/Manager'
import Prototype, { readPrototypeNativeComponentGetTarget } from '../../shared/entity/Prototype'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import AuthorityRuntimeReferences, {
  assertBoundLightSeedRow,
  assertBoundLightSeedFactsTail,
  latchBoundLightSeedFault,
  readBoundLightSeedSelectedRow,
  reviewBoundLightSeedFactsTail,
  readOriginalLightSeedReferenceMethods,
  type AuthorityRuntimeReferenceBoundLightSeedOperation,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferenceRow,
} from './AuthorityRuntimeReferences'
import {
  assertOriginalObjectLightContent,
  assertOriginalObjectLightOwnerSource,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
  captureOriginalObjectLightEnvelope,
  resolveOriginalObjectLightSlots,
  type OriginalObjectLightSlots,
} from './OriginalObjectLightContent'
import {
  reviewOriginalRuntimeInitialRow,
  isOriginalRuntimeInitialRowsMetadataCallbackFree,
  isOriginalRuntimeInitialRowMetadataCallbackFree,
  type OriginalRuntimeInitialRows,
} from './OriginalRuntimeReferences'
import {
  callbackFreeMetadataWeakMap,
  callbackFreeMetadataWeakRef,
  callbackFreeMetadataCall,
  callbackFreeMetadataMap,
  callbackFreeMetadataArray,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataUnavailable,
} from './AuthorityCallbackFreeMetadata'
import {
  originalStartingInventoryAllocationMember,
  type OriginalStartingInventoryEcsTemplates,
} from './OriginalStartingInventoryEcs'
import AuthorityNpcBirths from './AuthorityNpcBirths'
import type { OriginalGeneratorsContent } from './OriginalGenerators'
import AuthorityItemBirths from './AuthorityItemBirths'
import AuthorityContainerBirths from './AuthorityContainerBirths'
import type AuthorityBloodBirths from './AuthorityBloodBirths'
import {
  assertAuthorityBloodReferenceBindings,
  readAuthorityBloodReferenceMember,
  type AuthorityBloodBirthRestore,
} from './AuthorityBloodBirths'
import AuthorityProjectileBirths, {
  assertAuthorityProjectileReferenceBindings,
  readAuthorityProjectileReferenceMember,
  type AuthorityProjectileBirthRestore,
} from './AuthorityProjectileBirths'
import AuthorityGold, { readAuthorityGoldLightTemplate, type AuthorityGoldLightTemplate } from './AuthorityGold'
import type { GoldOwnershipUniverse } from './InventoryOwnership'
import { sameAuthorityWorld } from './AuthorityWorldScope'

const NAMES =
  'Wall Portal Container Scenery Projectile Weapon Ammo Armor Gold Food Scroll Key KeyRing Written Generic Pc Npc Trap'.split(
    ' ',
  )
const nativeType = (name: string) => NAMES.indexOf(name === 'Keyring' ? 'KeyRing' : name)
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const fail = (detail: string): never => {
  throw Object.assign(new Error(`Authority object light seed: ${detail}`), {
    code: 'UNSUPPORTED_AUTHORITY_OBJECT_LIGHT_SEED',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const identity = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact own data required',
  )
  const out: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    check(d && Object.hasOwn(d, 'value'), 'own data fields required')
    out[key] = d.value
  }
  return out
}
function text(value: unknown): string {
  check(
    typeof value === 'string' &&
      value.length > 0 &&
      value.length <= 8192 &&
      value.trim() === value &&
      !/[\x00-\x1f\x7f]/.test(value),
    'bounded selector required',
  )
  return value
}
function array(value: unknown, maximum: number): readonly unknown[] {
  check(
    Array.isArray(value) &&
      !types.isProxy(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      value.length <= maximum &&
      Reflect.ownKeys(value).length === value.length + 1,
    'bounded dense array required',
  )
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i))
    check(d && Object.hasOwn(d, 'value'), 'own array entries required')
  }
  return value
}
export interface OwnedObjectLightSeedDeclaration {
  readonly kind: 'initial' | 'gold'
  /** Initial sourcePath is a selector, never an allocation grant. */
  readonly sourcePath: string | null
  readonly templateIdentity: string
  readonly slots: OriginalObjectLightSlots
}
export interface OwnedObjectLightSeeds {
  readonly profile: 'owned-five-slot-light-seeds-v1'
  readonly version: 1
  readonly identity: string
  readonly declarations: readonly OwnedObjectLightSeedDeclaration[]
}
const ownedContents = new WeakSet<object>()
/** Authored modern policy from rules/OwnedObjectLightSeeds.json. This parser
 * neither infers missing slots nor creates original-field provenance. */
export function loadOwnedObjectLightSeeds(document: unknown): OwnedObjectLightSeeds | null {
  if (document === null || document === undefined) return null
  const d = data(document, ['format', 'version', 'declarations'])
  check(d.format === 'openarcanum-owned-object-light-seeds' && d.version === 1, 'owned declaration schema')
  const seen = new Set<string>(),
    declarations = array(d.declarations, 100000).map(input => {
      check(input && typeof input === 'object' && !types.isProxy(input), 'owned declaration required')
      const kind = Object.getOwnPropertyDescriptor(input, 'kind')?.value
      check(kind === 'initial' || kind === 'gold', 'owned declaration kind')
      const row = data(
        input,
        kind === 'initial'
          ? ['kind', 'sourcePath', 'templateIdentity', 'slots']
          : ['kind', 'templateIdentity', 'slots'],
      )
      check(identity(row.templateIdentity), 'owned declaration must bind a template digest')
      const sourcePath = kind === 'initial' ? text(row.sourcePath) : null,
        key = JSON.stringify([kind, sourcePath, row.templateIdentity])
      check(!seen.has(key), 'duplicate owned template declaration')
      seen.add(key)
      const slots = array(row.slots, 5).map((input, index) => {
        const slot = data(input, ['slot', 'aid', 'flags', 'color'])
        check(
          slot.slot === index - 1 && uint(slot.aid) && uint(slot.flags) && uint(slot.color) && slot.color <= 0xffffff,
          'five ordered explicit slot/AID/flag/RGB words required',
        )
        return Object.freeze({
          slot: (index - 1) as -1 | 0 | 1 | 2 | 3,
          aid: slot.aid,
          flags: slot.flags,
          color: slot.color,
        })
      })
      check(slots.length === 5, 'all five owned slots are required')
      return Object.freeze({ kind, sourcePath, templateIdentity: row.templateIdentity, slots: Object.freeze(slots) })
    })
  const value: OwnedObjectLightSeeds = Object.freeze({
    profile: 'owned-five-slot-light-seeds-v1',
    version: 1,
    identity: hash(['owned-five-slot-light-seeds-v1', declarations]),
    declarations: Object.freeze(declarations),
  })
  ownedContents.add(value)
  return value
}

/** Scalar canonical PRO source, independently of live quantities/pose or a
 * declaration's own hash. Instance-file bytes are not reconstructed here. */
function prototypeIdentity(actor: AuthorityEntity, manager: Manager): string {
  check(
    actor instanceof Entity && actor.manager === manager && nativeType(actor.base.type) >= 0,
    'real native-family allocation required',
  )
  const prototype = manager.prototypes.get(String(actor.base.prototype))
  check(
    prototype instanceof Prototype &&
      prototype.manager === manager &&
      prototype.base?.prototype === actor.base.prototype,
    'canonical numeric prototype required',
  )
  const seen = new Set<object>()
  let count = 0
  const scalar = (value: unknown): unknown => {
    check(++count <= 1000000, 'bounded canonical prototype source required')
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))
    )
      return value
    check(
      value && typeof value === 'object' && !types.isProxy(value) && !seen.has(value),
      'plain acyclic canonical prototype source required',
    )
    seen.add(value)
    try {
      if (Array.isArray(value)) return array(value, 100000).map(scalar)
      check(
        [Object.prototype, null].includes(Object.getPrototypeOf(value)),
        'plain canonical prototype source required',
      )
      const out: Record<string, unknown> = Object.create(null)
      const keys = Reflect.ownKeys(value)
      check(
        keys.every(key => typeof key === 'string'),
        'string prototype source keys required',
      )
      for (const key of (keys as string[]).sort()) {
        const d = Object.getOwnPropertyDescriptor(value, key)!
        check(Object.hasOwn(d, 'value'), 'prototype source accessors unsupported')
        out[key] = scalar(d.value)
      }
      return out
    } finally {
      seen.delete(value)
    }
  }
  const components = prototype.components.map(token => {
    const name = Entity.componentToName(token),
      component = Reflect.get(prototype, name),
      raw: unknown = component?._originalData
    check(raw && typeof raw === 'object', 'canonical prototype source is missing')
    return [name, scalar(raw)]
  })
  return hash(['owned-initial-object-light-template-v1', actor.base.type, actor.base.prototype, components])
}
export function ownedInitialObjectLightTemplateIdentity(actor: AuthorityEntity, manager: Manager): string {
  check(
    manager instanceof Manager && manager.entities.get(actor.id) === (actor as unknown as Entity),
    'registered owned initial template required',
  )
  manager.captureEntityAllocation(actor as unknown as Entity)
  return prototypeIdentity(actor, manager)
}

export interface AuthorityObjectLightSeed {
  readonly profile: 'authority-object-light-seed-v1'
  readonly version: 1
  readonly identity: string
}
export interface AuthorityObjectLightSeedFacts {
  readonly identity: string
  readonly seed: Readonly<{
    provenance: 'original-fields' | 'owned-five-slots'
    type: string
    typeId: number
    prototypeId: number
    slots: OriginalObjectLightSlots
    currentArt: Readonly<Record<string, unknown>> | null
  }>
}
export interface AuthorityObjectLightSeedContext {
  readonly allocations?: AuthorityRuntimeReferenceCandidate
  readonly registry?: ReadonlyMap<string, Entity>
  readonly registration?: StagedEntityRegistration
  readonly draft?: ScriptTransactionDraft
  readonly ownershipUniverse?: GoldOwnershipUniverse
  /** Exact currency-service restore scope, independently authenticated by Gold. */
  readonly goldOwnershipUniverse?: GoldOwnershipUniverse
  readonly npcOwnershipUniverse?: GoldOwnershipUniverse
  /** Canonical body factory's exact common-registration restore lineage. */
  readonly bloodRestore?: AuthorityBloodBirthRestore
  readonly projectileRestore?: AuthorityProjectileBirthRestore
}
export interface AuthorityObjectLightSeedReadContext {
  readonly actor: AuthorityEntity
  readonly manager: Manager
  readonly references: AuthorityRuntimeReferences
  readonly registry: ReadonlyMap<string, Entity>
  readonly allocations?: AuthorityRuntimeReferenceCandidate
  readonly registration?: StagedEntityRegistration
  readonly phase: 'before' | 'installed'
}
interface WeakContext {
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly allocations?: WeakRef<AuthorityRuntimeReferenceCandidate>
  readonly registration?: WeakRef<StagedEntityRegistration>
  readonly draft?: WeakRef<ScriptTransactionDraft>
  readonly ownershipUniverse?: WeakRef<GoldOwnershipUniverse>
  readonly goldOwnershipUniverse?: WeakRef<GoldOwnershipUniverse>
  readonly npcOwnershipUniverse?: WeakRef<GoldOwnershipUniverse>
  readonly bloodRestore?: WeakRef<AuthorityBloodBirthRestore>
  readonly projectileRestore?: WeakRef<AuthorityProjectileBirthRestore>
}
interface SeedProof {
  readonly owner: WeakRef<AuthorityObjectLightSeeds>
  readonly actor: WeakRef<Entity>
  readonly key: string
  readonly incarnation: number
  readonly context: WeakContext
  readonly facts: AuthorityObjectLightSeedFacts
}
const proofs = new WeakMap<AuthorityObjectLightSeed, SeedProof>()
const reviewers = new WeakMap<
  AuthorityObjectLightSeeds,
  (
    this: AuthorityObjectLightSeeds,
    proof: SeedProof,
    context: AuthorityObjectLightSeedReadContext,
  ) => AuthorityObjectLightSeedFacts
>()

// Defining-owner mint/lookup metadata only. These functions never call the
// inspected seed reader, owner selector, Source callback, hash or Reference
// operation. They grant no world phase or callback-free #facts-tail approval.
const seedMetadataApply = Reflect.apply,
  seedMetadataOwn = Object.getOwnPropertyDescriptor,
  seedMetadataHasOwn = Object.hasOwn,
  seedMetadataProto = Object.getPrototypeOf,
  seedMetadataIsProxy = types.isProxy,
  SeedMetadataWeakMap = WeakMap,
  seedMetadataSet = WeakMap.prototype.set,
  seedMetadataGet = WeakMap.prototype.get,
  seedMetadataDelete = WeakMap.prototype.delete,
  seedMetadataNativeGet = readPrototypeNativeComponentGetTarget,
  seedMetadataProxyMatches = matchesManagerNativeRegistrationProxyCheck,
  seedMetadataFreeze = Object.freeze,
  seedMetadataFrozen = Object.isFrozen,
  seedMetadataDefine = Object.defineProperty,
  seedMetadataObjectPrototype = Object.prototype,
  SeedOwnedWeakRef = WeakRef,
  SeedOwnedError = Error,
  seedMetadataIterator = Symbol.iterator,
  seedOwnedLatchBoundFault = latchBoundLightSeedFault,
  seedMetadataString = String,
  seedMetadataIndexOf = Array.prototype.indexOf,
  seedMetadataMapValues = Map.prototype.values,
  seedMetadataArrayValues = Array.prototype[Symbol.iterator],
  seedMetadataIncludes = Array.prototype.includes,
  seedMetadataArrayPrototype = Array.prototype,
  seedMetadataArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  seedMetadataMapIteratorPrototype = Object.getPrototypeOf(new Map().values()),
  seedMetadataArrayNext = Object.getPrototypeOf([][Symbol.iterator]()).next,
  seedMetadataMapNext = Object.getPrototypeOf(new Map().values()).next,
  seedMetadataIteratorIdentity = Object.getPrototypeOf(seedMetadataMapIteratorPrototype)[seedMetadataIterator]
const seedMetadataUnsupported = {}
interface SeedMintRowMetadata {
  readonly originKind: unknown
  readonly sourceRowKey: unknown
  readonly key: unknown
  readonly incarnation: unknown
}
const seedMintRows = new SeedMetadataWeakMap<object, SeedMintRowMetadata>()
interface SeedProofMint {
  readonly owner: unknown
  readonly actor: unknown
  readonly key: unknown
  readonly incarnation: unknown
  readonly facts: unknown
  readonly context: unknown
  readonly registry: unknown
  readonly allocations: unknown
  readonly registration: unknown
  readonly draft: unknown
  readonly ownershipUniverse: unknown
  readonly goldOwnershipUniverse: unknown
  readonly npcOwnershipUniverse: unknown
  readonly bloodRestore: unknown
  readonly projectileRestore: unknown
}
const seedProofMints = new SeedMetadataWeakMap<object, SeedProofMint>()
/** Capture the literal before the legacy mutable WeakMap.set receives it.
 * Returning the SAME object preserves original set lookup/argument order.
 * This stores mint identity only; all current paths are re-admitted freshly. */
function recordSeedProofMint(
  value: SeedProof,
  cap: AuthorityObjectLightSeed,
  row: AuthorityRuntimeReferenceRow,
): SeedProof {
  try {
    const context = seedMetadataData(value, 'context')
    if (!context || context === seedMetadataUnsupported || seedMetadataIsProxy(context)) return value
    const stamp: SeedProofMint = {
      owner: seedMetadataData(value, 'owner'),
      actor: seedMetadataData(value, 'actor'),
      key: seedMetadataData(value, 'key'),
      incarnation: seedMetadataData(value, 'incarnation'),
      facts: seedMetadataData(value, 'facts'),
      context,
      registry: seedMetadataValue(context, 'registry'),
      allocations: seedMetadataValue(context, 'allocations'),
      registration: seedMetadataValue(context, 'registration'),
      draft: seedMetadataValue(context, 'draft'),
      ownershipUniverse: seedMetadataValue(context, 'ownershipUniverse'),
      goldOwnershipUniverse: seedMetadataValue(context, 'goldOwnershipUniverse'),
      npcOwnershipUniverse: seedMetadataValue(context, 'npcOwnershipUniverse'),
      bloodRestore: seedMetadataValue(context, 'bloodRestore'),
      projectileRestore: seedMetadataValue(context, 'projectileRestore'),
    }
    seedMetadataApply(seedMetadataSet, seedProofMints, [value, stamp])
    recordSeedMintRow(cap, row)
  } catch {}
  return value
}
function seedProofMintCurrent(proof: SeedProof): boolean {
  const stamp = seedMetadataApply(seedMetadataGet, seedProofMints, [proof]) as SeedProofMint | undefined
  if (!stamp) return false
  const fields = ['owner', 'actor', 'key', 'incarnation', 'facts', 'context'] as const
  for (let index = 0; index < fields.length; index++) {
    const key = fields[index]!
    if (seedMetadataData(proof, key) !== stamp[key]) return false
  }
  const context = stamp.context,
    contextFields = [
      'registry',
      'allocations',
      'registration',
      'draft',
      'ownershipUniverse',
      'goldOwnershipUniverse',
      'npcOwnershipUniverse',
      'bloodRestore',
      'projectileRestore',
    ] as const
  for (let index = 0; index < contextFields.length; index++) {
    const key = contextFields[index]!
    if (seedMetadataValue(context, key) !== stamp[key] || stamp[key] === seedMetadataUnsupported) return false
  }
  return true
}
function seedMetadataValue(value: unknown, key: PropertyKey, budget = { remaining: 64 }): unknown {
  let current = value
  while (current !== null && (typeof current === 'object' || typeof current === 'function')) {
    if (--budget.remaining < 0) return seedMetadataUnsupported
    if (seedMetadataIsProxy(current)) {
      const target = seedMetadataNativeGet(current)
      if (!target) return seedMetadataUnsupported
      const direct = seedMetadataValue(target, key, budget)
      if (direct === seedMetadataUnsupported || direct !== undefined) return direct
      const inherited = seedMetadataValue(target, '_prototype', budget)
      if (inherited === seedMetadataUnsupported) return inherited
      return inherited !== null && typeof inherited === 'object' ? seedMetadataValue(inherited, key, budget) : undefined
    }
    const field = seedMetadataOwn(current, key)
    if (field) return seedMetadataHasOwn(field, 'value') ? field.value : seedMetadataUnsupported
    current = seedMetadataProto(current)
  }
  return undefined
}
function seedMetadataData(value: unknown, key: PropertyKey): unknown {
  if (!value || (typeof value !== 'object' && typeof value !== 'function') || seedMetadataIsProxy(value))
    return seedMetadataUnsupported
  const field = seedMetadataOwn(value, key)
  return field && seedMetadataHasOwn(field, 'value') ? field.value : seedMetadataUnsupported
}
function recordSeedMintRow(value: object, row: AuthorityRuntimeReferenceRow): void {
  // Optional private provenance. Failure to record it never changes legacy
  // capture behavior; future metadata queries simply report unavailable.
  try {
    const originKind = seedMetadataData(row, 'originKind'),
      sourceRowKey = seedMetadataData(row, 'sourceRowKey'),
      key = seedMetadataData(row, 'key'),
      incarnation = seedMetadataData(row, 'incarnation')
    if (
      originKind === seedMetadataUnsupported ||
      sourceRowKey === seedMetadataUnsupported ||
      key === seedMetadataUnsupported ||
      incarnation === seedMetadataUnsupported
    )
      return
    seedMetadataApply(seedMetadataSet, seedMintRows, [value, { originKind, sourceRowKey, key, incarnation }])
  } catch {}
}

declare const seedNativeRowBrand: unique symbol, seedFactsTailBrand: unique symbol
export interface AuthorityObjectLightSeedNativeRow {
  readonly [seedNativeRowBrand]: true
}
export interface AuthorityObjectLightSeedFactsTail {
  readonly [seedFactsTailBrand]: true
}
interface SeedNativeRowRecord {
  readonly owner: WeakRef<AuthorityObjectLightSeeds>
  readonly seed: WeakRef<AuthorityObjectLightSeed>
  readonly input: WeakRef<AuthorityObjectLightSeedReadContext>
  readonly proof: SeedProof
  performed: boolean
  failed: boolean
  fault: unknown
  nativeContinuation: boolean
  execution: SeedNativeRowExecution | null
}
interface SeedNativeRowExecution {
  readonly row: AuthorityObjectLightSeedNativeRow
  readonly record: SeedNativeRowRecord
  readonly owner: AuthorityObjectLightSeeds
  readonly seed: AuthorityObjectLightSeed
  readonly input: AuthorityObjectLightSeedReadContext
  readonly operation: AuthorityRuntimeReferenceBoundLightSeedOperation
  readonly references: AuthorityRuntimeReferences
  enabled: boolean
  stage: 'reader' | 'selected' | 'facts-tail' | 'ordinary' | 'failed'
}
interface SeedFactsTailRecord {
  readonly execution: SeedNativeRowExecution
  active: boolean
  called: boolean
  failed: boolean
  fault: unknown
  scope: Scope | null
  actor: AuthorityEntity | null
  row: AuthorityRuntimeReferenceRow | null
  context: AuthorityObjectLightSeedContext | null
  result: AuthorityObjectLightSeedFacts | undefined
}
const seedOwnedRows = new SeedMetadataWeakMap<AuthorityObjectLightSeedNativeRow, SeedNativeRowRecord>(),
  seedOwnedTails = new SeedMetadataWeakMap<AuthorityObjectLightSeedFactsTail, SeedFactsTailRecord>()
let seedOwnedActiveRow: SeedNativeRowExecution | null = null,
  seedOwnedBusyRow: SeedNativeRowExecution | null = null
function seedOwnedLatchRow(record: SeedNativeRowRecord, fault: unknown): void {
  if (!record.failed) {
    record.failed = true
    record.fault = fault
  }
  record.nativeContinuation = false
  const execution = record.execution
  // Only a genuine currently executing row can identify an active Root op.
  // A copied, expired or merely prepared token cannot latch another world.
  if (execution && execution.record === record && execution === seedOwnedBusyRow) {
    execution.enabled = false
    execution.stage = 'failed'
    if (seedOwnedActiveRow === execution) seedOwnedActiveRow = null
    seedMetadataApply(seedOwnedLatchBoundFault, undefined, [execution.references, execution.operation, record.fault])
  }
}
function seedOwnedFail(detail: string): never {
  const error = new SeedOwnedError('Owned object-light seed: ' + detail)
  seedMetadataDefine(error, 'code', {
    __proto__: null,
    value: 'UNSUPPORTED_OWNED_OBJECT_LIGHT_SEED',
    enumerable: true,
  } as PropertyDescriptor)
  throw error
}
function seedOwnedCheck(value: unknown, detail: string): asserts value {
  if (!value) seedOwnedFail(detail)
}
function seedOwnedRow(value: AuthorityObjectLightSeedNativeRow): SeedNativeRowRecord {
  const record =
    value && typeof value === 'object' && !seedMetadataIsProxy(value)
      ? (seedMetadataApply(seedMetadataGet, seedOwnedRows, [value]) as SeedNativeRowRecord | undefined)
      : undefined
  seedOwnedCheck(record, 'native row is foreign or expired')
  return record
}
function seedOwnedTail(value: AuthorityObjectLightSeedFactsTail): SeedFactsTailRecord {
  const record =
    value && typeof value === 'object' && !seedMetadataIsProxy(value)
      ? (seedMetadataApply(seedMetadataGet, seedOwnedTails, [value]) as SeedFactsTailRecord | undefined)
      : undefined
  seedOwnedCheck(record && record.active, 'facts tail is foreign or expired')
  return record
}
export interface AuthorityObjectLightSeedNativeRowMetadata {
  readonly owner: AuthorityObjectLightSeeds
  readonly seed: AuthorityObjectLightSeed
  readonly input: AuthorityObjectLightSeedReadContext
  readonly actor: AuthorityEntity
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly content: OriginalObjectLightContent
  readonly references: AuthorityRuntimeReferences
  readonly registry: ReadonlyMap<string, Entity>
  readonly allocations: AuthorityRuntimeReferenceCandidate
  readonly registration: StagedEntityRegistration
  readonly phase: 'before' | 'installed'
  readonly key: string
  readonly incarnation: number
  readonly active: boolean
  readonly enabled: boolean
  readonly performed: boolean
  readonly failed: boolean
  readonly nativeContinuation: boolean
  readonly stage: 'idle' | 'reader' | 'selected' | 'facts-tail' | 'ordinary' | 'failed'
}

export function readAuthorityObjectLightSeed(
  value: AuthorityObjectLightSeed,
  context: AuthorityObjectLightSeedReadContext,
): AuthorityObjectLightSeedFacts {
  const proof = value && typeof value === 'object' ? proofs.get(value) : undefined,
    owner = proof?.owner.deref()
  const review = owner && reviewers.get(owner)
  check(proof && owner && review, 'unminted or expired light seed')
  return review.call(owner, proof, context)
}
export interface AuthorityObjectLightSeedsOptions {
  readonly content: OriginalObjectLightContent
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly references: AuthorityRuntimeReferences
  readonly sourceRows?: OriginalRuntimeInitialRows
  readonly startupTemplates?: OriginalStartingInventoryEcsTemplates
  readonly npcBirths?: AuthorityNpcBirths
  readonly generatorContent?: OriginalGeneratorsContent
  readonly itemBirths?: AuthorityItemBirths
  readonly containerBirths?: AuthorityContainerBirths
  readonly bloodBirths?: AuthorityBloodBirths
  readonly projectileBirths?: AuthorityProjectileBirths
  readonly gold?: AuthorityGold
  readonly owned?: OwnedObjectLightSeeds | null
}
interface Scope extends AuthorityObjectLightSeedsOptions {
  readonly mapRows: readonly (readonly [string, AuthorityMap])[]
  readonly goldTemplate?: AuthorityGoldLightTemplate
}
export interface AuthorityObjectLightSeedReferenceMethods {
  readonly handleFor: typeof AuthorityRuntimeReferences.prototype.handleFor
  readonly allocationRow: typeof AuthorityRuntimeReferences.prototype.allocationRow
  readonly allocationRevision: typeof AuthorityRuntimeReferences.prototype.allocationRevision
  readonly mapManagerGetter: Function
}
/** Exact seed provenance, distinct from synchronization/registration effects.
 * The actual host must still submit its ordered lifecycle operations. */
export default class AuthorityObjectLightSeeds {
  readonly #referenceMethods: AuthorityObjectLightSeedReferenceMethods
  #scope: Scope | null
  constructor(options: AuthorityObjectLightSeedsOptions) {
    this.#referenceMethods = readOriginalLightSeedReferenceMethods()
    assertOriginalObjectLightContent(options.content)
    check(
      options.manager instanceof Manager &&
        options.references instanceof AuthorityRuntimeReferences &&
        options.maps instanceof Map &&
        !types.isProxy(options.maps) &&
        options.maps.size > 0 &&
        options.maps.size <= 64 &&
        options.manager.gameEngine.options.headless === true,
      'genuine headless seed world required',
    )
    check(!options.owned || ownedContents.has(options.owned), 'unminted owned declarations')
    check(!options.itemBirths || options.itemBirths instanceof AuthorityItemBirths, 'genuine item birth host required')
    check(
      !options.containerBirths || options.containerBirths instanceof AuthorityContainerBirths,
      'genuine Container birth host required',
    )
    if (options.bloodBirths) assertAuthorityBloodReferenceBindings(options.bloodBirths, options.manager, options.maps)
    if (options.projectileBirths)
      assertAuthorityProjectileReferenceBindings(options.projectileBirths, options.manager, options.maps)
    check(!options.npcBirths || options.npcBirths instanceof AuthorityNpcBirths, 'genuine NPC copy host required')
    check(!options.gold || options.gold instanceof AuthorityGold, 'genuine Gold host required')
    this.#scope = {
      ...options,
      mapRows: Object.freeze([...options.maps].map(row => Object.freeze(row))),
      ...(options.gold ? { goldTemplate: AuthorityGold.prototype.captureLightTemplate.call(options.gold) } : {}),
    }
    reviewers.set(this, this.#review)
    this.#live()
  }
  #live(): Scope {
    const scope = this.#scope
    check(scope, 'disposed seed world')
    check(
      scope.maps.size === scope.mapRows.length &&
        scope.mapRows.every(
          ([id, map]) =>
            scope.maps.get(id) === map &&
            map.id === id &&
            map.entityManager === (scope.manager as unknown) &&
            sameAuthorityWorld(scope.mapRows[0]![1], map),
        ),
      'canonical seed world was superseded',
    )
    // The private-field-backed method prevents an instanceof-only registry
    // impostor from becoming a constructor capability.
    AuthorityRuntimeReferences.prototype.allocationRevision.call(scope.references)
    return scope
  }
  #row(
    actor: AuthorityEntity,
    context: AuthorityObjectLightSeedContext,
    phase: 'before' | 'installed',
  ): AuthorityRuntimeReferenceRow {
    const scope = this.#live(),
      registry = context.registry ?? scope.manager.entities
    let current
    const native = seedOwnedActiveRow
    if (native && native.enabled && native.owner === this)
      current = this.#reviewOwnedSelectedRow(native, actor, context, phase)
    else if (context.allocations)
      current = readAuthorityRuntimeReferenceCandidateSelectedMember(
        context.allocations,
        scope.references,
        scope.manager,
        registry,
        actor,
        phase,
        context.registration,
      )
    else {
      if (context.registration) scope.manager.assertStagedRegistration(context.registration)
      check(
        registry === scope.manager.entities && !context.registration,
        'initial seed requires the current exact registry',
      )
      const handle = this.#referenceMethods.handleFor.call(scope.references, actor)
      current = handle ? this.#referenceMethods.allocationRow.call(scope.references, handle) : null
    }
    check(
      current &&
        current.actor === actor &&
        current.row.active &&
        current.row.typeId === nativeType(actor.base.type) &&
        registry.get(actor.id) === (actor as unknown as Entity),
      'seed requires an exact active executable allocation',
    )
    return current.row
  }
  #original(
    seed: OriginalObjectLightOwner,
    actor: AuthorityEntity,
    sourceIdentity: string,
  ): AuthorityObjectLightSeedFacts {
    check(
      seed.prototypeId === actor.base.prototype && seed.typeId === nativeType(actor.base.type),
      'raw seed type/prototype differs',
    )
    const facts = Object.freeze({
      provenance: 'original-fields' as const,
      type: actor.base.type,
      typeId: seed.typeId,
      prototypeId: seed.prototypeId,
      slots: seed.slots,
      currentArt: seed.converted.currentArt,
    })
    return Object.freeze({
      identity: hash(['authority-object-light-seed-v1', sourceIdentity, seed.envelope.identity, facts]),
      seed: facts,
    })
  }
  #authored(actor: AuthorityEntity, templateIdentity: string, kind: 'initial' | 'gold'): AuthorityObjectLightSeedFacts {
    const rows =
      this.#live().owned?.declarations.filter(
        row =>
          row.kind === kind &&
          row.templateIdentity === templateIdentity &&
          (kind === 'gold' || row.sourcePath === actor.sourcePath),
      ) ?? []
    check(rows.length === 1, 'no unique authored five-slot declaration for this exact template')
    const facts = Object.freeze({
      provenance: 'owned-five-slots' as const,
      type: actor.base.type,
      typeId: nativeType(actor.base.type),
      prototypeId: actor.base.prototype,
      slots: rows[0]!.slots,
      currentArt: null,
    })
    return Object.freeze({ identity: hash(['authority-object-light-seed-v1', templateIdentity, facts]), seed: facts })
  }
  #facts(
    actor: AuthorityEntity,
    row: AuthorityRuntimeReferenceRow,
    context: AuthorityObjectLightSeedContext,
  ): AuthorityObjectLightSeedFacts {
    const scope = this.#live(),
      active = seedOwnedActiveRow
    if (active && active.enabled && active.owner === this)
      return this.#reviewOwnedFactsTail(active, scope, actor, row, context)
    return this.#factsTail(scope, actor, row, context)
  }
  #factsTail(
    scope: Scope,
    actor: AuthorityEntity,
    row: AuthorityRuntimeReferenceRow,
    context: AuthorityObjectLightSeedContext,
  ): AuthorityObjectLightSeedFacts {
    const direct =
      row.originKind === 'initial-source' || row.originKind === 'initial-modern'
        ? scope.content.owner(actor.sourcePath)
        : null
    if (row.originKind === 'initial-source') {
      check(
        scope.sourceRows && row.sourceRowKey && direct?.kind === 'source',
        'exact source row and raw owner seed required',
      )
      const source = reviewOriginalRuntimeInitialRow(scope.sourceRows, row.sourceRowKey, actor),
        record = direct.envelope.record
      check(
        source.mapId === direct.mapId &&
          source.sourcePath === direct.sourcePath &&
          source.rawObjectId === direct.rawObjectId &&
          source.sourceEntry === record.sourceEntry &&
          source.sourceSha256 === record.sourceSha256 &&
          source.source.offset === record.source.offset &&
          source.source.length === record.source.length,
        'raw owner seed differs from the genuine source record',
      )
      return this.#original(direct, actor, hash(['initial-source', source.key, source.sourceSha256, source.source]))
    }
    if (row.originKind === 'initial-modern' || row.originKind === 'controlled') {
      const candidates =
        row.originKind === 'controlled'
          ? scope.content.owners.filter(seed => seed.kind === 'controlled-prototype')
          : direct?.kind === 'source'
            ? [direct]
            : []
      if (candidates.length) {
        check(
          candidates.length === 1 && candidates[0]!.prototypeId === actor.base.prototype,
          'unique matching initial raw seed required',
        )
        assertOriginalObjectLightOwnerSource(candidates[0]!, actor as unknown as Entity, scope.manager)
        return this.#original(candidates[0]!, actor, hash([row.originKind, row.originKey]))
      }
      return this.#authored(actor, prototypeIdentity(actor, scope.manager), 'initial')
    }
    if (row.originKind === 'startup') {
      const member = originalStartingInventoryAllocationMember(actor as unknown as Entity, scope.manager)
      check(
        member &&
          row.originKey === hash([member.contentIdentity, member.ordinal, member.prototypeId, member.sourceSha256]),
        'startup allocation lineage differs',
      )
      member.assertCurrent()
      const templates = scope.startupTemplates && Object.values(scope.startupTemplates)
      check(
        templates?.some(
          template => template.prototypeId === member.prototypeId && template.sourceSha256 === member.sourceSha256,
        ),
        'captured startup template is required',
      )
      const seeds = scope.content.owners.filter(
        seed =>
          seed.kind === 'template' &&
          seed.prototypeId === member.prototypeId &&
          seed.envelope.record.sourceSha256 === member.sourceSha256,
      )
      check(seeds.length === 1, 'startup requires its exact raw PRO light fields')
      return this.#original(seeds[0]!, actor, hash(['startup', member.contentIdentity, member.sourceSha256]))
    }
    if (row.originKind === 'npc-copy') {
      const universe = context.npcOwnershipUniverse ?? context.ownershipUniverse,
        member = scope.npcBirths?.sourceMember(actor, universe?.generated ? universe : undefined),
        catalog = scope.generatorContent
      check(
        member &&
          catalog &&
          member.templateHash === catalog.templateHash &&
          row.originKey === hash([member.templateHash, member.ownerId, member.sourceId, member.role]),
        'exact NPC copy lineage required',
      )
      const source = [catalog.copySource.npc, ...catalog.copySource.children].find(
          source => source.sourceId === member.sourceId,
        ),
        seed = scope.content.owner(member.sourceId)
      check(
        source && seed?.kind === 'source' && seed.envelope.record.sourceSha256 === source.sourceSha256,
        'NPC copy light seed differs from exact raw source',
      )
      return this.#original(seed, actor, hash(['npc-copy', member.templateHash, member.sourceId, source.sourceSha256]))
    }
    if (row.originKind === 'item-birth' || row.originKind === 'container-birth') {
      const item =
        row.originKind === 'item-birth'
          ? scope.itemBirths?.sourceMember(
              actor,
              context.ownershipUniverse?.nativeItems ? context.ownershipUniverse : undefined,
            )
          : scope.containerBirths?.sourceMember(
              actor,
              context.ownershipUniverse?.nativeOwners ? context.ownershipUniverse : undefined,
            )
      check(
        item && row.originKey === hash([item.declaration, item.template.contentIdentity, item.template.sourceSha256]),
        'exact item/Container birth lineage required',
      )
      item.assertCurrent()
      const seeds = scope.content.owners.filter(
        seed =>
          seed.kind === 'template' &&
          seed.prototypeId === actor.base.prototype &&
          seed.envelope.record.sourceSha256 === item.template.sourceRecord.sourceSha256,
      )
      check(seeds.length === 1, 'birth requires its exact raw template light fields')
      return this.#original(
        seeds[0]!,
        actor,
        hash([row.originKind, item.template.contentIdentity, item.template.sourceSha256]),
      )
    }
    if (row.originKind === 'projectile-birth') {
      // A copied seed shape or matching prototype is not a Source allocation.
      // The defining birth owner checks the actual Manager/maps, allocation
      // incarnation and complete expected fields, including prepared Visuals.
      const owner = scope.projectileBirths
      check(owner, 'projectile seed requires its actual captured birth owner')
      if (context.projectileRestore) {
        check(
          context.allocations && context.registration && context.registry,
          'projectile restore seed requires the exact Reference/registration candidate',
        )
      }
      const member = readAuthorityProjectileReferenceMember(
        owner,
        actor,
        scope.manager,
        scope.maps,
        context.projectileRestore,
        context.projectileRestore ? context.registry : undefined,
      )
      check(
        member &&
          row.typeId === 4 &&
          row.prototypeId === 5048 &&
          row.originKey === hash([member.declaration, member.template.contentIdentity, member.template.sourceSha256]),
        'exact projectile birth lineage required',
      )
      member.assertCurrent()
      const envelope = captureOriginalObjectLightEnvelope(member.template.sourceRecord, member.template.sourceRecord),
        slots = resolveOriginalObjectLightSlots(envelope),
        raw = member.template.sourceRaw.Visual as
          | { classes?: { current?: Readonly<Record<string, unknown>> } }
          | undefined,
        facts = Object.freeze({
          provenance: 'original-fields' as const,
          type: 'Projectile',
          typeId: 4,
          prototypeId: 5048,
          slots,
          currentArt: raw?.classes?.current ?? null,
        })
      // Initial PRO ART is immutable definition evidence. This is not the
      // pending/current AID ledger or a world-entry/synchronization operation.
      member.assertCurrent()
      return Object.freeze({
        identity: hash(['authority-object-light-seed-v1', 'projectile-birth', row.originKey, envelope.identity, facts]),
        seed: facts,
      })
    }
    if (row.originKind === 'blood-birth') {
      const owner = scope.bloodBirths
      check(owner, 'blood seed requires its actual captured birth owner')
      if (context.bloodRestore)
        check(
          context.allocations && context.registration && context.registry,
          'blood restore seed requires the exact Reference/registration candidate',
        )
      const member = readAuthorityBloodReferenceMember(
        owner,
        actor,
        scope.manager,
        scope.maps,
        context.bloodRestore,
        context.bloodRestore ? context.registry : undefined,
      )
      check(
        member &&
          row.typeId === 3 &&
          row.prototypeId === 4048 &&
          row.originKey === hash([member.declaration, member.template.contentIdentity, member.template.sourceSha256]),
        'exact blood birth lineage required',
      )
      member.assertCurrent()
      const envelope = captureOriginalObjectLightEnvelope(member.template.sourceRecord, member.template.sourceRecord),
        slots = resolveOriginalObjectLightSlots(envelope),
        raw = member.template.sourceRaw.Visual as
          | { classes?: { current?: Readonly<Record<string, unknown>> } }
          | undefined,
        facts = Object.freeze({
          provenance: 'original-fields' as const,
          type: 'Scenery',
          typeId: 3,
          prototypeId: 4048,
          slots,
          currentArt: raw?.classes?.current ?? null,
        })
      // Definition light fields do not replace the actual pending AID, world
      // placement or ordered synchronization operations supplied by the owner.
      member.assertCurrent()
      return Object.freeze({
        identity: hash(['authority-object-light-seed-v1', 'blood-birth', row.originKey, envelope.identity, facts]),
        seed: facts,
      })
    }
    if (row.originKind === 'gold-birth') {
      check(scope.gold && scope.goldTemplate, 'genuine Gold template host required')
      const template = readAuthorityGoldLightTemplate(scope.goldTemplate, scope.gold, scope.manager),
        member = scope.gold.referenceMember(
          actor,
          context.draft
            ? { draft: context.draft }
            : context.goldOwnershipUniverse
              ? { universe: context.goldOwnershipUniverse }
              : undefined,
        )
      check(
        member &&
          member.templateIdentity === template.templateIdentity &&
          member.profile === template.profile &&
          row.originKey === hash([member.declaration, member.profile, member.templateIdentity]),
        'born Gold private template or lineage differs',
      )
      member.assertCurrent()
      if (template.profile === 'owned-single-cell-v1') return this.#authored(actor, template.templateIdentity, 'gold')
      const startup = scope.startupTemplates?.gold
      check(startup, 'original Gold requires its captured raw startup PRO')
      const seeds = scope.content.owners.filter(
        seed =>
          seed.kind === 'template' &&
          seed.prototypeId === startup.prototypeId &&
          seed.envelope.record.sourceSha256 === startup.sourceSha256,
      )
      check(seeds.length === 1, 'original Gold requires its exact raw PRO light fields')
      return this.#original(
        seeds[0]!,
        actor,
        hash(['original-grid-gold', template.templateIdentity, startup.sourceSha256]),
      )
    }
    return fail('allocation has no admitted light seed provenance')
  }
  capture(actor: AuthorityEntity, context: AuthorityObjectLightSeedContext = {}): AuthorityObjectLightSeed {
    const scope = this.#live(),
      registry = context.registry ?? scope.manager.entities,
      row = this.#row(actor, { ...context, registry }, 'before'),
      facts = this.#facts(actor, row, context)
    const cap: AuthorityObjectLightSeed = Object.freeze({
      profile: 'authority-object-light-seed-v1',
      version: 1,
      identity: facts.identity,
    })
    proofs.set(
      cap,
      recordSeedProofMint(
        {
          owner: new WeakRef(this),
          actor: new WeakRef(actor as unknown as Entity),
          key: row.key,
          incarnation: row.incarnation,
          facts,
          context: {
            registry: new WeakRef(registry),
            ...(context.allocations ? { allocations: new WeakRef(context.allocations) } : {}),
            ...(context.registration ? { registration: new WeakRef(context.registration) } : {}),
            ...(context.draft ? { draft: new WeakRef(context.draft) } : {}),
            ...(context.ownershipUniverse ? { ownershipUniverse: new WeakRef(context.ownershipUniverse) } : {}),
            ...(context.goldOwnershipUniverse
              ? { goldOwnershipUniverse: new WeakRef(context.goldOwnershipUniverse) }
              : {}),
            ...(context.npcOwnershipUniverse
              ? { npcOwnershipUniverse: new WeakRef(context.npcOwnershipUniverse) }
              : {}),
            ...(context.bloodRestore ? { bloodRestore: new WeakRef(context.bloodRestore) } : {}),
            ...(context.projectileRestore ? { projectileRestore: new WeakRef(context.projectileRestore) } : {}),
          },
        },
        cap,
        row,
      ),
    )
    return cap
  }
  /** Called only by the module's unforgeable proof reader. Detached caller
   * rows, copied tokens and a matching sourcePath cannot select this proof. */
  #review(proof: SeedProof, input: AuthorityObjectLightSeedReadContext): AuthorityObjectLightSeedFacts {
    const scope = this.#live(),
      captured = proof.context,
      registry = captured.registry.deref(),
      allocations = captured.allocations?.deref(),
      registration = captured.registration?.deref(),
      draft = captured.draft?.deref(),
      ownershipUniverse = captured.ownershipUniverse?.deref(),
      goldOwnershipUniverse = captured.goldOwnershipUniverse?.deref(),
      npcOwnershipUniverse = captured.npcOwnershipUniverse?.deref(),
      projectileRestore = captured.projectileRestore?.deref(),
      bloodRestore = captured.bloodRestore?.deref()
    check(
      input.manager === scope.manager &&
        input.references === scope.references &&
        proof.actor.deref() === input.actor &&
        registry &&
        input.registry === registry &&
        input.allocations === allocations &&
        input.registration === registration &&
        (!captured.allocations || allocations) &&
        (!captured.registration || registration) &&
        (!captured.draft || draft) &&
        (!captured.ownershipUniverse || ownershipUniverse) &&
        (!captured.goldOwnershipUniverse || goldOwnershipUniverse) &&
        (!captured.npcOwnershipUniverse || npcOwnershipUniverse) &&
        (!captured.bloodRestore || bloodRestore) &&
        (!captured.projectileRestore || projectileRestore) &&
        (input.phase === 'before' || input.phase === 'installed'),
      'seed context is foreign or expired',
    )
    const context = {
        registry,
        allocations,
        registration,
        draft,
        ownershipUniverse,
        goldOwnershipUniverse,
        npcOwnershipUniverse,
        projectileRestore,
        bloodRestore,
      },
      row = this.#row(input.actor, context, input.phase)
    check(row.key === proof.key && row.incarnation === proof.incarnation, 'seed allocation incarnation was superseded')
    const active = seedOwnedActiveRow
    if (active && active.enabled && active.owner === this && active.record.proof === proof)
      return this.#facts(input.actor, row, context)
    check(
      this.#facts(input.actor, row, context).identity === proof.facts.identity,
      'seed source/template provenance changed',
    )
    return proof.facts
  }
  /** Current real mint/Source/property instructions only; original semantic
   * readers and actual Ref/World phase admission remain mandatory. */
  matchesInitialSourceMetadata(value: unknown, input: AuthorityObjectLightSeedReadContext): boolean {
    try {
      if (!seedMetadataProxyMatches(seedMetadataIsProxy)) return false
      if (!value || typeof value !== 'object' || seedMetadataIsProxy(value)) return false
      const proof = callbackFreeMetadataWeakMap(proofs, value) as SeedProof | typeof callbackFreeMetadataUnavailable
      if (
        proof === callbackFreeMetadataUnavailable ||
        !proof ||
        seedMetadataIsProxy(proof) ||
        !seedProofMintCurrent(proof)
      )
        return false
      const owner = callbackFreeMetadataWeakRef(seedMetadataData(proof, 'owner')),
        actor = callbackFreeMetadataWeakRef(seedMetadataData(proof, 'actor')),
        review = callbackFreeMetadataWeakMap(reviewers, this),
        scope = this.#scope,
        trace = seedMetadataApply(seedMetadataGet, seedMintRows, [value]) as SeedMintRowMetadata | undefined
      if (
        owner !== this ||
        !actor ||
        actor === callbackFreeMetadataUnavailable ||
        review !== this.#review ||
        !callbackFreeMetadataCall(review) ||
        !scope ||
        !trace ||
        trace.originKind !== 'initial-source' ||
        typeof trace.sourceRowKey !== 'string'
      )
        return false
      const inputActor = seedMetadataValue(input, 'actor'),
        manager = seedMetadataValue(input, 'manager'),
        references = seedMetadataValue(input, 'references'),
        registry = seedMetadataValue(input, 'registry'),
        allocations = seedMetadataValue(input, 'allocations'),
        registration = seedMetadataValue(input, 'registration'),
        phase = seedMetadataValue(input, 'phase'),
        captured = seedMetadataData(proof, 'context')
      if (
        inputActor !== actor ||
        manager !== seedMetadataData(scope, 'manager') ||
        references !== seedMetadataData(scope, 'references') ||
        (phase !== 'before' && phase !== 'installed') ||
        captured === seedMetadataUnsupported
      )
        return false
      const contextKeys = ['registry', 'allocations', 'registration'],
        contextValues = [registry, allocations, registration]
      for (let index = 0; index < contextKeys.length; index++) {
        const ref = seedMetadataValue(captured, contextKeys[index]!),
          expected = contextValues[index]
        if (ref === seedMetadataUnsupported) return false
        if (ref === undefined) {
          if (expected !== undefined) return false
        } else if (callbackFreeMetadataWeakRef(ref) !== expected) return false
      }
      const optionalKeys = [
        'draft',
        'ownershipUniverse',
        'goldOwnershipUniverse',
        'npcOwnershipUniverse',
        'bloodRestore',
        'projectileRestore',
      ]
      for (let index = 0; index < optionalKeys.length; index++) {
        const ref = seedMetadataValue(captured, optionalKeys[index]!)
        if (ref === seedMetadataUnsupported) return false
        if (ref !== undefined) {
          const actual = callbackFreeMetadataWeakRef(ref)
          if (actual === callbackFreeMetadataUnavailable || actual === undefined) return false
        }
      }
      if (seedMetadataData(proof, 'key') !== trace.key || seedMetadataData(proof, 'incarnation') !== trace.incarnation)
        return false
      const facts = seedMetadataData(proof, 'facts')
      if (
        !facts ||
        typeof facts !== 'object' ||
        seedMetadataIsProxy(facts) ||
        !seedMetadataFrozen(facts) ||
        (seedMetadataProto(facts) !== seedMetadataObjectPrototype && seedMetadataProto(facts) !== null) ||
        typeof seedMetadataData(facts, 'identity') !== 'string'
      )
        return false
      const base = seedMetadataValue(actor, 'base'),
        sourcePath = seedMetadataValue(actor, 'sourcePath'),
        type = seedMetadataValue(base, 'type'),
        prototype = seedMetadataValue(base, 'prototype'),
        sourceRows = seedMetadataData(scope, 'sourceRows')
      if (
        seedMetadataValue(actor, 'manager') !== manager ||
        typeof sourcePath !== 'string' ||
        typeof type !== 'string' ||
        typeof prototype !== 'number' ||
        sourceRows === seedMetadataUnsupported ||
        !sourceRows
      )
        return false
      return (
        isOriginalRuntimeInitialRowsMetadataCallbackFree(
          sourceRows as OriginalRuntimeInitialRows,
          manager as Manager,
        ) &&
        isOriginalRuntimeInitialRowMetadataCallbackFree(
          sourceRows as OriginalRuntimeInitialRows,
          trace.sourceRowKey,
          actor as AuthorityEntity,
          manager as Manager,
        )
      )
    } catch {
      return false
    }
  }
  matchesInitialSourcePrefixMetadata(value: unknown, input: AuthorityObjectLightSeedReadContext): boolean {
    try {
      if (!seedMetadataApply(seedInitialSourceMetadata, this, [value, input])) return false
      const scope = this.#scope,
        methods = this.#referenceMethods
      seedOwnedCheck(scope, 'seed world disposed')
      const revision = seedMetadataData(methods, 'allocationRevision')
      if (
        seedMetadataValue(AuthorityRuntimeReferences.prototype, 'allocationRevision') !== revision ||
        !callbackFreeMetadataCall(revision) ||
        !seedMetadataValue(input, 'allocations') ||
        !seedMetadataValue(input, 'registration')
      )
        return false
      const maps = seedMetadataData(scope, 'maps'),
        mapRows = seedMetadataData(scope, 'mapRows'),
        manager = seedMetadataData(scope, 'manager'),
        count = callbackFreeMetadataArray(mapRows)
      if (
        !callbackFreeMetadataMap(maps, true) ||
        !callbackFreeMetadataMap(seedMetadataValue(input, 'registry'), true) ||
        count === null ||
        count < 1 ||
        count > 64 ||
        seedMetadataValue(seedMetadataArrayPrototype, 'includes') !== seedMetadataIncludes ||
        callbackFreeMetadataArray(NAMES) === null ||
        seedMetadataValue(NAMES, 'indexOf') !== seedMetadataIndexOf
      )
        return false
      if (
        seedMetadataValue(seedMetadataMapIteratorPrototype, seedMetadataIterator) !== seedMetadataIteratorIdentity ||
        seedMetadataValue(seedMetadataArrayPrototype, seedMetadataIterator) !== seedMetadataArrayValues ||
        seedMetadataValue(seedMetadataArrayIteratorPrototype, 'next') !== seedMetadataArrayNext ||
        seedMetadataValue(seedMetadataMapIteratorPrototype, 'next') !== seedMetadataMapNext ||
        seedMetadataValue(seedMetadataArrayIteratorPrototype, 'return') !== undefined ||
        seedMetadataValue(seedMetadataMapIteratorPrototype, 'return') !== undefined
      )
        return false
      let firstMap: unknown
      for (let index = 0; index < count; index++) {
        const pair = seedMetadataData(mapRows, seedMetadataString(index))
        if (
          callbackFreeMetadataArray(pair) !== 2 ||
          seedMetadataValue(pair, seedMetadataIterator) !== seedMetadataArrayValues
        )
          return false
        const id = seedMetadataData(pair, '0'),
          map = seedMetadataData(pair, '1')
        if (index === 0) firstMap = map
        if (seedMetadataData(map, 'id') !== id) return false
        const direct = seedMetadataData(map, 'entityManager')
        if (direct === seedMetadataUnsupported) {
          if (
            !callbackFreeMetadataAccessor(
              map,
              'entityManager',
              seedMetadataData(methods, 'mapManagerGetter') as Function,
            )
          )
            return false
          const world = seedMetadataData(map, 'world')
          if (seedMetadataData(world, 'entityManager') !== manager) return false
        } else if (direct !== manager) return false
      }
      const authority = seedMetadataValue(firstMap, 'authorityWorld')
      if (authority === seedMetadataUnsupported) return false
      if (authority) {
        const worldMaps = seedMetadataData(authority, 'maps')
        if (
          !callbackFreeMetadataMap(worldMaps, false) ||
          seedMetadataValue(worldMaps, 'values') !== seedMetadataMapValues
        )
          return false
      }
      return true
    } catch {
      return false
    }
  }
  nativeRowMetadata(row: AuthorityObjectLightSeedNativeRow): AuthorityObjectLightSeedNativeRowMetadata {
    const record = seedOwnedRow(row),
      seedValue = callbackFreeMetadataWeakRef(record.seed),
      inputValue = callbackFreeMetadataWeakRef(record.input)
    seedOwnedCheck(
      seedValue &&
        inputValue &&
        seedValue !== callbackFreeMetadataUnavailable &&
        inputValue !== callbackFreeMetadataUnavailable,
      'native row weak context expired',
    )
    const seed = seedValue as AuthorityObjectLightSeed,
      input = inputValue as AuthorityObjectLightSeedReadContext
    seedOwnedCheck(
      callbackFreeMetadataWeakMap(proofs, seed) === record.proof &&
        seedMetadataApply(seedInitialSourcePrefixMetadata, this, [seed, input]),
      'native row metadata changed',
    )
    const scope = this.#scope!
    return seedMetadataFreeze({
      owner: this,
      seed,
      input,
      actor: seedMetadataValue(input, 'actor') as AuthorityEntity,
      manager: scope.manager,
      maps: scope.maps,
      content: scope.content,
      references: scope.references,
      registry: seedMetadataValue(input, 'registry') as ReadonlyMap<string, Entity>,
      allocations: seedMetadataValue(input, 'allocations') as AuthorityRuntimeReferenceCandidate,
      registration: seedMetadataValue(input, 'registration') as StagedEntityRegistration,
      phase: seedMetadataValue(input, 'phase') as 'before' | 'installed',
      key: record.proof.key,
      incarnation: record.proof.incarnation,
      active: record.execution !== null,
      enabled: record.execution?.enabled === true,
      performed: record.performed,
      failed: record.failed,
      nativeContinuation: record.nativeContinuation,
      stage: record.execution?.stage ?? 'idle',
    })
  }
  selectedResultMetadata(row: AuthorityObjectLightSeedNativeRow, value: unknown): boolean {
    try {
      seedOwnedRow(row)
      // Nullish or semantic mismatches still reach the ORIGINAL checks. This
      // query admits only the property paths those checks actually consume.
      if (value === null || value === undefined) return true
      if (!value || typeof value !== 'object' || seedMetadataIsProxy(value)) return false
      const actor = seedMetadataData(value, 'actor'),
        selected = seedMetadataData(value, 'row')
      if (actor === seedMetadataUnsupported || selected === seedMetadataUnsupported) return false
      if (selected === null || selected === undefined) return true
      if (!selected || typeof selected !== 'object' || seedMetadataIsProxy(selected)) return false
      return (
        seedMetadataData(selected, 'active') !== seedMetadataUnsupported &&
        seedMetadataData(selected, 'typeId') !== seedMetadataUnsupported &&
        seedMetadataData(selected, 'key') !== seedMetadataUnsupported &&
        seedMetadataData(selected, 'incarnation') !== seedMetadataUnsupported
      )
    } catch {
      return false
    }
  }
  #reviewOwnedSelectedRow(
    execution: SeedNativeRowExecution,
    actor: AuthorityEntity,
    context: AuthorityObjectLightSeedContext,
    phase: 'before' | 'installed',
  ): AuthorityRuntimeReferenceCandidateRow | null {
    seedOwnedCheck(
      execution === seedOwnedBusyRow &&
        execution === seedOwnedActiveRow &&
        execution.enabled &&
        execution.owner === this &&
        execution.input.actor === actor &&
        execution.input.phase === phase &&
        execution.input.registry === context.registry &&
        execution.input.allocations === context.allocations &&
        execution.input.registration === context.registration,
      'selected bridge belongs to another actual row',
    )
    execution.enabled = false
    execution.stage = 'selected'
    seedOwnedActiveRow = null
    let completed = false
    try {
      const actual = readBoundLightSeedSelectedRow(execution.input.references, execution.operation, execution.row)
      assertBoundLightSeedRow(execution.input.references, execution.operation, execution.row)
      seedOwnedCheck(
        seedMetadataApply(seedInitialSourcePrefixMetadata, this, [execution.seed, execution.input]) &&
          execution === seedOwnedBusyRow &&
          execution.record.execution === execution,
        'selected bridge continuation changed',
      )
      // Canonical selected output may be nullish or semantically mismatched:
      // the original checks below still own those decisions. An impossible
      // getter/Proxy output refuses metadata before any inspected dispatch.
      seedOwnedCheck(
        seedMetadataApply(seedSelectedResultMetadata, this, [execution.row, actual]),
        'selected output has unsupported consumed metadata',
      )
      completed = true
      execution.enabled = true
      execution.stage = 'reader'
      seedOwnedActiveRow = execution
      return actual
    } finally {
      if (!completed) {
        execution.enabled = false
        execution.stage = 'failed'
        execution.record.nativeContinuation = false
        if (seedOwnedActiveRow === execution) seedOwnedActiveRow = null
      }
    }
  }
  #reviewOwnedFactsTail(
    execution: SeedNativeRowExecution,
    scope: Scope,
    actor: AuthorityEntity,
    row: AuthorityRuntimeReferenceRow,
    context: AuthorityObjectLightSeedContext,
  ): AuthorityObjectLightSeedFacts {
    seedOwnedCheck(
      execution === seedOwnedBusyRow &&
        execution === seedOwnedActiveRow &&
        execution.enabled &&
        execution.owner === this &&
        scope === this.#scope &&
        execution.record.proof.key === row.key &&
        execution.record.proof.incarnation === row.incarnation,
      'facts tail belongs to another actual row',
    )
    const ticket = seedMetadataFreeze({}) as AuthorityObjectLightSeedFactsTail,
      cell: SeedFactsTailRecord = {
        execution,
        active: true,
        called: false,
        failed: false,
        fault: undefined,
        scope,
        actor,
        row,
        context,
        result: undefined,
      }
    seedMetadataApply(seedMetadataSet, seedOwnedTails, [ticket, cell])
    // Keep the busy marker while revoking ALL Source native permission before
    // ordinary reviewer PRE, body and POST. Root suspends its own flags too.
    execution.enabled = false
    execution.stage = 'facts-tail'
    seedOwnedActiveRow = null
    let completed = false
    try {
      reviewBoundLightSeedFactsTail(execution.input.references, execution.operation, execution.row, ticket)
      if (cell.failed) throw cell.fault
      seedOwnedCheck(cell.called && cell.result, 'facts tail must perform once with a private result')
      assertBoundLightSeedRow(execution.input.references, execution.operation, execution.row)
      seedOwnedCheck(
        seedMetadataApply(seedInitialSourcePrefixMetadata, this, [execution.seed, execution.input]) &&
          execution === seedOwnedBusyRow &&
          execution.record.execution === execution,
        'facts tail continuation changed',
      )
      completed = true
      execution.enabled = true
      execution.stage = 'reader'
      seedOwnedActiveRow = execution
      return cell.result
    } finally {
      cell.active = false
      cell.scope = null
      cell.actor = null
      cell.row = null
      cell.context = null
      cell.result = undefined
      cell.fault = undefined
      seedMetadataApply(seedMetadataDelete, seedOwnedTails, [ticket])
      if (!completed) {
        execution.enabled = false
        execution.stage = 'failed'
        execution.record.nativeContinuation = false
        if (seedOwnedActiveRow === execution) seedOwnedActiveRow = null
      }
    }
  }
  performFactsTail(ticket: AuthorityObjectLightSeedFactsTail): void {
    const cell = seedOwnedTail(ticket),
      execution = cell.execution
    try {
      if (cell.failed) throw cell.fault
      if (execution.record.failed) throw execution.record.fault
      seedOwnedCheck(
        execution.owner === this &&
          execution === seedOwnedBusyRow &&
          seedOwnedActiveRow === null &&
          !execution.enabled &&
          !cell.called &&
          cell.scope &&
          cell.actor &&
          cell.row &&
          cell.context,
        'facts tail is not the suspended actual row',
      )
      assertBoundLightSeedFactsTail(execution.references, execution.operation, execution.row, ticket)
      cell.called = true
      const actual = this.#factsTail(cell.scope, cell.actor, cell.row, cell.context),
        proof = execution.record.proof
      // A swallowed nested protocol fault still prevents this parent body
      // from installing a result or reviving either native permission.
      if (cell.failed) throw cell.fault
      if (execution.record.failed) throw execution.record.fault
      check(actual.identity === proof.facts.identity, 'seed source/template provenance changed')
      cell.result = proof.facts
    } catch (error) {
      if (!cell.failed) {
        cell.failed = true
        cell.fault = error
      }
      seedOwnedLatchRow(execution.record, cell.fault)
      throw cell.fault
    }
  }
  dispose(): void {
    this.#scope = null
    reviewers.delete(this)
  }
}

const seedInitialSourceMetadata = AuthorityObjectLightSeeds.prototype.matchesInitialSourceMetadata
/** Pure private-mint and actual branded property-path metadata only. This is
 * not a selected-row/phase assertion, a hash-purity verdict or permission to
 * omit any supplier fence. The original reader must still execute. */
export function isAuthorityObjectLightSeedInitialSourceMetadataCurrent(
  value: unknown,
  input: AuthorityObjectLightSeedReadContext,
): boolean {
  try {
    if (!value || typeof value !== 'object' || seedMetadataIsProxy(value)) return false
    const proof = callbackFreeMetadataWeakMap(proofs, value)
    if (proof === callbackFreeMetadataUnavailable || !proof) return false
    const owner = callbackFreeMetadataWeakRef(seedMetadataData(proof, 'owner'))
    if (!owner || owner === callbackFreeMetadataUnavailable) return false
    return seedMetadataApply(seedInitialSourceMetadata, owner, [value, input]) as boolean
  } catch {
    return false
  }
}

const seedInitialSourcePrefixMetadata = AuthorityObjectLightSeeds.prototype.matchesInitialSourcePrefixMetadata,
  seedReadNativeRowMetadata = AuthorityObjectLightSeeds.prototype.nativeRowMetadata,
  seedPerformFactsTail = AuthorityObjectLightSeeds.prototype.performFactsTail,
  seedSelectedResultMetadata = AuthorityObjectLightSeeds.prototype.selectedResultMetadata
export function prepareAuthorityObjectLightSeedNativeRow(
  value: AuthorityObjectLightSeed,
  input: AuthorityObjectLightSeedReadContext,
): AuthorityObjectLightSeedNativeRow | null {
  try {
    if (seedOwnedBusyRow || !isAuthorityObjectLightSeedInitialSourceMetadataCurrent(value, input)) return null
    const proof = callbackFreeMetadataWeakMap(proofs, value) as SeedProof,
      owner = callbackFreeMetadataWeakRef(seedMetadataData(proof, 'owner')) as AuthorityObjectLightSeeds
    if (!owner || !seedMetadataApply(seedInitialSourcePrefixMetadata, owner, [value, input])) return null
    const row = seedMetadataFreeze({}) as AuthorityObjectLightSeedNativeRow
    seedMetadataApply(seedMetadataSet, seedOwnedRows, [
      row,
      {
        owner: new SeedOwnedWeakRef(owner),
        seed: new SeedOwnedWeakRef(value),
        input: new SeedOwnedWeakRef(input),
        proof,
        performed: false,
        failed: false,
        fault: undefined,
        nativeContinuation: true,
        execution: null,
      } as SeedNativeRowRecord,
    ])
    return row
  } catch {
    return null
  }
}
export function readAuthorityObjectLightSeedNativeRowMetadata(
  row: AuthorityObjectLightSeedNativeRow,
): AuthorityObjectLightSeedNativeRowMetadata {
  const record = seedOwnedRow(row),
    owner = callbackFreeMetadataWeakRef(record.owner)
  seedOwnedCheck(owner && owner !== callbackFreeMetadataUnavailable, 'native row owner expired')
  return seedMetadataApply(seedReadNativeRowMetadata, owner, [row]) as AuthorityObjectLightSeedNativeRowMetadata
}
/** Mint membership alone grants nothing. Root must bind the actual private
 * population token/phase/current row to this same opaque operation first. */
export function performAuthorityObjectLightSeedNativeRow(
  row: AuthorityObjectLightSeedNativeRow,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
): void {
  const record = seedOwnedRow(row)
  let execution: SeedNativeRowExecution | null = null
  try {
    if (record.failed) throw record.fault
    seedOwnedCheck(!record.performed && !record.execution && !seedOwnedBusyRow, 'native row is consumed or busy')
    const metadata = readAuthorityObjectLightSeedNativeRowMetadata(row)
    assertBoundLightSeedRow(metadata.references, operation, row)
    seedOwnedCheck(
      seedMetadataApply(seedInitialSourcePrefixMetadata, metadata.owner, [metadata.seed, metadata.input]),
      'native row prefix changed',
    )
    execution = {
      row,
      record,
      owner: metadata.owner,
      seed: metadata.seed,
      input: metadata.input,
      operation,
      references: metadata.references,
      enabled: true,
      stage: 'reader',
    }
    record.performed = true
    record.execution = execution
    seedOwnedBusyRow = execution
    seedOwnedActiveRow = execution
    readAuthorityObjectLightSeed(metadata.seed, metadata.input)
    if (record.failed) throw record.fault
  } catch (error) {
    seedOwnedLatchRow(record, error)
    throw record.fault
  } finally {
    if (execution) {
      execution.enabled = false
      if (seedOwnedActiveRow === execution) seedOwnedActiveRow = null
      if (seedOwnedBusyRow === execution) seedOwnedBusyRow = null
      if (record.execution === execution) record.execution = null
    }
  }
}
export function disposeAuthorityObjectLightSeedNativeRow(row: AuthorityObjectLightSeedNativeRow): void {
  const record =
    row && typeof row === 'object' && !seedMetadataIsProxy(row)
      ? (seedMetadataApply(seedMetadataGet, seedOwnedRows, [row]) as SeedNativeRowRecord | undefined)
      : undefined
  if (!record) return
  seedOwnedCheck(!record.execution, 'finish actual row before disposal')
  seedMetadataApply(seedMetadataDelete, seedOwnedRows, [row])
}
export function readAuthorityObjectLightSeedFactsTailMetadata(tail: AuthorityObjectLightSeedFactsTail): Readonly<{
  row: AuthorityObjectLightSeedNativeRow
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation
  active: boolean
  called: boolean
}> {
  const cell = seedOwnedTail(tail)
  seedOwnedCheck(
    cell.execution === seedOwnedBusyRow && seedOwnedActiveRow === null && !cell.execution.enabled,
    'facts tail native permission is not suspended',
  )
  return seedMetadataFreeze({
    row: cell.execution.row,
    operation: cell.execution.operation,
    active: cell.active,
    called: cell.called,
  })
}
export function performAuthorityObjectLightSeedFactsTail(tail: AuthorityObjectLightSeedFactsTail): void {
  const cell = seedOwnedTail(tail)
  seedMetadataApply(seedPerformFactsTail, cell.execution.owner, [tail])
}

/** Consumed DATA paths only, never selected-row semantic approval. Nullish
 * and callback-free mismatches remain for the original Source checks; false
 * refuses an unsupported canonical output before inspected dispatch. */
export function isAuthorityObjectLightSeedSelectedResultMetadataCurrent(
  row: AuthorityObjectLightSeedNativeRow,
  value: unknown,
): boolean {
  try {
    const record = seedOwnedRow(row),
      owner = callbackFreeMetadataWeakRef(record.owner)
    if (!owner || owner === callbackFreeMetadataUnavailable) return false
    return seedMetadataApply(seedSelectedResultMetadata, owner, [row, value]) as boolean
  } catch {
    return false
  }
}
