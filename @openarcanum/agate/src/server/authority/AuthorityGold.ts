// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { readOwnedRegistryGenerationMetadata } from '../../shared/entity/OwnedRegistryGeneration'
import type {
  ScriptInvocation,
  ScriptItemLifecycle,
  ScriptObject,
  ScriptTransactionDraft,
} from '../../shared/scripting/ScriptApi'
import type {
  EntityAllocationLease,
  StagedEntityAllocation,
  StagedEntityRegistration,
} from '../../shared/entity/Manager'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Prototype from '../../shared/entity/Prototype'
import Flags from '../../shared/Flags'
import { stageOriginalGoldTransfer, type OriginalGoldPile } from '../trade/OriginalGoldTransfer'
import { transferOriginalScriptGold } from '../trade/OriginalDialogueMoney'
import {
  originalWholeItemRemoveCheck,
  transferOriginalWholeItem,
  type OriginalWholeItemTransferResult,
} from '../trade/OriginalWholeItemTransfer'
import {
  dropOriginalGoldToGround,
  insertOriginalGold,
  type OriginalGoldInsertionResult,
} from '../trade/OriginalGoldGround'
import { dropOriginalDialogueItem, type OriginalDialogueItemDropHost } from '../trade/OriginalDialogueItemDrop'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import { checkOriginalInventoryInsertion, type OriginalInventoryInsertHost } from '../trade/OriginalInventoryGrid'
import type AuthorityOriginalNpcEquipment from './AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentOwnershipRestore } from './AuthorityOriginalNpcEquipment'
import InventoryOwnership, {
  prepareInventoryOriginalNpcEquipmentRestore,
  prepareExactWrites,
  type ItemRecord,
  type OwnershipSnapshot,
  type GoldOwnershipUniverse,
  type OwnershipTransaction,
  type OwnerRecord,
  type ForcedRemovalToken,
} from './InventoryOwnership'
import AuthoritySectorPlacement from './AuthoritySectorPlacement'
import AuthorityItemTransactions, { readAuthorityItemFinalCandidate } from './AuthorityItemTransactions'
import {
  assertOriginalItemBirthTerrain,
  originalItemBirthBaseFlags,
  type OriginalItemBirthTerrain,
} from './OriginalItemBirthTerrain'
import { authorityMapId, authorityMaps, sameAuthorityWorld } from './AuthorityWorldScope'
import {
  exactKeys,
  integer,
  position,
  validPosition,
  type AuthorityEntity,
  type ItemEntity,
  type OwnWrite,
  type Position,
  type Transaction,
} from './AuthorityTypes'
const goldOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  goldRegistryIsProxy = types.isProxy

export interface GoldBirth {
  readonly id: string
  readonly sequence: number
  readonly prototypeId: 9076
  readonly mapId: string
  readonly location: Position
  readonly terrainIdentity: string | null
}
/** Modern allocation lineage for a genuinely born pile. Owned-single-cell
 * lineage is deliberately separate from an original source birth witness. */
export interface GoldReferenceMember {
  readonly declaration: GoldBirth
  readonly profile: AuthorityGoldOptions['insertionProfile']
  readonly templateIdentity: string
  readonly active: boolean
  assertCurrent(): void
}
/** Private-template identity only; this is not an item allocation or source
 * light-field declaration. Owned light slots must be authored separately. */
export interface AuthorityGoldLightTemplate {
  readonly profile: 'authority-gold-light-template-v1'
  readonly version: 1
  readonly templateIdentity: string
}
interface GoldLightTemplateProof {
  readonly owner: WeakRef<AuthorityGold>
  readonly manager: WeakRef<Manager>
  readonly scope: WeakRef<object>
  readonly identity: string
  readonly profile: AuthorityGoldOptions['insertionProfile']
  readonly review: (this: AuthorityGold, scope: object, identity: string) => void
}
const goldLightTemplateProofs = new WeakMap<AuthorityGoldLightTemplate, GoldLightTemplateProof>()
export function readAuthorityGoldLightTemplate(
  value: AuthorityGoldLightTemplate,
  owner: AuthorityGold,
  manager: Manager,
): Readonly<{ templateIdentity: string; profile: AuthorityGoldOptions['insertionProfile']; prototypeId: 9076 }> {
  const proof = value && typeof value === 'object' ? goldLightTemplateProofs.get(value) : undefined,
    scope = proof?.scope.deref()
  if (!proof || proof.owner.deref() !== owner || proof.manager.deref() !== manager || !scope)
    fail('unminted or expired Gold light template')
  proof.review.call(owner, scope, proof.identity)
  return Object.freeze({ templateIdentity: proof.identity, profile: proof.profile, prototypeId: 9076 })
}
/** Original normal-create lineage, not a permission to transfer or expose a
 * pile. Only this currency service can mint the exact allocated birth witness. */
export interface OriginalGoldBirthSourceMember {
  readonly declaration: GoldBirth
  readonly terrain: OriginalItemBirthTerrain
  readonly active: boolean
  assertCurrent(): void
}
const originalGoldSourceMembers = new WeakMap<object, { readonly entity: ItemEntity; readonly check: () => void }>()
export function assertOriginalGoldBirthSourceMember(
  value: unknown,
  entity: AuthorityEntity,
): asserts value is OriginalGoldBirthSourceMember {
  const proof = value && typeof value === 'object' ? originalGoldSourceMembers.get(value) : undefined
  if (!proof || proof.entity !== entity) fail('uncaptured original Gold birth source witness')
  proof.check()
}
export interface GoldSnapshot {
  version: 2
  allocator: number
  births: GoldBirth[]
  quantities: { id: string; quantity: number }[]
  caches: { id: string; goldId: string | null }[]
}
/** Private authorization for retained born Gold omitted from this exact live
 * or prepared currency partition. It never enters a checkpoint or the wire. */
export interface OmittedFutureGoldTerrain {
  readonly profile: 'omitted-future-gold-terrain-v1'
  readonly version: 1
}
interface OmittedFutureGoldTerrainRow {
  readonly id: string
  readonly entity: Entity
  readonly wading: boolean
}
interface OmittedFutureGoldTerrainProof {
  readonly manager: Manager
  readonly registry: ReadonlyMap<string, Entity>
  readonly rows: readonly OmittedFutureGoldTerrainRow[]
  review(): void
}
const omittedFutureGoldTerrainProofs = new WeakMap<OmittedFutureGoldTerrain, OmittedFutureGoldTerrainProof>()
export function readOmittedFutureGoldTerrain(
  value: OmittedFutureGoldTerrain,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): readonly OmittedFutureGoldTerrainRow[] {
  const proof = value && typeof value === 'object' ? omittedFutureGoldTerrainProofs.get(value) : undefined
  if (!proof || proof.manager !== manager || proof.registry !== registry)
    fail('unreviewed omitted future Gold terrain world')
  proof.review()
  return proof.rows
}
interface AuthorityGoldCommonOptions {
  readonly ownership: InventoryOwnership
  readonly factory: Pick<Manager, 'stageEntity' | 'prepareStagedEntities'>
  readonly transactions?: AuthorityItemTransactions
  readonly template: { readonly basicPrototypeId: 9056; readonly prototypeId: 9076; readonly raw: unknown }
  /** Explicit approved initial piles; no source inventory or funds are seeded. */
  readonly existingIds: readonly string[]
  readonly recipientIds: readonly string[]
  /** Optional explicit managed critter-cache partition. Other original NPC
   * caches remain untouched and cannot be queried through this service. */
  readonly cacheOwnerIds?: readonly string[]
  /** Explicit source-lineage attestation for lazy generated NPC enrollment.
   * The optional universe is the complete prepared checkpoint ownership set.
   * This callback must finish synchronously and prove original null Gold cache;
   * it must not repair, scan inventories, or mutate authoritative state. */
  reviewAdditionalRecipient?(entity: AuthorityEntity, candidateUniverse?: GoldOwnershipUniverse): void
  readonly lifecycle: () => ScriptItemLifecycle
  invokeHook(
    point: 4 | 21 | 32,
    itemId: string,
    triggererId: string,
    extraId: string | null,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean
}
export interface OriginalGoldGridHost {
  /** Resolve source-backed, lazy reads against this same draft. */
  insertionHost(itemId: string, recipientId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertHost
  /** Validate the complete restored/live candidate, not the live objects in
   * place of saved inventory locations. Must finish synchronously. */
  validateOwnership(
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners?: ReadonlyMap<string, OwnerRecord>,
  ): void
  /** Native NPC_FLAGS CheckWield is staged by the central social participant. */
  stageNpcCheckWield(holderId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
}
export type AuthorityGoldOptions = AuthorityGoldCommonOptions &
  (
    | Readonly<{ insertionProfile: 'owned-single-cell-v1'; originalGrid?: never; terrainAt?: never }>
    | Readonly<{
        insertionProfile: 'original-grid-v1'
        originalGrid: OriginalGoldGridHost
        terrainAt(mapId: string, location: Position): OriginalItemBirthTerrain
      }>
  )
/** All callbacks are synchronously bound to this exact active draft by the
 * trusted source host. No absent/empty-query/decay fallback is supplied. */
export interface AuthorityGoldDecayHost {
  cancelDecay(itemId: string): void
  scheduleDecay(itemId: string, delayMs: number): void
}
export type AuthorityGoldGroundHost = Omit<OriginalDialogueItemDropHost, 'guard' | 'ground' | 'scheduleDecay'> &
  AuthorityGoldDecayHost &
  Readonly<{ mapId: string }>
export interface AuthorityGoldItemFact {
  readonly id: string
  readonly quantity: number
  readonly parent: string | null
  readonly destroyed: boolean
  readonly mapId: string
  readonly location: readonly [number, number]
}
export interface AuthorityGoldGroundDropResult {
  readonly sourceId: string
  readonly quantity: number
  readonly droppedId: string
  readonly heldId?: string
  readonly source: AuthorityGoldItemFact
  readonly dropped: AuthorityGoldItemFact
}
export type AuthorityGoldNativeTransferResult = OriginalWholeItemTransferResult &
  Readonly<{
    gold?: OriginalGoldInsertionResult & Readonly<{ source: AuthorityGoldItemFact; held: AuthorityGoldItemFact }>
  }>

export interface PreparedGoldRestore {
  readonly universe: GoldOwnershipUniverse
  readonly registration:
    | StagedEntityRegistration
    | (Transaction & { readonly entityRegistry?: ReadonlyMap<string, Entity>; publish(): void; preflight(): void })
  readonly ownership: OwnershipTransaction
  readonly currency: OwnershipTransaction
  readonly omittedFutureTerrain: OmittedFutureGoldTerrain
  getObject(id: string): ScriptObject | null | undefined
  /** Release only newly staged/unregistered resources after rejection. */
  discard(): void
}
/** Allocations remain unpublished until the host builds one complete registry
 * for NPC and Gold births. Ownership is validated only against that final universe. */
export interface PreparedGoldRestoreResources {
  readonly allocations: readonly StagedEntityAllocation[]
  prepare(
    sectors: AuthoritySectorPlacement,
    baseUniverse?: GoldOwnershipUniverse,
    registration?: PreparedGoldRestore['registration'],
    equipment?: Readonly<{
      owner: AuthorityOriginalNpcEquipment
      token: AuthorityOriginalNpcEquipmentOwnershipRestore
    }>,
    npcRecipientUniverse?: GoldOwnershipUniverse,
    /** Conservative external quantity/cache dirtiness joins this single Ownership
     * transaction. It grants no allocation, Source or saved-quantity authority. */
    inventoryChangedHint?: boolean,
  ): PreparedGoldRestore
  discard(): void
}
interface BirthRecord {
  readonly declaration: GoldBirth
  readonly record: ItemRecord
  readonly creationWading: boolean
  readonly sourceFlags: readonly string[]
  readonly templateIdentity: string
  readonly allocation?: StagedEntityAllocation
}
interface Proof {
  readonly id: string
  readonly sourcePath: string
  readonly originalBirth?: GoldBirth
  readonly base: ItemEntity['base']
  readonly item: ItemEntity['item']
  readonly gold: NonNullable<ItemEntity['gold']>
  readonly spell: ItemEntity['spell']
  readonly itemFlags: object
  readonly flags: string
  readonly fields: string
  readonly baseFlags: string
}
interface RecipientProof {
  readonly entity: AuthorityEntity
  readonly id: string
  readonly ecsId: string
  readonly base: AuthorityEntity['base']
  readonly prototype: number
  readonly critter: AuthorityEntity['critter']
  readonly npc: AuthorityEntity['npc']
}
interface Candidate {
  recipients: ReadonlySet<string>
  cacheOwners: ReadonlyMap<string, AuthorityEntity>
  recipientUniverse?: GoldOwnershipUniverse
  recipientChecks: (() => void)[]
  quantities: Map<string, number>
  caches: Map<string, string | null>
  births: Map<string, BirthRecord>
  retained: Map<string, BirthRecord>
  allocator: number
  allocations: StagedEntityAllocation[]
  registration?: PreparedGoldRestore['registration']
  currency?: OwnershipTransaction
  sealed: boolean
  applied: boolean
  discarded: boolean
}
interface GoldReferenceTransition {
  readonly beforeBirths: ReadonlyMap<string, BirthRecord>
  readonly beforeRetained: ReadonlyMap<string, BirthRecord>
  readonly births: ReadonlyMap<string, BirthRecord>
  readonly retained: ReadonlyMap<string, BirthRecord>
  readonly beforeTransition: WeakRef<GoldReferenceTransition> | null
  readonly beforeEpoch: number
  afterEpoch?: number
  phase: 'prepared' | 'applied' | 'rolled-back'
}
interface GoldRestoreReferenceScope {
  readonly state: object
  readonly registration: PreparedGoldRestore['registration']
  readonly epoch: number
  readonly registry: ReadonlyMap<string, Entity>
  revoked: boolean
}
interface GoldReferenceCapture {
  readonly entity: WeakRef<Entity>
  readonly birth: WeakRef<BirthRecord>
  readonly proof: WeakRef<Proof>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly births: WeakRef<ReadonlyMap<string, BirthRecord>>
  readonly retained: WeakRef<ReadonlyMap<string, BirthRecord>>
  readonly prototype: WeakRef<Prototype>
  readonly componentList: WeakRef<Entity['components']>
  readonly components: readonly {
    readonly token: Entity['components'][number]
    readonly value: WeakRef<object>
    readonly alias?: WeakRef<object>
  }[]
  readonly id: string
  readonly active: boolean
  readonly templateIdentity: string
  readonly epoch: number
  readonly draft?: WeakRef<ScriptTransactionDraft>
  readonly universe?: WeakRef<GoldOwnershipUniverse>
  lease?: EntityAllocationLease
}
// This escaping closure is created outside the service's lexical environment.
// Holding a disposed member retains no service, draft, registry or pooled graph.
function goldReferenceReader(
  service: WeakRef<AuthorityGold>,
  capture: GoldReferenceCapture,
  review: (this: AuthorityGold, capture: GoldReferenceCapture) => void,
): () => void {
  return () => {
    const current = service.deref()
    if (!current) fail('expired born Gold reference')
    review.call(current, capture)
  }
}
const MAX = 0x7fffffff,
  MAX_BIRTHS = 65536
const GoldTransitionWeakRef = WeakRef,
  goldTransitionDeref = WeakRef.prototype.deref,
  goldTransitionApply = Reflect.apply
function fail(message: string): never {
  throw Object.assign(new Error(`Original Gold: ${message}`), { code: 'UNSUPPORTED_OPERATION' })
}
function quantity(value: unknown): asserts value is number {
  if (!integer(value) || value < 0 || value > MAX) fail('quantity must be a nonnegative signed int32')
}
function objectId(value: unknown): asserts value is string {
  if (
    typeof value !== 'string' ||
    !value ||
    value.length > 1024 ||
    value.trim() !== value ||
    /[\x00-\x1f\x7f]/.test(value)
  )
    fail('invalid stable object identity')
}
const noRegistration = (): PreparedGoldRestore['registration'] => ({
  apply() {},
  rollback() {},
  publish() {},
  preflight() {},
})
const copyBirth = (value: GoldBirth): GoldBirth =>
  Object.freeze({ ...value, location: Object.freeze([...value.location]) as unknown as Position })
const fields = (entity: ItemEntity) =>
  JSON.stringify([
    entity.base.type,
    entity.base.prototype,
    entity.item.weight,
    entity.item.magicWeightAdj,
    entity.item.magicTechComplexity,
    ...['manaStore', 'spellManaStore', 'aiAction', 'discipline'].map(
      key => (entity.item as unknown as Record<string, unknown>)[key],
    ),
    entity.spell ? [...entity.spell.flags] : null,
    (entity.gold as unknown as { flags?: Iterable<string> })?.flags
      ? [...(entity.gold as unknown as { flags: Iterable<string> }).flags]
      : null,
  ])

/** Runtime currency retains real Gold components and cached handles. Ownership
 * alone owns parents/lists/tombstones; this service owns quantities, caches and
 * retained birth metadata, never a parallel scalar wallet. */
export default class AuthorityGold {
  static readonly #lightTemplateReader = AuthorityGold.prototype.referenceTemplate
  #lightTemplateOptions: AuthorityGoldOptions | null = null
  #lightTemplateScope: object | null = Object.freeze({})
  readonly ownership: InventoryOwnership
  readonly transactions: AuthorityItemTransactions
  private readonly proofs = new Map<ItemEntity, Proof>()
  private readonly fixed = new Map<string, ItemRecord>()
  private cacheOwners: ReadonlyMap<string, AuthorityEntity> = new Map()
  private recipients: ReadonlySet<string>
  private readonly fixedCacheOwners = new Map<string, AuthorityEntity>()
  private readonly fixedRecipients: ReadonlySet<string>
  private readonly recipientProofs = new WeakMap<AuthorityEntity, RecipientProof>()
  private readonly candidates = new WeakMap<ScriptTransactionDraft, Candidate>()
  private readonly pending = new Set<Candidate>()
  private readonly restoreDiscards = new Set<() => void>()
  private readonly terrainProofs = new Set<OmittedFutureGoldTerrain>()
  private liveTerrainProof: OmittedFutureGoldTerrain | null = null
  private terrainRestoreEpoch = 0
  private referenceEpoch = 0
  #referenceTransition: WeakRef<GoldReferenceTransition> | null = null
  private referencesClosed = false
  private readonly referenceTransitions = new WeakMap<object, GoldReferenceTransition>()
  private readonly birthLeases = new WeakMap<BirthRecord, EntityAllocationLease>()
  private readonly restoreReferenceScopes = new WeakMap<GoldOwnershipUniverse, GoldRestoreReferenceScope>()
  private births = new Map<string, BirthRecord>()
  private retained = new Map<string, BirthRecord>()
  private allocator = 1
  constructor(private readonly options: AuthorityGoldOptions) {
    this.options = Object.freeze({ ...options })
    options = this.options
    this.#lightTemplateOptions = options
    this.ownership = options.ownership
    this.transactions = options.transactions ?? new AuthorityItemTransactions(this.ownership, options.factory)
    if (this.transactions.ownership !== this.ownership || this.transactions.factory !== options.factory)
      fail('item transaction coordinator belongs to another service world')
    const original = options.insertionProfile === 'original-grid-v1'
    if (
      options.template.basicPrototypeId !== 9056 ||
      options.template.prototypeId !== 9076 ||
      (!original && options.insertionProfile !== 'owned-single-cell-v1') ||
      (original &&
        (!options.originalGrid ||
          typeof options.originalGrid.insertionHost !== 'function' ||
          typeof options.originalGrid.validateOwnership !== 'function' ||
          typeof options.originalGrid.stageNpcCheckWield !== 'function' ||
          typeof options.terrainAt !== 'function')) ||
      (!original && options.terrainAt !== undefined) ||
      !Array.isArray(options.recipientIds) ||
      new Set(options.recipientIds).size !== options.recipientIds.length ||
      options.recipientIds.some(
        id =>
          !(original ? ['Pc', 'Npc', 'Container'] : ['Pc', 'Container']).includes(
            this.ownership.owners.get(id)?.entity.base.type ?? '',
          ),
      ) ||
      !Array.isArray(options.existingIds) ||
      new Set(options.existingIds).size !== options.existingIds.length
    )
      fail('invalid reviewed Gold template/profile')
    const cacheIds = options.cacheOwnerIds
    if (
      cacheIds !== undefined &&
      (!Array.isArray(cacheIds) ||
        new Set(cacheIds).size !== cacheIds.length ||
        cacheIds.some(id => {
          const owner = this.ownership.owners.get(id)
          return !owner || !['Pc', 'Npc'].includes(owner.entity.base.type) || !Object.hasOwn(owner.component, 'goldId')
        }) ||
        options.recipientIds.some(
          id => ['Pc', 'Npc'].includes(this.ownership.owners.get(id)!.entity.base.type) && !cacheIds.includes(id),
        ))
    )
      fail('invalid explicit Gold cache owner partition')
    if (
      options.reviewAdditionalRecipient !== undefined &&
      (!original || typeof options.reviewAdditionalRecipient !== 'function' || cacheIds === undefined)
    )
      fail('additional recipient review requires an explicit original cache partition')
    this.recipients = new Set(options.recipientIds)
    this.fixedRecipients = this.recipients
    for (const id of options.existingIds) {
      objectId(id)
      const record = this.ownership.items.get(id)
      if (!record) fail('approved initial pile is missing')
      if (
        cacheIds &&
        record.initialOwner &&
        ['Pc', 'Npc'].includes(this.ownership.owners.get(record.initialOwner)?.entity.base.type ?? '') &&
        !cacheIds.includes(record.initialOwner)
      )
        fail('approved initial Gold holder is outside the cache partition')
      this.capture(record.entity)
      this.fixed.set(id, record)
    }
    this.ownership.bindGoldProfile(
      entity => this.reviewGold(entity),
      (id, holderId, draft) => {
        const candidate = this.candidate(draft)
        if (holderId && candidate.caches.get(holderId) === id) candidate.caches.set(holderId, null)
      },
      (id, draft) => this.amount(id, draft),
    )
    if (options.insertionProfile === 'original-grid-v1')
      this.ownership.bindOriginalGoldGrid(options.recipientIds, (snapshot, records, owners) => {
        if (options.originalGrid.validateOwnership(snapshot, records, owners) !== undefined)
          fail('original grid validation must finish synchronously')
      })
    for (const [id, owner] of this.ownership.owners)
      if (
        (!cacheIds || cacheIds.includes(id)) &&
        ['Pc', 'Npc'].includes(owner.entity.base.type) &&
        Object.hasOwn(owner.component, 'goldId')
      ) {
        this.fixedCacheOwners.set(id, owner.entity)
      }
    this.cacheOwners = new Map(this.fixedCacheOwners)
    this.validateCurrent()
  }

  private capture(entity: ItemEntity, originalBirth?: GoldBirth): void {
    const sourceFlags = originalBirth ? [...entity.item.flags] : this.ownership.itemFlagsForIdentity(entity)
    if (
      entity.base.type !== 'Gold' ||
      entity.base.prototype !== 9076 ||
      !entity.gold ||
      !entity.item.flags ||
      sourceFlags.length ||
      (entity.item.magicTechComplexity !== undefined && entity.item.magicTechComplexity !== 0) ||
      (entity.item.magicWeightAdj !== undefined && entity.item.magicWeightAdj !== 0) ||
      ['manaStore', 'spellManaStore', 'aiAction', 'discipline'].some(key => {
        const value = (entity.item as unknown as Record<string, unknown>)[key]
        return value !== undefined && value !== 0
      }) ||
      (entity.spell && [...entity.spell.flags].length)
    )
      fail('unreviewed Gold component/effects')
    quantity(entity.gold.quantity)
    this.proofs.set(entity, {
      id: entity.id,
      sourcePath: entity.sourcePath,
      ...(originalBirth ? { originalBirth: copyBirth(originalBirth) } : {}),
      base: entity.base,
      item: entity.item,
      gold: entity.gold,
      spell: entity.spell,
      itemFlags: entity.item.flags,
      flags: JSON.stringify(sourceFlags),
      fields: fields(entity),
      baseFlags: JSON.stringify([...entity.base.flags].filter(flag => !['Inventory', 'Destroyed'].includes(flag))),
    })
  }

  reviewGold(entity: ItemEntity): boolean {
    const proof = this.proofs.get(entity)
    return (
      !!proof &&
      entity.id === proof.id &&
      entity.sourcePath === proof.sourcePath &&
      entity.base === proof.base &&
      entity.item === proof.item &&
      entity.gold === proof.gold &&
      entity.spell === proof.spell &&
      entity.item.flags === proof.itemFlags &&
      JSON.stringify(this.ownership.itemFlagsForIdentity(entity)) === proof.flags &&
      fields(entity) === proof.fields &&
      JSON.stringify([...entity.base.flags].filter(flag => !['Inventory', 'Destroyed'].includes(flag))) ===
        proof.baseFlags
    )
  }

  private birthTerrain(mapId: string, location: Position, expected?: string | null): OriginalItemBirthTerrain | null {
    if (this.options.insertionProfile !== 'original-grid-v1') {
      if (expected !== undefined && expected !== null) fail('owned Gold cannot import original terrain lineage')
      return null
    }
    const terrain = this.options.terrainAt(mapId, location)
    if (terrain && typeof Reflect.get(terrain, 'then') === 'function') {
      void Promise.resolve(terrain).catch(() => {})
      fail('Gold terrain must finish synchronously')
    }
    assertOriginalItemBirthTerrain(terrain)
    if (
      terrain.mapId !== mapId ||
      !terrain.location.every((value, index) => value === location[index]) ||
      (expected !== undefined && terrain.identity !== expected)
    )
      fail('Gold birth terrain identity changed')
    return terrain
  }

  private captureBirth(entity: ItemEntity, declaration: GoldBirth): void {
    this.ownership.preparePooledItemSourceBirth(entity)
    const terrain = this.birthTerrain(declaration.mapId, declaration.location, declaration.terrainIdentity)
    if (this.options.insertionProfile === 'original-grid-v1') {
      // Native00442260 ORs Dynamic and projects tile metadata onto Wading
      // before insertion. Read terrain at the birth location, not the shop's
      // original location: an enrolled merchant may have moved.
      if (!(entity.base.flags instanceof Flags)) fail('native Gold creation requires the real Flags component')
      if (!terrain) fail('native Gold terrain is missing')
      entity.base.flags.set([...originalItemBirthBaseFlags([...entity.base.flags], terrain)])
      this.capture(entity, declaration)
    } else this.capture(entity)
  }

  private referenceTemplate(): { prototype: Prototype; identity: string } {
    const manager = this.ownership.bindingMap.entityManager
    if (!(manager instanceof Manager) || this.options.factory !== manager)
      fail('born Gold references require the real Manager')
    const prototype = manager.prototypes.get('9076')
    if (
      !(prototype instanceof Prototype) ||
      prototype.manager !== manager ||
      prototype.base?.prototype !== 9076 ||
      prototype.base.type !== 'Gold'
    )
      fail('born Gold prototype identity changed')
    // Only the private authored template and the canonical PRO's source JSON
    // enter this digest. Component/Entity graphs and live quantities do not.
    const source = prototype.components.map(token => {
      const name = Entity.componentToName(token),
        component = Reflect.get(prototype, name)
      const raw: unknown = component?._originalData
      if (!raw || typeof raw !== 'object') fail('born Gold prototype source is missing')
      return [name, raw]
    })
    const identity = createHash('sha256')
      .update(
        JSON.stringify([
          'openarcanum-born-gold-template-v1',
          this.options.insertionProfile,
          this.options.template.basicPrototypeId,
          this.options.template.prototypeId,
          this.options.template.raw,
          source,
        ]),
      )
      .digest('hex')
    return { prototype, identity }
  }
  /** Available before the first birth, but independently reviewed against the
   * real Manager and private template on every seed-facade read. */
  captureLightTemplate(): AuthorityGoldLightTemplate {
    const options = this.#lightTemplateOptions
    if (
      !this.#lightTemplateScope ||
      !options ||
      this.options !== options ||
      this.ownership !== options.ownership ||
      this.referencesClosed
    )
      fail('closed Gold light template')
    const manager = options.ownership.bindingMap.entityManager
    if (!(manager instanceof Manager)) fail('Gold light template requires the real Manager')
    const template = AuthorityGold.#lightTemplateReader.call(this),
      cap: AuthorityGoldLightTemplate = Object.freeze({
        profile: 'authority-gold-light-template-v1',
        version: 1,
        templateIdentity: template.identity,
      })
    goldLightTemplateProofs.set(cap, {
      owner: new WeakRef(this),
      manager: new WeakRef(manager),
      scope: new WeakRef(this.#lightTemplateScope),
      identity: template.identity,
      profile: options.insertionProfile,
      review: this.#reviewLightTemplate,
    })
    return cap
  }
  #reviewLightTemplate(scope: object, identity: string): void {
    const options = this.#lightTemplateOptions
    if (
      this.#lightTemplateScope !== scope ||
      !options ||
      this.options !== options ||
      this.ownership !== options.ownership ||
      this.referencesClosed ||
      AuthorityGold.#lightTemplateReader.call(this).identity !== identity
    )
      fail('Gold light template was superseded')
  }

  private referencePartition(context?: { draft?: ScriptTransactionDraft; universe?: GoldOwnershipUniverse }): {
    births: ReadonlyMap<string, BirthRecord>
    retained: ReadonlyMap<string, BirthRecord>
    registry: ReadonlyMap<string, Entity>
  } {
    if (this.referencesClosed || (context?.draft && context.universe))
      fail('expired or ambiguous born Gold reference context')
    let transition: GoldReferenceTransition | undefined, registry: ReadonlyMap<string, Entity>
    if (context?.draft) {
      const token = this.transactions.finalCandidate(context.draft)
      if (!token) fail('born Gold reference requires a sealed common item draft')
      const final = readAuthorityItemFinalCandidate(token, this.transactions),
        candidate = this.candidates.get(context.draft)
      registry = final.entityRegistry
      if (candidate) {
        if (!candidate.sealed || candidate.discarded || candidate.registration !== final.registration)
          fail('expired born Gold currency candidate')
        transition = this.referenceTransitions.get(candidate)
        if (!transition) fail('unsealed born Gold currency metadata')
      }
    } else if (context?.universe) {
      const scope = this.restoreReferenceScopes.get(context.universe)
      if (!scope || scope.revoked || scope.epoch !== this.terrainRestoreEpoch)
        fail('unreviewed or expired born Gold restore universe')
      scope.registration.preflight()
      transition = this.referenceTransitions.get(scope.state)
      if (!transition) fail('unsealed born Gold restore metadata')
      registry = scope.registry
      if (
        !scope.registration.entityRegistry &&
        (this.ownership.bindingMap.entityManager.entities as unknown) !== registry
      )
        fail('born Gold restore registry was superseded')
    } else registry = this.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>
    if (!transition) return { births: this.births, retained: this.retained, registry }
    if (transition.phase === 'prepared') {
      if (
        this.referenceEpoch !== transition.beforeEpoch ||
        this.births !== transition.beforeBirths ||
        this.retained !== transition.beforeRetained
      )
        fail('born Gold candidate baseline was superseded')
    } else if (
      transition.phase !== 'applied' ||
      this.referenceEpoch !== transition.afterEpoch ||
      this.births !== transition.births ||
      this.retained !== transition.retained
    )
      fail('born Gold candidate metadata was superseded')
    return { births: transition.births, retained: transition.retained, registry }
  }

  /** A separate allocation capability for all actually born Gold. Fixed and
   * startup piles remain the responsibility of their initial-world witness. */
  referenceMember(
    entity: AuthorityEntity,
    context?: { draft?: ScriptTransactionDraft; universe?: GoldOwnershipUniverse },
  ): GoldReferenceMember | null {
    if (this.referencesClosed) fail('expired born Gold reference context')
    // Reference classification probes every lifecycle host for a new NPC and
    // its copied children. A different host's genuine ownership universe is
    // not a Gold restore capability. First establish that this exact private
    // allocation could be one of our births; no context is consumed for an
    // unrelated allocation or an explicitly fixed/startup pile.
    const item = entity as ItemEntity
    if (!this.proofs.has(item) || this.fixed.get(entity.id)?.entity === item) return null
    const partition = this.referencePartition(context),
      birth = partition.retained.get(entity.id)
    if (!birth || birth.record.entity !== entity) return null
    const proof = this.proofs.get(item),
      current = entity as unknown as Entity
    if (!proof) fail('born Gold reference has no allocation proof')
    const template = this.referenceTemplate(),
      active = partition.births.has(entity.id)
    const capture: GoldReferenceCapture = {
      entity: new WeakRef(current),
      birth: new WeakRef(birth),
      proof: new WeakRef(proof),
      registry: new WeakRef(partition.registry),
      births: new WeakRef(partition.births),
      retained: new WeakRef(partition.retained),
      prototype: new WeakRef(template.prototype),
      componentList: new WeakRef(current.components),
      components: Object.freeze(
        current.components.map(token => {
          const value = Reflect.get(current, Entity.componentToName(token)) as object,
            alias: unknown = Reflect.get(value, '_prototype')
          if (alias !== undefined && (!alias || typeof alias !== 'object'))
            fail('born Gold component prototype identity changed')
          return {
            token,
            value: new WeakRef(value),
            ...(alias === undefined ? {} : { alias: new WeakRef(alias as object) }),
          }
        }),
      ),
      id: entity.id,
      active,
      templateIdentity: birth.templateIdentity,
      epoch: this.referenceEpoch,
      ...(context?.draft ? { draft: new WeakRef(context.draft) } : {}),
      ...(context?.universe ? { universe: new WeakRef(context.universe) } : {}),
    }
    const assertCurrent = goldReferenceReader(new WeakRef(this), capture, AuthorityGold.prototype.reviewReference)
    assertCurrent()
    return Object.freeze({
      declaration: copyBirth(birth.declaration),
      profile: this.options.insertionProfile,
      templateIdentity: birth.templateIdentity,
      active,
      assertCurrent,
    })
  }

  private reviewReference(capture: GoldReferenceCapture): void {
    const entity = capture.entity.deref(),
      birth = capture.birth.deref(),
      proof = capture.proof.deref(),
      draft = capture.draft?.deref(),
      universe = capture.universe?.deref()
    if (!entity || !birth || !proof || (capture.draft && !draft) || (capture.universe && !universe))
      fail('expired born Gold reference')
    const partition = this.referencePartition(draft ? { draft } : universe ? { universe } : undefined),
      template = this.referenceTemplate()
    if (
      (!draft && !universe && this.referenceEpoch !== capture.epoch) ||
      partition.registry !== capture.registry.deref() ||
      partition.births !== capture.births.deref() ||
      partition.retained !== capture.retained.deref() ||
      partition.retained.get(capture.id) !== birth ||
      partition.births.has(capture.id) !== capture.active ||
      (birth.record.entity as unknown) !== entity ||
      entity.id !== capture.id ||
      entity.sourcePath !== capture.id ||
      partition.registry.get(capture.id) !== entity ||
      this.proofs.get(birth.record.entity) !== proof ||
      !this.reviewGold(birth.record.entity) ||
      !sameAuthorityWorld(this.ownership.bindingMap, entity.map as unknown as AuthorityEntity['map']) ||
      template.prototype !== capture.prototype.deref() ||
      template.identity !== capture.templateIdentity ||
      birth.templateIdentity !== capture.templateIdentity ||
      entity.components !== capture.componentList.deref() ||
      entity.components.length !== capture.components.length ||
      entity.components.some(
        (token, index) =>
          token !== capture.components[index]!.token ||
          Reflect.get(entity, Entity.componentToName(token)) !== capture.components[index]!.value.deref() ||
          Reflect.get(capture.components[index]!.value.deref()!, '_prototype') !==
            capture.components[index]!.alias?.deref(),
      )
    )
      fail('born Gold reference allocation, lineage or partition was superseded')
    this.birthTerrain(birth.declaration.mapId, birth.declaration.location, birth.declaration.terrainIdentity)
    const manager = this.ownership.bindingMap.entityManager as unknown as Manager
    let birthLease = this.birthLeases.get(birth)
    if (entity.manager !== manager || (birthLease && !birthLease.isCurrent()))
      fail('born Gold allocation lease expired')
    if (capture.lease) {
      if (!capture.lease.isCurrent() || (!draft && !universe && manager.entities !== partition.registry))
        fail('born Gold allocation lease expired')
    } else if (manager.entities.get(entity.id) === entity) {
      if (!draft && !universe && manager.entities !== partition.registry) fail('born Gold registry was superseded')
      // A live birth always received its lease while its original registration
      // applied. Never mint a new lease for an old record after pooled reuse.
      if (!birthLease) {
        const registration = draft
          ? readAuthorityItemFinalCandidate(this.transactions.finalCandidate(draft)!, this.transactions).registration
          : universe
            ? this.restoreReferenceScopes.get(universe)?.registration
            : undefined
        if (
          !registration ||
          !('entities' in registration) ||
          !Array.isArray(registration.entities) ||
          !registration.entities.includes(entity) ||
          birth.allocation?.entity !== entity
        )
          fail('born Gold live allocation has no original lease')
        registration.preflight()
        birthLease = manager.captureEntityAllocation(entity)
        this.birthLeases.set(birth, birthLease)
      }
      capture.lease = birthLease
    } else {
      const registration = draft
        ? readAuthorityItemFinalCandidate(this.transactions.finalCandidate(draft)!, this.transactions).registration
        : universe
          ? this.restoreReferenceScopes.get(universe)?.registration
          : undefined
      if (
        !registration ||
        !('entities' in registration) ||
        !Array.isArray(registration.entities) ||
        !registration.entities.includes(entity) ||
        birth.allocation?.entity !== entity
      )
        fail('born Gold pending allocation has no sealed registration')
      registration.preflight()
    }
  }

  sourceMember(entity: AuthorityEntity): OriginalGoldBirthSourceMember | null {
    const item = entity as ItemEntity,
      proof = this.proofs.get(item),
      declaration = proof?.originalBirth
    if (!proof || !declaration) return null
    const terrain = this.birthTerrain(declaration.mapId, declaration.location, declaration.terrainIdentity)
    if (!terrain) fail('original Gold source member has no terrain witness')
    const active = this.retained.has(declaration.id) ? this.births.has(declaration.id) : true
    const check = () => {
      this.birthTerrain(declaration.mapId, declaration.location, declaration.terrainIdentity)
      if (
        this.proofs.get(item) !== proof ||
        this.options.insertionProfile !== 'original-grid-v1' ||
        !this.reviewGold(item) ||
        item.id !== declaration.id ||
        item.sourcePath !== declaration.id ||
        item.base.type !== 'Gold' ||
        item.base.prototype !== declaration.prototypeId ||
        !item.base.flags.has('Dynamic') ||
        !sameAuthorityWorld(this.ownership.bindingMap, item.map) ||
        (this.retained.has(declaration.id) ? this.births.has(declaration.id) : true) !== active ||
        (this.retained.has(declaration.id) &&
          (this.retained.get(declaration.id)!.record.entity !== item ||
            item.map.entityManager.entities.get(item.id) !== item))
      )
        fail('original Gold birth source witness was superseded')
    }
    check()
    const member: OriginalGoldBirthSourceMember = Object.freeze({ declaration, terrain, active, assertCurrent: check })
    originalGoldSourceMembers.set(member, { entity: item, check })
    return member
  }

  /** Exact retained original allocations, including inactive rewind handles.
   * Callers derive placement from ownership rather than birth metadata. */
  retainedBirthObjects(): readonly ItemEntity[] {
    if (this.options.insertionProfile !== 'original-grid-v1') return Object.freeze([])
    const objects = [...this.retained.values()].map(birth => birth.record.entity)
    for (const entity of objects) {
      const member = this.sourceMember(entity)
      if (!member) fail('retained original Gold birth has no source witness')
      member.assertCurrent()
    }
    return Object.freeze(objects)
  }

  private revokeTerrainProof(proof: OmittedFutureGoldTerrain): void {
    // Deleting the weak-map binding releases all captured graphs even if an
    // external consumer keeps the now-disposed scalar token indefinitely.
    omittedFutureGoldTerrainProofs.delete(proof)
    this.terrainProofs.delete(proof)
    if (this.liveTerrainProof === proof) this.liveTerrainProof = null
  }

  private captureOmittedTerrain(
    registry: ReadonlyMap<string, Entity>,
    births: ReadonlyMap<string, BirthRecord>,
    retained: ReadonlyMap<string, BirthRecord>,
    reviewPartition: () => void,
  ): OmittedFutureGoldTerrain {
    const manager = this.ownership.bindingMap.entityManager
    if (
      !(manager instanceof Manager) ||
      this.options.factory !== manager ||
      (!(registry instanceof Map) && (goldRegistryIsProxy(registry) || goldOwnedRegistryMetadata(registry) === null))
    )
      fail('omitted future Gold terrain requires the real source Manager registry')
    const omitted = [...retained]
      .filter(([id]) => !births.has(id) && !this.fixed.has(id))
      .map(([id, birth]) => {
        const entity = birth.record.entity as unknown as Entity,
          proof = this.proofs.get(birth.record.entity)
        if (
          !proof ||
          typeof birth.creationWading !== 'boolean' ||
          entity.id !== id ||
          entity.sourcePath !== id ||
          registry.get(entity.id) !== entity
        )
          fail('omitted future Gold has no creation allocation')
        return { id, birth, entity, proof, lease: manager.captureEntityAllocation(entity) }
      })
    const token: OmittedFutureGoldTerrain = Object.freeze({ profile: 'omitted-future-gold-terrain-v1', version: 1 })
    const review = () => {
      if (!this.terrainProofs.has(token) || this.ownership.bindingMap.entityManager !== manager)
        fail('expired omitted future Gold terrain proof')
      reviewPartition()
      for (const row of omitted) {
        const item = row.birth.record.entity
        if (
          !row.lease.isCurrent() ||
          row.entity.id !== row.id ||
          row.entity.sourcePath !== row.id ||
          registry.get(row.id) !== row.entity ||
          retained.get(row.id) !== row.birth ||
          births.has(row.id) ||
          this.proofs.get(item) !== row.proof ||
          !this.reviewGold(item) ||
          !sameAuthorityWorld(this.ownership.bindingMap, item.map)
        )
          fail('omitted future Gold terrain allocation or source was superseded')
        this.birthTerrain(
          row.birth.declaration.mapId,
          row.birth.declaration.location,
          row.birth.declaration.terrainIdentity,
        )
      }
    }
    omittedFutureGoldTerrainProofs.set(token, {
      manager,
      registry,
      rows: Object.freeze(
        omitted.map(row => Object.freeze({ id: row.id, entity: row.entity, wading: row.birth.creationWading })),
      ),
      review,
    })
    this.terrainProofs.add(token)
    try {
      review()
    } catch (error) {
      this.revokeTerrainProof(token)
      throw error
    }
    return token
  }

  /** The private terrain save omits exactly the inactive retained Gold which
   * currency's current birth/record section omits. Creation Wading is stable
   * even after later terrainWading overrides and retained rewinds. */
  omittedFutureTerrain(): OmittedFutureGoldTerrain {
    this.validateCurrent()
    if (this.liveTerrainProof) this.revokeTerrainProof(this.liveTerrainProof)
    const births = this.births,
      retained = this.retained,
      registry = this.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>
    const token = this.captureOmittedTerrain(registry, births, retained, () => {
      if (
        this.births !== births ||
        this.retained !== retained ||
        (this.ownership.bindingMap.entityManager.entities as unknown) !== registry
      )
        fail('live omitted future Gold partition changed')
    })
    this.liveTerrainProof = token
    return token
  }

  private ownerId(id: string): string {
    return id === this.ownership.actor.id ? this.ownership.actor.sourcePath : id
  }
  private records(candidate?: Candidate): Map<string, ItemRecord> {
    return new Map([
      ...this.fixed,
      ...[...(candidate?.births ?? this.births)].map(([id, birth]) => [id, birth.record] as const),
    ])
  }
  private cacheValue(id: string, candidate?: Candidate): string | null {
    if (candidate) return candidate.caches.get(id) ?? null
    const owner = this.cacheOwners.get(id)
    if (
      !owner?.critter ||
      this.ownership.owners.get(id)?.component !== owner.critter ||
      owner.map.entityManager.entities.get(owner.id) !== owner ||
      !Object.hasOwn(owner.critter, 'goldId')
    )
      fail('critter Gold cache is absent or its identity changed')
    const value = (owner.critter as unknown as { goldId: unknown }).goldId
    if (value !== null) objectId(value)
    return value
  }

  private selected(id: string, draft?: ScriptTransactionDraft): OriginalGoldPile | null {
    id = this.ownerId(id)
    const candidate = draft ? this.candidates.get(draft) : undefined,
      records = this.records(candidate)
    const owner = this.ownership.inventoryOwnerRecord(id, draft)
    if (!owner) fail('currency target has no reviewed immediate inventory')
    let pileId: string | null
    if (owner.entity.base.type === 'Container') {
      const first = this.ownership
        .ownedEntries(id, draft)
        .find(
          row =>
            this.ownership.itemView(row.id, draft)?.entity.base.type === 'Gold' &&
            this.ownership.itemView(row.id, draft)?.entity.base.prototype === 9076,
        )
      pileId = first?.id ?? null
    } else {
      if (!(candidate?.cacheOwners ?? this.cacheOwners).has(id)) fail('critter Gold cache is unknown')
      pileId = this.cacheValue(id, candidate)
    }
    if (pileId === null) return null
    const record = records.get(pileId),
      view = this.ownership.itemView(pileId, draft)
    if (
      !record ||
      !this.reviewGold(record.entity) ||
      !view ||
      view.destroyed ||
      view.parent !== id ||
      this.ownership.ownedEntries(id, draft).filter(row => row.id === pileId).length !== 1
    )
      fail('cached Gold handle is stale or not reciprocally owned')
    const value = candidate?.quantities.get(pileId) ?? record.entity.gold!.quantity
    quantity(value)
    return Object.freeze({ id: pileId, ownerId: id, quantity: value })
  }

  amount(id: string, draft?: ScriptTransactionDraft): number {
    objectId(id)
    const candidate = draft ? this.candidates.get(draft) : undefined,
      direct = this.records(candidate).get(id)
    if (direct) {
      if (!this.reviewGold(direct.entity) || direct.entity.sourcePath !== id) fail('Gold instance identity changed')
      const value = candidate?.quantities.get(id) ?? direct.entity.gold!.quantity
      quantity(value)
      return value
    }
    return this.selected(id, draft)?.quantity ?? 0
  }

  /** Read an explicitly enrolled critter cache without enrolling a recipient
   * or repairing a missing handle by searching its inventory. */
  recipientPile(id: string, draft?: ScriptTransactionDraft): OriginalGoldPile | null | undefined {
    objectId(id)
    id = this.ownerId(id)
    const candidate = draft ? this.candidates.get(draft) : undefined
    if (!(candidate?.cacheOwners ?? this.cacheOwners).has(id)) return undefined
    return this.selected(id, draft)
  }

  /** Undefined means unrelated content; retained inactive births are hidden
   * from host object lookup while their stable instances remain allocated. */
  isActive(id: string, draft?: ScriptTransactionDraft): boolean | undefined {
    const candidate = draft ? this.candidates.get(draft) : undefined
    if (this.fixed.has(id)) return true
    if ((candidate?.retained ?? this.retained).has(id)) return (candidate?.births ?? this.births).has(id)
    return undefined
  }

  hasPendingRegistrations(draft: ScriptTransactionDraft): boolean {
    return !!this.candidates.get(draft)?.allocations.length
  }

  private reviewRecipient(entity: AuthorityEntity, universe?: GoldOwnershipUniverse): RecipientProof {
    const owners = universe?.owners ?? this.ownership.owners
    if (
      !this.options.reviewAdditionalRecipient ||
      this.options.insertionProfile !== 'original-grid-v1' ||
      entity.base.type !== 'Npc' ||
      !entity.npc ||
      !entity.critter ||
      entity.sourcePath !== entity.id ||
      owners.get(entity.sourcePath)?.entity !== entity ||
      owners.get(entity.sourcePath)?.component !== entity.critter ||
      !sameAuthorityWorld(this.ownership.bindingMap, entity.map) ||
      !Object.hasOwn(entity.critter, 'goldId')
    )
      fail('unreviewed additional Gold recipient')
    const reviewed: unknown = this.options.reviewAdditionalRecipient(entity, universe)
    if (reviewed !== undefined) {
      if (
        reviewed &&
        (typeof reviewed === 'object' || typeof reviewed === 'function') &&
        typeof (reviewed as { then?: unknown }).then === 'function'
      )
        void Promise.resolve(reviewed).catch(() => {})
      fail('recipient review must finish synchronously')
    }
    let proof = this.recipientProofs.get(entity)
    if (!proof) {
      proof = {
        entity,
        id: entity.sourcePath,
        ecsId: entity.id,
        base: entity.base,
        prototype: entity.base.prototype,
        critter: entity.critter,
        npc: entity.npc,
      }
      this.recipientProofs.set(entity, proof)
    }
    this.checkRecipient(proof)
    return proof
  }

  private checkRecipient(proof: RecipientProof): void {
    const entity = proof.entity
    if (
      entity.id !== proof.ecsId ||
      entity.sourcePath !== proof.id ||
      entity.base !== proof.base ||
      entity.base.prototype !== proof.prototype ||
      entity.base.type !== 'Npc' ||
      entity.critter !== proof.critter ||
      entity.npc !== proof.npc ||
      !Object.hasOwn(entity.critter!, 'goldId')
    )
      fail('additional Gold recipient identity changed')
  }

  /** Enrollment is explicit and lazy. A source null cache never acquires funds
   * by scanning inventory, and ordinary currency reads cannot grant access. */
  stageRecipient(id: string, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      objectId(id)
      id = this.ownerId(id)
      const candidate = this.candidate(draft)
      if (candidate.recipients.has(id) && candidate.cacheOwners.has(id)) {
        if (!this.fixedCacheOwners.has(id)) this.reviewRecipient(candidate.cacheOwners.get(id)!)
        return
      }
      const entity = this.ownership.owners.get(id)?.entity
      if (!entity || entity.map.entityManager.entities.get(entity.id) !== entity)
        fail('additional Gold recipient is not a registered active owner')
      this.reviewRecipient(entity)
      if (entity.critter!.goldId !== null) fail('additional Gold recipient must start with an exact null cache')
      candidate.recipients = new Set([...candidate.recipients, id])
      candidate.cacheOwners = new Map([...candidate.cacheOwners, [id, entity]])
      candidate.caches.set(id, null)
      const map = entity.map,
        registry = map.entityManager.entities,
        location = entity.base.location,
        at = position(entity),
        offset = entity.base.offset,
        offsets = offset ? [offset.x, offset.y] : null
      candidate.recipientChecks.push(() => {
        if (
          entity.map !== map ||
          map.entityManager.entities !== registry ||
          registry.get(entity.id) !== entity ||
          entity.base.location !== location ||
          position(entity).some((value, index) => value !== at[index]) ||
          entity.base.offset !== offset ||
          (offset && (offset.x !== offsets![0] || offset.y !== offsets![1]))
        )
          fail('additional Gold recipient pose/registry changed')
      })
      this.ownership.stageOriginalGoldRecipient(id, draft)
    })
  }

  private candidate(draft: ScriptTransactionDraft): Candidate {
    let candidate = this.candidates.get(draft)
    if (candidate) {
      if (candidate.sealed) fail('currency draft sealed')
      return candidate
    }
    this.validateCurrent()
    candidate = {
      recipients: new Set(this.recipients),
      cacheOwners: new Map(this.cacheOwners),
      recipientChecks: [],
      quantities: new Map([...this.records()].map(([id, record]) => [id, record.entity.gold!.quantity])),
      caches: new Map([...this.cacheOwners].map(([id]) => [id, this.cacheValue(id)])),
      births: new Map(this.births),
      retained: new Map(this.retained),
      allocator: this.allocator,
      allocations: [],
      sealed: false,
      applied: false,
      discarded: false,
    }
    this.candidates.set(draft, candidate)
    this.pending.add(candidate)
    const pending = candidate
    this.transactions.contribute(draft, {
      allocations: () => pending.allocations,
      preflight: () => {
        for (const check of pending.recipientChecks) check()
        // Source drift must fail before registration and ownership apply.
        // Their rollback may itself need this same original source witness.
        for (const { declaration } of pending.retained.values())
          this.birthTerrain(declaration.mapId, declaration.location, declaration.terrainIdentity)
      },
      seal: registration => {
        const changed =
          [...pending.quantities].some(([id, value]) => this.records().get(id)?.entity.gold?.quantity !== value) ||
          [...pending.caches].some(([id, value]) => !this.cacheOwners.has(id) || this.cacheValue(id) !== value) ||
          pending.births.size !== this.births.size
        if (changed) this.ownership.markGoldInventoryChanged(draft)
        pending.registration = registration
        pending.currency = this.currencyTransaction(pending)
        pending.sealed = true
        return pending.currency
      },
      validateCurrent: () => {
        this.validateCurrent()
        pending.applied = true
      },
      publish: () => {
        this.pending.delete(pending)
      },
      discard: () => this.discard(pending),
    })
    return candidate
  }

  private discard(candidate: Candidate): void {
    candidate.discarded = true
    for (const allocation of candidate.allocations)
      if (this.ownership.bindingMap.entityManager.entities.get(allocation.entity.id) !== allocation.entity) {
        this.proofs.delete(allocation.entity as unknown as ItemEntity)
        allocation.dispose()
      }
    this.pending.delete(candidate)
  }

  private create(amount: number, ownerId: string, draft: ScriptTransactionDraft): string {
    quantity(amount)
    const candidate = this.candidate(draft),
      owner = this.ownership.inventoryOwnerRecord(ownerId, draft)
    if (!owner || !candidate.recipients.has(ownerId) || candidate.births.size >= MAX_BIRTHS)
      fail('Gold recipient has no declared owned insertion profile or birth limit is unavailable')
    const map = owner.entity.map,
      location = position(owner.entity),
      mapId = authorityMapId(map)
    if (!mapId || !map.getTile(...location)?.type) fail('Gold recipient geometry unavailable')
    const terrainIdentity = this.birthTerrain(mapId, location)?.identity ?? null
    // Exact replay of an older allocator reuses the retained instance only
    // when its immutable birth declaration matches. A changed branch skips
    // that identity; a different birth never steals a retained object handle.
    while (candidate.retained.has(`authority:gold:${candidate.allocator}`)) {
      const id = `authority:gold:${candidate.allocator}`,
        retained = candidate.retained.get(id)!
      if (
        !candidate.births.has(id) &&
        retained.declaration.mapId === mapId &&
        retained.declaration.terrainIdentity === terrainIdentity &&
        retained.declaration.location.every((value, index) => value === location[index])
      ) {
        candidate.allocator++
        candidate.births.set(id, retained)
        candidate.quantities.set(id, amount)
        this.ownership.stageGoldBirth(retained.record, draft, retained.sourceFlags)
        return id
      }
      candidate.allocator++
    }
    if (candidate.allocator > MAX_BIRTHS) fail('retained Gold identity limit reached')
    const sequence = candidate.allocator++,
      id = `authority:gold:${sequence}`
    const raw = structuredClone(this.options.template.raw) as Record<string, unknown>
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('invalid Gold birth template')
    raw.Base = { ...((raw.Base as object) ?? {}), prototype: 9076, location: [...location], offset: [0, 0] }
    raw.Item = { ...((raw.Item as object) ?? {}), parent: null, invLocation: 0 }
    raw.Gold = { ...((raw.Gold as object) ?? {}), quantity: amount }
    const allocation = this.options.factory.stageEntity(id, raw),
      entity = allocation.entity as unknown as ItemEntity
    Object.defineProperty(entity, 'sourcePath', { value: id, writable: true, configurable: true, enumerable: true })
    Object.defineProperty(entity, 'map', { value: map, writable: true, configurable: true, enumerable: true })
    try {
      const declaration = copyBirth({ id, sequence, prototypeId: 9076, mapId, location, terrainIdentity })
      const sourceFlags = Object.freeze([...entity.base.flags])
      this.captureBirth(entity, declaration)
      const record = this.ownership.goldRecord(entity),
        birth = {
          declaration,
          record,
          allocation,
          sourceFlags,
          creationWading: entity.base.flags.has('Wading'),
          templateIdentity: this.referenceTemplate().identity,
        }
      candidate.allocations.push(allocation)
      candidate.births.set(id, birth)
      candidate.retained.set(id, birth)
      candidate.quantities.set(id, amount)
      this.ownership.stageGoldBirth(record, draft, sourceFlags)
      return id
    } catch (error) {
      this.proofs.delete(entity)
      allocation.dispose()
      throw error
    }
  }

  private insertCreated(
    id: string,
    ownerId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): { ok: boolean } {
    const candidate = this.candidate(draft),
      record = this.records(candidate).get(id)!
    return transferOriginalWholeItem(
      {
        guard: action => draft.guard(action),
        parent: item => this.ownership.itemView(item, draft)!.parent,
        invoke: request =>
          this.options.invokeHook(
            request.attachmentPoint,
            request.attacheeId,
            request.triggererId,
            request.extraObjectId,
            draft,
            invocation,
          ),
        checkRemove: () => fail('created Gold unexpectedly became held before Get'),
        checkInsert: (_item, recipient) => {
          const owner = this.ownership.owners.get(recipient)
          if (!owner || !candidate.recipients.has(recipient)) return { code: 2 }
          if (this.options.insertionProfile === 'original-grid-v1') {
            const source = this.options.originalGrid.insertionHost(id, recipient, draft)
            if (
              !source ||
              source.itemId !== id ||
              source.itemType !== 'Gold' ||
              source.holderType !== owner.entity.base.type
            )
              fail('original Gold insertion source identity changed')
            return checkOriginalInventoryInsertion({
              itemId: source.itemId,
              itemType: source.itemType,
              holderType: source.holderType,
              keyRingPresent: () => source.keyRingPresent(),
              readCurrentWeight: () => source.readCurrentWeight(),
              readIncomingWeight: () => source.readIncomingWeight(),
              readCarryCapacity: () => source.readCarryCapacity(),
              readMagicTechComplexity: () => source.readMagicTechComplexity(),
              readBackgroundId: () => source.readBackgroundId(),
              findMatchingStack: () => {
                // A null CRITTER_GOLD cache must not hide an existing matching
                // inventory pile. Native merges and destroys the incoming object;
                // that low-level lifecycle path is outside this insertion host.
                if (source.findMatchingStack() !== null) fail('matching Gold stack requires reviewed native merge')
                return null
              },
              readEntries: () => source.readEntries(),
              readIncomingFootprint: () => source.readIncomingFootprint(),
            })
          }
          const code = this.ownership.goldInsertionCode(recipient, draft)
          if (code) return { code }
          const entries = this.ownership.ownedEntries(recipient, draft),
            used = new Set(entries.map(row => row.slot)),
            limit = owner.entity.base.type === 'Container' ? 960 : 120
          // Explicit owned list-cell policy. This is not original icon/grid
          // placement; undeclared/source recipients have no fallback.
          let slot = 0
          while (used.has(slot)) slot++
          return slot >= limit ? { code: 2 } : { code: 0, inventoryLocation: slot }
        },
        remove: () => fail('unexpected held Gold removal'),
        pickup: (item, recipient) => {
          if (this.options.insertionProfile === 'original-grid-v1')
            this.ownership.stageItemPickup(item, recipient, draft)
        },
        insert: (item, recipient, slot) => {
          if (this.selected(recipient, draft)) fail('new Gold requires reviewed normal stack merge before insertion')
          if (this.options.insertionProfile === 'original-grid-v1') {
            this.ownership.stageGoldTransfer(
              item,
              recipient,
              this.ownership.ownedEntries(recipient, draft).length,
              draft,
              slot,
            )
          } else this.ownership.stageGoldTransfer(item, recipient, slot, draft)
          if (candidate.cacheOwners.has(recipient)) candidate.caches.set(recipient, item)
          if (
            this.options.insertionProfile === 'original-grid-v1' &&
            this.ownership.owners.get(recipient)?.entity.base.type === 'Npc' &&
            this.options.originalGrid.stageNpcCheckWield(recipient, draft, invocation) !== undefined
          )
            fail('NPC insertion maintenance must finish synchronously')
          const result = this.options.invokeHook(21, item, recipient, null, draft, invocation)
          if (typeof result !== 'boolean') fail('InsertItem21 returned asynchronously')
        },
        cancelDecay() {},
        scheduleDecay() {},
      },
      record.entity.sourcePath,
      ownerId,
    )
  }

  private nativeLifecycle(): AuthorityItemLifecycle {
    const lifecycle = this.options.lifecycle()
    if (!(lifecycle instanceof AuthorityItemLifecycle) || lifecycle.ownership !== this.ownership)
      fail('native Gold requires the genuine same-world lifecycle')
    return lifecycle
  }
  private nativeMutation(value: unknown, operation: string): void {
    if (value !== undefined) {
      if (
        value &&
        (typeof value === 'object' || typeof value === 'function') &&
        typeof Reflect.get(value, 'then') === 'function'
      )
        void Promise.resolve(value).catch(() => {})
      fail(`${operation} must finish synchronously without a result`)
    }
  }
  private nativeDecision(
    point: 4 | 21 | 32,
    id: string,
    triggerer: string,
    extra: string | null,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean {
    const value = this.options.invokeHook(point, id, triggerer, extra, draft, invocation)
    if (typeof value !== 'boolean') {
      if (value && typeof value === 'object') void Promise.resolve(value).catch(() => {})
      fail(`native Gold hook${point} must finish synchronously`)
    }
    return value
  }
  private nativeGold(id: string, draft: ScriptTransactionDraft): AuthorityGoldItemFact {
    const candidate = this.candidates.get(draft),
      record = this.records(candidate).get(id),
      view = this.ownership.itemView(id, draft)
    if (
      this.options.insertionProfile !== 'original-grid-v1' ||
      !record ||
      !this.reviewGold(record.entity) ||
      !view ||
      view.entity !== record.entity ||
      this.isActive(id, draft) !== true
    )
      fail('unreviewed native Gold item')
    return Object.freeze({
      id,
      quantity: this.amount(id, draft),
      parent: view.parent,
      destroyed: view.destroyed,
      mapId: authorityMapId(view.map) ?? fail('native Gold map unavailable'),
      location: Object.freeze([...view.location]) as readonly [number, number],
    })
  }
  private nativeRecipient(id: string, draft: ScriptTransactionDraft): string {
    id = this.ownerId(id)
    const candidate = this.candidate(draft),
      owner = this.ownership.inventoryOwnerRecord(id, draft)
    if (this.options.insertionProfile !== 'original-grid-v1' || !owner) fail('native Gold recipient unavailable')
    if (!candidate.recipients.has(id)) {
      if (owner.entity.base.type !== 'Container') fail('native Gold recipient is not enrolled')
      this.ownership.stageNativeGoldContainerRecipient(id, draft)
      candidate.recipients = new Set([...candidate.recipients, id])
    }
    return id
  }
  private nativeHolderPose(
    ownerId: string,
    draft: ScriptTransactionDraft,
  ): Readonly<{ mapId: string; location: Position }> {
    const owner = this.ownership.inventoryOwnerRecord(ownerId, draft)
    if (!owner) fail('native Gold holder unavailable')
    const entity = owner.entity,
      identity = entity.base.type === 'Pc' ? entity.id : entity.sourcePath,
      pose = draft.stationaryObjectPose(identity),
      mapId = authorityMapId(entity.map) ?? fail('native Gold holder map unavailable'),
      location = position(entity)
    if (pose.mapId !== mapId || pose.location[0] !== location[0] || pose.location[1] !== location[1])
      fail('native Gold holder has unsupported pending placement')
    return Object.freeze({ mapId, location: Object.freeze([...location]) as unknown as Position })
  }
  private nativeInsertionHost(
    itemId: string,
    ownerId: string,
    draft: ScriptTransactionDraft,
  ): OriginalInventoryInsertHost {
    const source = this.nativeGold(itemId, draft),
      owner = this.ownership.inventoryOwnerRecord(ownerId, draft)
    if (this.options.insertionProfile !== 'original-grid-v1' || !owner || source.destroyed)
      fail('native Gold insertion unavailable')
    const host = this.options.originalGrid.insertionHost(itemId, ownerId, draft)
    if (!host || host.itemId !== itemId || host.itemType !== 'Gold' || host.holderType !== owner.entity.base.type)
      fail('native Gold insertion source identity changed')
    return host
  }
  private matchingNativeGold(itemId: string, ownerId: string, draft: ScriptTransactionDraft): string | null {
    const match = this.nativeInsertionHost(itemId, ownerId, draft).findMatchingStack()
    if (match !== null) {
      objectId(match)
      const target = this.nativeGold(match, draft)
      if (
        match === itemId ||
        target.destroyed ||
        target.parent !== ownerId ||
        this.ownership.ownedEntries(ownerId, draft).filter(entry => entry.id === match).length !== 1
      )
        fail('native Gold matching stack is not reciprocal')
    }
    return match
  }

  /** Complete native66640 Gold insertion. The permission/grid test precedes
   * this method; direct junk-pile callers must supply real4664C0 location. */
  insertNativeGold(
    itemId: string,
    ownerId: string,
    inventoryLocation: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
    removal?: ForcedRemovalToken,
  ): OriginalGoldInsertionResult {
    return draft.guard(() => {
      ownerId = this.nativeRecipient(ownerId, draft)
      const lifecycle = this.nativeLifecycle(),
        candidate = this.candidate(draft)
      return insertOriginalGold(
        {
          guard: action => draft.guard(action),
          findMatchingStack: (id, recipient) => this.matchingNativeGold(id, recipient, draft),
          readQuantity: id => this.nativeGold(id, draft).quantity,
          setQuantity: (id, value) => {
            quantity(value)
            candidate.quantities.set(id, value)
          },
          groundIncomingAtRecipient: (id, recipient) => {
            const view = this.ownership.itemView(id, draft),
              owner = this.ownership.inventoryOwnerRecord(recipient, draft)
            if (!view || !owner) fail('Gold merge drop target unavailable')
            const target = this.nativeHolderPose(recipient, draft)
            if (removal) this.ownership.finishDrop(id, removal, target, draft)
            else if (view.parent !== null) this.ownership.finishPickedItemDrop(id, view.parent, target, draft)
            else fail('Gold merge requires the actual pickup/removal prefix')
          },
          append: (id, recipient, location) => {
            this.ownership.stageNativeGoldInsertion(id, recipient, location, draft, removal)
            if (candidate.cacheOwners.has(recipient)) candidate.caches.set(recipient, id)
          },
          maintainRecipient: recipient => {
            const owner = this.ownership.inventoryOwnerRecord(recipient, draft)
            if (owner?.entity.base.type === 'Npc' && this.options.insertionProfile === 'original-grid-v1')
              this.nativeMutation(
                this.options.originalGrid.stageNpcCheckWield(recipient, draft, invocation),
                'NPC insertion maintenance',
              )
          },
          notifyInsert: (id, recipient) => this.nativeDecision(21, id, recipient, null, draft, invocation),
          destroy: id => lifecycle.destroy(id, draft, invocation),
        },
        itemId,
        ownerId,
        inventoryLocation,
      )
    })
  }

  /** Ordinary617F0 Gold wrapper including held transfer. A matching stack is
   * freshly resolved again inside66640, not trusted from the room check. */
  transferNativeGold(
    itemId: string,
    ownerId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
    decay: AuthorityGoldDecayHost,
  ): AuthorityGoldNativeTransferResult {
    return draft.guard(() => {
      objectId(itemId)
      ownerId = this.nativeRecipient(ownerId, draft)
      if (!decay || typeof decay.cancelDecay !== 'function' || typeof decay.scheduleDecay !== 'function')
        fail('native Gold decay capabilities required')
      this.nativeGold(itemId, draft)
      const lifecycle = this.nativeLifecycle()
      let removal: ForcedRemovalToken | undefined, inserted: OriginalGoldInsertionResult | undefined
      const result = transferOriginalWholeItem(
        {
          guard: action => draft.guard(action),
          parent: id => this.nativeGold(id, draft).parent,
          invoke: request =>
            this.nativeDecision(
              request.attachmentPoint,
              request.attacheeId,
              request.triggererId,
              request.extraObjectId,
              draft,
              invocation,
            ),
          checkRemove: id => {
            const view = this.ownership.itemView(id, draft)!
            return originalWholeItemRemoveCheck(view.entity.item.flags.has('NoDrop') ? 0x20 : 0, view.invLocation)
          },
          checkInsert: (id, recipient) =>
            checkOriginalInventoryInsertion(this.nativeInsertionHost(id, recipient, draft)),
          remove: id => {
            const parent = this.nativeGold(id, draft).parent
            if (parent !== null) removal = lifecycle.forceRemove(id, parent, draft, invocation)
          },
          pickup: (id, recipient) => this.ownership.stageItemPickup(id, recipient, draft),
          insert: (id, recipient, location) => {
            inserted = this.insertNativeGold(id, recipient, location, draft, invocation, removal)
          },
          cancelDecay: id => this.nativeMutation(decay.cancelDecay(id), 'Gold decay cancellation'),
          scheduleDecay: (id, delay) => this.nativeMutation(decay.scheduleDecay(id, delay), 'Gold decay scheduling'),
        },
        itemId,
        ownerId,
      )
      return Object.freeze({
        ...result,
        ...(inserted
          ? {
              gold: Object.freeze({
                ...inserted,
                source: this.nativeGold(itemId, draft),
                held: this.nativeGold(inserted.heldId, draft),
              }),
            }
          : {}),
      })
    })
  }
  pickupFromGround(
    itemId: string,
    ownerId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
    decay: AuthorityGoldDecayHost,
  ): AuthorityGoldNativeTransferResult {
    return draft.guard(() => {
      const incoming = this.nativeGold(itemId, draft)
      if (incoming.destroyed || incoming.parent !== null) fail('native Gold pickup requires a live ground pile')
      return this.transferNativeGold(itemId, ownerId, draft, invocation, decay)
    })
  }

  /** UI578EA0 debit-to-NULL then NEW9056, pickup and complete466E50. The
   * requested pile is bound before any Destroy2 hook; no missing-cache credit. */
  dropToGround(
    itemId: string,
    ownerId: string,
    amount: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
    host: AuthorityGoldGroundHost,
  ): AuthorityGoldGroundDropResult {
    return draft.guard(() => {
      objectId(itemId)
      ownerId = this.nativeRecipient(ownerId, draft)
      quantity(amount)
      if (amount === 0 || !host || typeof host.cancelDecay !== 'function' || typeof host.scheduleDecay !== 'function')
        fail('positive Gold and complete ground/decay host required')
      const owner = this.ownership.inventoryOwnerRecord(ownerId, draft)!,
        selected = this.selected(ownerId, draft)
      if (
        !selected ||
        selected.id !== itemId ||
        selected.quantity < amount ||
        host.mapId !== authorityMapId(owner.entity.map)
      )
        fail('requested UI Gold pile/amount/map changed')
      const flags = host.executionFlags()
      if (
        !Number.isInteger(flags) ||
        flags < -0x80000000 ||
        flags > 0xffffffff ||
        ((flags & 1) !== 0 && (flags & 2) === 0)
      )
        fail('UI Gold debit execution branch unavailable')
      const candidate = this.candidate(draft),
        lifecycle = this.nativeLifecycle()
      const result = dropOriginalGoldToGround(
        {
          guard: action => draft.guard(action),
          readPile: id => this.selected(id, draft),
          setQuantity: (id, value) => {
            quantity(value)
            candidate.quantities.set(id, value)
          },
          destroy: id => lifecycle.destroy(id, draft, invocation),
          createAtHolder: (id, value) => {
            const holder = this.ownership.inventoryOwnerRecord(id, draft)
            if (!holder || authorityMapId(holder.entity.map) !== host.mapId)
              fail('Gold holder left the admitted ground world')
            const pose = this.nativeHolderPose(id, draft)
            const created = this.create(value, id, draft),
              birth = candidate.births.get(created)!
            if (
              birth.declaration.mapId !== pose.mapId ||
              birth.declaration.location.some((coordinate, index) => coordinate !== pose.location[index])
            )
              fail('native Gold birth left its stationary holder pose')
            return { id: created, location: birth.declaration.location }
          },
          pickup: (id, holder) => this.ownership.stageItemPickup(id, holder, draft),
          drop: (id, target) =>
            dropOriginalDialogueItem(
              {
                guard: action => draft.guard(action),
                executionFlags: () => host.executionFlags(),
                defer: request => host.defer(request),
                queryContainers: (point, mask) => host.queryContainers(point, mask),
                basicPrototype: container => host.basicPrototype(container),
                freeSlot: (item, container) => host.freeSlot(item, container),
                directInsert: (item, container, location) => host.directInsert(item, container, location),
                groundItems: (point, mask) => host.groundItems(point, mask),
                create: (basic, point) => host.create(basic, point),
                transfer: (item, recipient) => host.transfer(item, recipient),
                ground: (item, point) =>
                  this.ownership.finishPickedItemDrop(
                    item,
                    ownerId,
                    { mapId: host.mapId, location: [...point] },
                    draft,
                  ),
                scheduleDecay: (item, delay) => host.scheduleDecay(item, delay),
              },
              id,
              target,
            ),
        },
        ownerId,
        amount,
      )
      if (result.kind !== 'staged' || result.sourceId !== itemId) fail('UI Gold lost its bound native debit')
      const held = this.selected(ownerId, draft)
      return Object.freeze({
        sourceId: itemId,
        quantity: amount,
        droppedId: result.droppedId,
        ...(held ? { heldId: held.id } : {}),
        source: this.nativeGold(itemId, draft),
        dropped: this.nativeGold(result.droppedId, draft),
      })
    })
  }

  transfer(
    fromId: string,
    toId: string,
    amount: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    draft.guard(() => {
      quantity(amount)
      if (amount === 0) return
      fromId = this.ownerId(fromId)
      toId = this.ownerId(toId)
      const candidate = this.candidate(draft)
      const result = stageOriginalGoldTransfer(
        {
          guard: action => draft.guard(action),
          readPile: id => this.selected(id, draft),
          invoke: request =>
            this.options.invokeHook(21, request.attacheeId, request.triggererId, null, draft, invocation),
          setQuantity: (id, value) => {
            quantity(value)
            candidate.quantities.set(id, value)
          },
          destroy: id => this.options.lifecycle().destroy(id, draft, invocation),
          recipientPose: id => {
            const owner = this.ownership.owners.get(id)
            if (!owner) fail('unknown Gold recipient')
            return { mapId: authorityMapId(owner.entity.map)!, location: position(owner.entity) }
          },
          create: request => {
            const id = this.create(request.quantity, toId, draft)
            return { id, quantity: request.quantity }
          },
          transferCreatedGold: id => this.insertCreated(id, toId, draft, invocation),
        },
        { fromId, toId, amount },
      )
      if (result.kind === 'insufficient-funds') fail('insufficient real Gold')
      // Native Destroy2 veto can continue credit. A purchase transfer is a
      // supported conserving operation, so reject that candidate atomically.
      if (
        result.kind === 'staged' &&
        result.debit.sourcePile.quantity === amount &&
        !this.ownership.isDestroyed(result.debit.sourcePile.id, draft)
      )
        fail('Gold debit was vetoed')
    })
  }

  /** Native464830 local script semantics. DLG credits can have a null payer;
   * ordinary insertion/destruction vetoes do not become purchase-conservation
   * faults. Exceptional/unreviewed host operations still poison the one draft. */
  scriptTransfer(
    fromId: string | null,
    toId: string | null,
    amount: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean {
    return draft.guard(() => {
      const from = fromId === null ? null : this.ownerId(fromId),
        to = toId === null ? null : this.ownerId(toId)
      const candidate = this.candidate(draft)
      return transferOriginalScriptGold(
        {
          guard: action => draft.guard(action),
          readPile: id => this.selected(id, draft),
          notifyInsertItem: (id, recipient) => this.options.invokeHook(21, id, recipient, null, draft, invocation),
          setQuantity: (id, value) => {
            quantity(value)
            candidate.quantities.set(id, value)
          },
          destroy: id => this.options.lifecycle().destroy(id, draft, invocation),
          createAtRecipient: (recipient, value) => {
            const pose = this.nativeHolderPose(recipient, draft),
              created = this.create(value, recipient, draft),
              birth = candidate.births.get(created)!
            if (
              birth.declaration.mapId !== pose.mapId ||
              birth.declaration.location.some((coordinate, index) => coordinate !== pose.location[index])
            )
              fail('script Gold birth left its stationary recipient pose')
            return created
          },
          transferCreated: (id, recipient) => this.insertCreated(id, recipient, draft, invocation).ok,
        },
        from,
        to,
        amount,
      )
    })
  }

  adjust(id: string, delta: number, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void {
    draft.guard(() => {
      if (!integer(delta) || delta < -MAX || delta > MAX) fail('unsupported signed Gold adjustment')
      if (delta === 0) return
      id = this.ownerId(id)
      const candidate = this.candidate(draft),
        selected = this.selected(id, draft)
      if (delta > 0) {
        if (selected) {
          quantity(selected.quantity + delta)
          candidate.quantities.set(selected.id, selected.quantity + delta)
        } else {
          const created = this.create(delta, id, draft)
          if (!this.insertCreated(created, id, draft, invocation).ok) fail('created Gold insertion was vetoed')
        }
      } else {
        const amount = -delta
        if (!selected || selected.quantity < amount) return // native failed debit result is ignored by opcode35
        if (selected.quantity === amount) this.options.lifecycle().destroy(selected.id, draft, invocation)
        else candidate.quantities.set(selected.id, selected.quantity - amount)
      }
    })
  }

  finalizeDraft(draft: ScriptTransactionDraft): void {
    this.transactions.finalizeDraft(draft)
  }

  private currencyTransaction(
    candidate: Pick<
      Candidate,
      'quantities' | 'caches' | 'births' | 'retained' | 'allocator' | 'recipients' | 'cacheOwners' | 'recipientUniverse'
    >,
  ): OwnershipTransaction {
    const writes: OwnWrite[] = [],
      records = this.records(candidate as Candidate)
    const identities = [...records].map(([id, record]) => ({ id, record, ecsId: record.entity.id }))
    const allOwners = new Map([...this.cacheOwners, ...candidate.cacheOwners])
    const owners = [...allOwners].map(([id, entity]) => ({
      id,
      entity,
      base: entity.base,
      prototype: entity.base.prototype,
      ecsId: entity.id,
      component: entity.critter,
      npc: entity.npc,
    }))
    for (const [id, value] of candidate.quantities) {
      const record = records.get(id)
      if (!record || !this.reviewGold(record.entity)) fail('unknown Gold quantity')
      quantity(value)
      writes.push([record.entity.gold!, 'quantity', value])
    }
    for (const [id, owner] of allOwners) {
      if (!owner.critter) fail('unknown Gold cache owner')
      writes.push([owner.critter, 'goldId', candidate.caches.get(id) ?? null])
    }
    writes.push(
      [this, 'births', candidate.births],
      [this, 'retained', candidate.retained],
      [this, 'allocator', candidate.allocator],
      [this, 'recipients', candidate.recipients],
      [this, 'cacheOwners', candidate.cacheOwners],
    )
    const checkOwners = () => {
      for (const { id, entity, base, prototype, ecsId, component, npc } of owners) {
        if (
          entity.id !== ecsId ||
          entity.sourcePath !== id ||
          entity.base !== base ||
          entity.base.prototype !== prototype ||
          entity.critter !== component ||
          entity.npc !== npc ||
          !sameAuthorityWorld(this.ownership.bindingMap, entity.map) ||
          entity.map.entityManager.entities.get(ecsId) !== entity
        )
          fail('Gold cache owner identity changed')
        if (candidate.cacheOwners.has(id) && this.ownership.owners.get(id)?.component !== component)
          fail('Gold cache owner is not in the active ownership partition')
        if (!this.fixedCacheOwners.has(id)) {
          this.checkRecipient(this.recipientProofs.get(entity) ?? fail('missing additional recipient proof'))
          if (candidate.cacheOwners.has(id)) this.reviewRecipient(entity, candidate.recipientUniverse)
        }
      }
    }
    const transition: GoldReferenceTransition = {
        beforeBirths: this.births,
        beforeRetained: this.retained,
        births: candidate.births,
        retained: candidate.retained,
        beforeTransition: this.#referenceTransition,
        beforeEpoch: this.referenceEpoch,
        phase: 'prepared',
      },
      installedTransition = new GoldTransitionWeakRef(transition)
    // A rollback can restore an earlier reversible draft's exact partition.
    // Weak links keep this attestation from retaining a transaction history.
    const predecessor = (): GoldReferenceTransition | undefined => {
      const previous = transition.beforeTransition
        ? (goldTransitionApply(goldTransitionDeref, transition.beforeTransition, []) as
            | GoldReferenceTransition
            | undefined)
        : undefined
      if (
        previous &&
        (previous.phase !== 'applied' ||
          previous.afterEpoch !== transition.beforeEpoch ||
          previous.births !== transition.beforeBirths ||
          previous.retained !== transition.beforeRetained)
      )
        fail('currency reference predecessor was superseded')
      return previous
    }
    this.referenceTransitions.set(candidate, transition)
    const transaction = prepareExactWrites(
      writes,
      () => {
        for (const { declaration } of candidate.retained.values())
          this.birthTerrain(declaration.mapId, declaration.location, declaration.terrainIdentity)
        for (const { id, record, ecsId } of identities)
          if (
            !this.reviewGold(record.entity) ||
            record.entity.id !== ecsId ||
            record.entity.sourcePath !== id ||
            !sameAuthorityWorld(this.ownership.bindingMap, record.entity.map) ||
            record.entity.map.entityManager.entities.get(ecsId) !== record.entity
          )
            fail('Gold component identity changed')
        checkOwners()
      },
      () => {
        checkOwners()
        this.validateCurrent()
      },
    )
    return {
      preflight: after => transaction.preflight(after),
      apply: () => {
        if (
          transition.phase !== 'prepared' ||
          this.referenceEpoch !== transition.beforeEpoch ||
          this.#referenceTransition !== transition.beforeTransition ||
          this.births !== transition.beforeBirths ||
          this.retained !== transition.beforeRetained
        )
          fail('currency reference transition was superseded')
        predecessor()
        const manager = this.ownership.bindingMap.entityManager
        if (!(manager instanceof Manager)) fail('born Gold registration requires the real Manager')
        for (const birth of candidate.retained.values()) {
          const lease = this.birthLeases.get(birth)
          if (lease && !lease.isCurrent()) fail('born Gold allocation lease expired')
          if (!lease)
            this.birthLeases.set(birth, manager.captureEntityAllocation(birth.record.entity as unknown as Entity))
        }
        transaction.apply()
        transition.afterEpoch = ++this.referenceEpoch
        transition.phase = 'applied'
        this.#referenceTransition = installedTransition
      },
      rollback: () => {
        const applied = transition.phase === 'applied'
        if (
          applied &&
          (this.referenceEpoch !== transition.afterEpoch ||
            this.#referenceTransition !== installedTransition ||
            this.births !== transition.births ||
            this.retained !== transition.retained)
        )
          fail('currency reference rollback was superseded')
        const previous = applied ? predecessor() : undefined
        transaction.rollback()
        if (applied) {
          if (
            this.referenceEpoch !== transition.afterEpoch ||
            this.#referenceTransition !== installedTransition ||
            this.births !== transition.beforeBirths ||
            this.retained !== transition.beforeRetained ||
            predecessor() !== previous
          )
            fail('currency reference rollback did not restore its exact predecessor')
          this.referenceEpoch++
          transition.phase = 'rolled-back'
          this.#referenceTransition = transition.beforeTransition
          // Renew only the predecessor attested by THIS actual applied rollback.
          // The child stays revoked and unrelated prepared epochs stay stale.
          if (previous) previous.afterEpoch = this.referenceEpoch
        }
      },
    }
  }

  validateCurrent(): void {
    this.ownership.validateCurrent()
    for (const { declaration } of this.retained.values())
      this.birthTerrain(declaration.mapId, declaration.location, declaration.terrainIdentity)
    for (const [id, record] of this.records()) {
      if (
        !this.reviewGold(record.entity) ||
        this.ownership.items.get(id) !== record ||
        record.entity.map.entityManager.entities.get(record.entity.id) !== record.entity
      )
        fail('Gold instance identity changed')
      quantity(record.entity.gold!.quantity)
    }
    for (const [id, entity] of this.cacheOwners) {
      if (!this.fixedCacheOwners.has(id)) {
        this.checkRecipient(this.recipientProofs.get(entity) ?? fail('missing additional recipient proof'))
        this.reviewRecipient(entity)
      }
      this.selected(id)
    }
    for (const [id, birth] of this.retained)
      if (!this.births.has(id)) {
        const entity = birth.record.entity as ItemEntity & { authorityGoldActive?: boolean }
        if (
          !this.reviewGold(entity) ||
          entity.sourcePath !== id ||
          entity.map.entityManager.entities.get(entity.id) !== entity ||
          entity.authorityGoldActive !== false ||
          entity.item.parent !== null ||
          this.ownership.items.has(id) ||
          (entity.map.getTile(...position(entity))?.Gold as Record<string, AuthorityEntity> | undefined)?.[
            entity.id
          ] !== undefined
        )
          fail('inactive retained Gold reentered the world')
      }
  }

  checkpoint(): GoldSnapshot {
    this.validateCurrent()
    return {
      version: 2,
      allocator: this.allocator,
      births: [...this.births.values()]
        .map(value => copyBirth(value.declaration))
        .sort((a, b) => a.sequence - b.sequence),
      quantities: [...this.records()]
        .map(([id, record]) => ({ id, quantity: record.entity.gold!.quantity }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      caches: [...this.cacheOwners]
        .map(([id]) => ({ id, goldId: this.cacheValue(id) }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    }
  }

  prepareRestore(value: unknown, ownershipValue: unknown, sectors: AuthoritySectorPlacement): PreparedGoldRestore {
    const resources = this.stageRestore(value, ownershipValue)
    try {
      return resources.prepare(sectors)
    } catch (error) {
      resources.discard()
      throw error
    }
  }

  /** Prepare allocations first; a world restore can include NPC owners/items
   * and Gold in the same Manager batch before validating any ownership. */
  stageRestore(value: unknown, ownershipValue: unknown): PreparedGoldRestoreResources {
    this.validateCurrent()
    if (
      !exactKeys(ownershipValue, [
        'owners',
        'items',
        'destroyed',
        ...(this.ownership.nativeContainerProfileBound() ? (['nativeOwners'] as const) : []),
      ]) ||
      !Array.isArray(ownershipValue.owners) ||
      !Array.isArray(ownershipValue.items) ||
      !Array.isArray(ownershipValue.destroyed)
    )
      fail('invalid ownership checkpoint')
    const ownership = ownershipValue as unknown as OwnershipSnapshot
    if (
      !exactKeys(value, ['version', 'allocator', 'births', 'quantities', 'caches']) ||
      value.version !== 2 ||
      !integer(value.allocator) ||
      value.allocator < 1 ||
      value.allocator > MAX_BIRTHS + 1 ||
      !Array.isArray(value.births) ||
      value.births.length > MAX_BIRTHS ||
      !Array.isArray(value.quantities) ||
      !Array.isArray(value.caches)
    )
      fail('invalid Gold checkpoint')
    const births = new Map<string, BirthRecord>(),
      retained = new Map(this.retained),
      allocations: StagedEntityAllocation[] = []
    let futureTerrain: OmittedFutureGoldTerrain | null = null,
      referenceUniverse: GoldOwnershipUniverse | null = null
    const discard = () => {
      if (referenceUniverse) {
        const scope = this.restoreReferenceScopes.get(referenceUniverse)
        if (scope) scope.revoked = true
        this.restoreReferenceScopes.delete(referenceUniverse)
        referenceUniverse = null
      }
      if (futureTerrain) {
        this.revokeTerrainProof(futureTerrain)
        futureTerrain = null
      }
      for (const allocation of allocations)
        if (this.ownership.bindingMap.entityManager.entities.get(allocation.entity.id) !== allocation.entity) {
          this.proofs.delete(allocation.entity as unknown as ItemEntity)
          allocation.dispose()
        }
      this.restoreDiscards.delete(discard)
    }
    this.restoreDiscards.add(discard)
    try {
      for (const row of value.births) {
        if (
          !exactKeys(row, ['id', 'sequence', 'prototypeId', 'mapId', 'location', 'terrainIdentity']) ||
          !integer(row.sequence) ||
          row.sequence < 1 ||
          row.sequence >= value.allocator ||
          row.id !== `authority:gold:${row.sequence}` ||
          row.prototypeId !== 9076 ||
          typeof row.mapId !== 'string' ||
          !validPosition(row.location) ||
          births.has(row.id) ||
          (this.options.insertionProfile === 'original-grid-v1'
            ? typeof row.terrainIdentity !== 'string' || !/^[a-f0-9]{64}$/.test(row.terrainIdentity)
            : row.terrainIdentity !== null)
        )
          fail('invalid Gold birth declaration')
        const map = authorityMaps(this.ownership.bindingMap).find(map => authorityMapId(map) === row.mapId)
        if (
          !map ||
          !map.getTile(...row.location)?.type ||
          row.location[0] < 0 ||
          row.location[1] < 0 ||
          row.location[0] >= map.width * 64 ||
          row.location[1] >= map.height * 64
        )
          fail('Gold birth map/geometry unavailable')
        this.birthTerrain(row.mapId, row.location, row.terrainIdentity as string | null)
        const declaration = copyBirth(row as unknown as GoldBirth),
          existing = retained.get(row.id)
        if (existing) {
          if (JSON.stringify(existing.declaration) !== JSON.stringify(declaration))
            fail('retained Gold birth identity changed')
          births.set(row.id, existing)
        } else {
          const raw = structuredClone(this.options.template.raw) as Record<string, unknown>
          raw.Base = { ...((raw.Base as object) ?? {}), prototype: 9076, location: [...row.location], offset: [0, 0] }
          raw.Item = { ...((raw.Item as object) ?? {}), parent: null, invLocation: 0 }
          raw.Gold = { ...((raw.Gold as object) ?? {}), quantity: 1 }
          const allocation = this.options.factory.stageEntity(row.id, raw),
            entity = allocation.entity as unknown as ItemEntity
          Object.defineProperty(entity, 'sourcePath', {
            value: row.id,
            writable: true,
            configurable: true,
            enumerable: true,
          })
          Object.defineProperty(entity, 'map', { value: map, writable: true, configurable: true, enumerable: true })
          const sourceFlags = Object.freeze([...entity.base.flags])
          allocations.push(allocation)
          this.captureBirth(entity, declaration)
          const birth = {
            declaration,
            record: this.ownership.goldRecord(entity),
            allocation,
            sourceFlags,
            creationWading: entity.base.flags.has('Wading'),
            templateIdentity: this.referenceTemplate().identity,
          }
          births.set(row.id, birth)
          retained.set(row.id, birth)
        }
      }
      const records = new Map([...this.fixed, ...[...births].map(([id, birth]) => [id, birth.record] as const)]),
        quantities = new Map<string, number>(),
        caches = new Map<string, string | null>()
      for (const row of value.quantities) {
        if (
          !exactKeys(row, ['id', 'quantity']) ||
          typeof row.id !== 'string' ||
          !records.has(row.id) ||
          quantities.has(row.id)
        )
          fail('invalid Gold quantity set')
        quantity(row.quantity)
        if (row.quantity === 0 && ownership.items.find(item => item?.id === row.id)?.parent !== null)
          fail('held Gold cannot have zero quantity')
        quantities.set(row.id, row.quantity)
      }
      if (quantities.size !== records.size) fail('omitted Gold quantity')
      for (const row of value.caches) {
        if (!exactKeys(row, ['id', 'goldId']) || typeof row.id !== 'string' || caches.has(row.id))
          fail('invalid Gold cache set')
        objectId(row.id)
        if (row.goldId !== null) {
          if (
            typeof row.goldId !== 'string' ||
            !records.has(row.goldId) ||
            ownership.destroyed.some(item => item.id === row.goldId) ||
            ownership.items.find(item => item.id === row.goldId)?.parent !== row.id ||
            ownership.owners.find(owner => owner.id === row.id)?.items.filter(item => item.id === row.goldId).length !==
              1
          )
            fail('saved cached Gold is not reciprocally owned')
        }
        caches.set(row.id, row.goldId as string | null)
      }
      if ([...this.fixedCacheOwners.keys()].some(id => !caches.has(id))) fail('omitted Gold cache owner')
      const changed =
        JSON.stringify({ quantities: [...quantities], caches: [...caches], births: [...births.keys()] }) !==
        JSON.stringify({
          quantities: [...this.records()].map(([id, record]) => [id, record.entity.gold!.quantity]),
          caches: [...this.cacheOwners].map(([id]) => [id, this.cacheValue(id)]),
          births: [...this.births.keys()],
        })
      let consumed = false
      const getObject: PreparedGoldRestore['getObject'] = id => {
        const record = records.get(id)
        if (!record) return retained.has(id) ? null : undefined
        const destroyed = ownership.destroyed.find(row => row.id === id)
        return Object.freeze({
          id,
          type: 'Gold',
          prototype: 9076,
          location: [...(destroyed?.location ?? record.initialLocation!)] as Position,
          mapId: destroyed?.mapId ?? authorityMapId(record.initialMap)!,
        })
      }
      return {
        allocations: Object.freeze([...allocations]),
        discard: () => {
          consumed = true
          discard()
        },
        prepare: (
          sectors,
          baseUniverse,
          registration,
          equipment,
          npcRecipientUniverse,
          inventoryChangedHint = false,
        ) => {
          if (consumed) fail('restore resources were already consumed')
          consumed = true
          try {
            if (typeof inventoryChangedHint !== 'boolean') fail('restore inventory change hint must be boolean')
            this.validateCurrent()
            const cacheOwners = new Map(this.fixedCacheOwners),
              recipients = new Set(this.fixedRecipients),
              recipientUniverse = npcRecipientUniverse === undefined ? baseUniverse : npcRecipientUniverse
            for (const id of caches.keys())
              if (!this.fixedCacheOwners.has(id)) {
                const owner = (baseUniverse?.owners ?? this.ownership.owners).get(id),
                  entity = owner?.entity
                if (!entity) fail('saved additional Gold recipient is not an active owner')
                // Container/item composition preserves the copied records, but
                // only the original NPC universe owns their Source lineage mint.
                if (
                  npcRecipientUniverse !== undefined &&
                  (!npcRecipientUniverse.generated ||
                    npcRecipientUniverse.generated !== baseUniverse?.generated ||
                    npcRecipientUniverse.owners?.get(id) !== owner)
                )
                  fail('saved additional Gold recipient Source universe differs from its composed owner')
                this.reviewRecipient(entity, recipientUniverse)
                // A fresh/pending source copy must still expose its initial null
                // cache. Existing enrolled copies may currently own another pile.
                if (!this.cacheOwners.has(id) && entity.critter!.goldId !== null)
                  fail('saved additional recipient has an unreviewed existing cache')
                cacheOwners.set(id, entity)
                recipients.add(id)
              }
            // Native Container births have their own private source universe,
            // never a critter Gold cache. Re-admit exact active saved owners.
            if (this.options.insertionProfile === 'original-grid-v1')
              for (const [id] of baseUniverse?.owners ?? this.ownership.owners) {
                if (
                  this.ownership.isNativeContainerOwner(id, baseUniverse) &&
                  ownership.nativeOwners?.some(row => row.id === id && !row.destroyed)
                )
                  recipients.add(id)
              }
            const state = {
              quantities,
              caches,
              births,
              retained,
              allocator: value.allocator as number,
              cacheOwners,
              recipients,
              recipientUniverse,
            }
            for (const [id] of births) {
              const item = ownership.items.find(row => row?.id === id)
              if (!item) fail('born Gold is omitted from ownership')
              if (item.parent !== null) {
                const owner = (baseUniverse?.owners ?? this.ownership.owners).get(item.parent),
                  type = owner?.entity.base.type
                const entries = ownership.owners.find(row => row?.id === item.parent)?.items
                const entry = Array.isArray(entries) ? entries.find(row => row?.id === id) : undefined
                if (
                  !recipients.has(item.parent) ||
                  !(
                    this.options.insertionProfile === 'original-grid-v1'
                      ? ['Pc', 'Npc', 'Container']
                      : ['Pc', 'Container']
                  ).includes(type ?? '') ||
                  !entry ||
                  !integer(entry.slot) ||
                  entry.slot < 0 ||
                  entry.slot >=
                    (this.options.insertionProfile === 'original-grid-v1' ? 1024 : type === 'Container' ? 960 : 120)
                )
                  fail('born Gold ownership has no reachable declared insertion slot')
              }
            }
            const baseRecords = baseUniverse?.records ?? this.ownership.items
            const universe: GoldOwnershipUniverse = {
              ...(this.options.insertionProfile === 'original-grid-v1' ? { originalGoldRecipients: recipients } : {}),
              ...(baseUniverse?.owners ? { owners: baseUniverse.owners } : {}),
              ...(baseUniverse?.generated ? { generated: baseUniverse.generated } : {}),
              ...(baseUniverse?.nativeItems ? { nativeItems: baseUniverse.nativeItems } : {}),
              ...(baseUniverse?.nativeOwners ? { nativeOwners: baseUniverse.nativeOwners } : {}),
              records: new Map(
                [...baseRecords]
                  .filter(([, record]) => !record.dynamicGold)
                  .concat([...births].map(([id, birth]) => [id, birth.record] as [string, ItemRecord])),
              ),
              retained: new Map([
                ...[...(baseUniverse?.retained ?? new Map())].filter(([, record]) => !record.dynamicGold),
                ...[...retained].map(([id, birth]) => [id, birth.record] as [string, ItemRecord]),
              ]),
            }
            const candidateRegistration =
              registration ??
              (allocations.length ? this.options.factory.prepareStagedEntities(allocations) : noRegistration())
            const previousBirths = this.births,
              previousRetained = this.retained,
              previousRegistry = this.ownership.bindingMap.entityManager.entities,
              epoch = ++this.terrainRestoreEpoch
            const registry =
              candidateRegistration.entityRegistry ??
              (this.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>)
            futureTerrain = this.captureOmittedTerrain(registry, births, retained, () => {
              if (
                this.terrainRestoreEpoch !== epoch ||
                (this.ownership.bindingMap.entityManager.entities !== previousRegistry &&
                  (this.ownership.bindingMap.entityManager.entities as unknown) !== registry) ||
                !(
                  (this.births === previousBirths && this.retained === previousRetained) ||
                  (this.births === births && this.retained === retained)
                )
              )
                fail('stale omitted future Gold restore partition')
            })
            const currency = this.currencyTransaction(state)
            referenceUniverse = universe
            this.restoreReferenceScopes.set(universe, {
              state,
              registration: candidateRegistration,
              registry,
              epoch,
              revoked: false,
            })
            return {
              universe,
              registration: candidateRegistration,
              ownership: equipment
                ? prepareInventoryOriginalNpcEquipmentRestore(
                    this.ownership,
                    equipment.owner,
                    equipment.token,
                    ownership,
                    sectors,
                    universe,
                    changed || inventoryChangedHint,
                  )
                : this.ownership.validateCheckpoint(ownership, sectors, universe, changed || inventoryChangedHint),
              currency,
              discard,
              omittedFutureTerrain: futureTerrain,
              getObject,
            }
          } catch (error) {
            discard()
            throw error
          }
        },
      }
    } catch (error) {
      discard()
      throw error
    }
  }

  clear(): void {
    this.#lightTemplateScope = null
    this.#lightTemplateOptions = null
    this.referencesClosed = true
    this.referenceEpoch++
    this.#referenceTransition = null
    for (const proof of this.terrainProofs) omittedFutureGoldTerrainProofs.delete(proof)
    this.terrainProofs.clear()
    this.liveTerrainProof = null
    this.terrainRestoreEpoch++
    for (const candidate of this.pending) this.discard(candidate)
    for (const discard of this.restoreDiscards) discard()
    this.proofs.clear()
    this.fixed.clear()
    this.cacheOwners = new Map()
    this.recipients = new Set()
    this.births.clear()
    this.retained.clear()
  }
}
