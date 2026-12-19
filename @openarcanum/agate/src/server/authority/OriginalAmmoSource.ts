// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentItem,
} from './OriginalNpcEquipmentContent'
import {
  readAuthorityAmmoOwnerIdentity,
  readAuthorityAmmoItemProjection,
  assertAuthorityAmmoRestoreWeight,
  readAuthorityAmmoRestoreWeightQuantity,
} from './AuthorityAmmo'
import { originalInventoryItemWeight } from '../trade/OriginalInventoryGrid'
import Manager, {
  readManagerNativeRegistration,
  assertManagerNativeRegistrationEntity,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../shared/entity/Manager'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type Entity from '../../shared/entity/Entity'
import type InventoryOwnership from './InventoryOwnership'
import type { GoldOwnershipUniverse } from './InventoryOwnership'
import type AuthorityAmmo from './AuthorityAmmo'
import type { AuthorityAmmoRestoreWeightContext } from './AuthorityAmmo'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import OriginalMerchantInventoryHost from './OriginalMerchantInventoryHost'
import {
  assertOriginalMerchantInventoryContent,
  assertOriginalMerchantInventoryGenerator,
  type OriginalMerchantInventoryContent,
  type OriginalMerchantInventoryItem,
} from './OriginalMerchantInventoryContent'
import type { OriginalGeneratorsContent } from './OriginalGenerators'
import type { CapturedOriginalNpcCopySource } from './OriginalNpcCopyEcs'
import AuthorityNpcBirths, { readAuthorityNpcCopyConstruction } from './AuthorityNpcBirths'
import type { AuthorityEntity, AuthorityMap, ItemEntity } from './AuthorityTypes'
import type AuthorityItemBirths from './AuthorityItemBirths'
import type {
  OriginalAmmoItemBirthMember,
  OriginalAmmoItemBirthMemberReading,
  OriginalItemBirthHistory,
  OriginalItemBirthHistoryReading,
} from './AuthorityItemBirths'

export interface OriginalAmmoSourceMember {
  readonly profile: 'original-ammo-source-member-v1'
  readonly version: 1
}
export interface OriginalAmmoSourceReading {
  readonly sourceId: string
  readonly contentIdentity: string
  readonly prototypeId: number
  readonly type: 0 | 1 | 2 | 3
  readonly initialQuantity: number
  readonly raw: OriginalMerchantInventoryItem['raw']
}
export interface OriginalAmmoPhysicalConstruction {
  readonly map: AuthorityMap
  readonly raw: RawEntityDocument
}
interface Member {
  readonly entity: WeakRef<ItemEntity>
  readonly contentIdentity: string
  readonly construction: OriginalMerchantInventoryItem['raw']
  readonly initialQuantity: number
  readonly physical: OriginalAmmoPhysicalConstruction
  sourceInventory?: Readonly<{ content: OriginalNpcEquipmentContent; source: OriginalNpcEquipmentItem }>
  copy?: { readonly registration: WeakRef<StagedEntityRegistration>; readonly universe: WeakRef<GoldOwnershipUniverse> }
  readonly base: WeakRef<ItemEntity['base']>
  readonly item: WeakRef<ItemEntity['item']>
  readonly ammo: WeakRef<NonNullable<ItemEntity['ammo']>>
  lease?: EntityAllocationLease
  readonly sourceId: string
  readonly prototypeId: number
  readonly type: 0 | 1 | 2 | 3
  birth?: {
    readonly owner: WeakRef<AuthorityItemBirths>
    readonly prepared?: OriginalAmmoItemBirthMember
    readonly registration?: WeakRef<StagedEntityRegistration>
    readonly published?: true
    readonly declaration: OriginalAmmoItemBirthMemberReading['declaration']
    readonly template: OriginalAmmoItemBirthMemberReading['template']
  }
}
const members = new WeakMap<
  OriginalAmmoSourceMember,
  { readonly owner: WeakRef<OriginalAmmoSource>; readonly member: Member }
>()
const sourceOwnDescriptor = Object.getOwnPropertyDescriptor,
  sourceHasOwn = Object.hasOwn,
  sourceDefine = Object.defineProperty,
  sourceFreeze = Object.freeze
const hostWorld = OriginalMerchantInventoryHost.prototype.assertSourceWorld,
  hostSource = OriginalMerchantInventoryHost.prototype.nativeInventorySource,
  hostIdentity = OriginalMerchantInventoryHost.prototype.sourceContentIdentity,
  hostWeight = OriginalMerchantInventoryHost.prototype.weight,
  npcSource = AuthorityNpcBirths.prototype.sourceMember,
  captureAllocation = Manager.prototype.captureEntityAllocation,
  apply = Reflect.apply
function sourceItem(
  rows: readonly OriginalMerchantInventoryItem[],
  id: string,
): OriginalMerchantInventoryItem | undefined {
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]!
    if (row.sourceId === id) return row
  }
  return undefined
}
function generatorChild(
  source: CapturedOriginalNpcCopySource,
  id: string,
): CapturedOriginalNpcCopySource['children'][number] | undefined {
  for (let index = 0; index < source.children.length; index++) {
    const row = source.children[index]!
    if (row.sourceId === id) return row
  }
  return undefined
}
function unavailable(message: string): never {
  throw Object.assign(new Error(`Original Ammo Source: ${message}`), { code: 'UNSUPPORTED_OPERATION' })
}
interface BirthMethods {
  read(
    value: OriginalAmmoItemBirthMember,
    births: AuthorityItemBirths,
    ownership: InventoryOwnership,
    entity: ItemEntity,
    registration: StagedEntityRegistration,
  ): OriginalAmmoItemBirthMemberReading
  history(value: OriginalItemBirthHistory, ownership: InventoryOwnership): OriginalItemBirthHistoryReading
  captureHistory: AuthorityItemBirths['sourceHistory']
}
let birthMethods: BirthMethods | undefined
function actualBirthMethods(): BirthMethods {
  if (!birthMethods) {
    const module = require('./AuthorityItemBirths') as {
      default: { prototype: { sourceHistory: BirthMethods['captureHistory'] } }
      readOriginalAmmoItemBirthMember: BirthMethods['read']
      readOriginalItemBirthHistory: BirthMethods['history']
    }
    birthMethods = Object.freeze({
      read: module.readOriginalAmmoItemBirthMember,
      history: module.readOriginalItemBirthHistory,
      captureHistory: module.default.prototype.sourceHistory,
    })
  }
  return birthMethods
}

/** Immutable ancestry only. Mutable quantity/cache approval belongs to the
 * separate Ammo owner; this supplier never blesses an arbitrary current value. */
type SourceOptions = Readonly<{
  ownership: InventoryOwnership
  manager: Manager
  host: OriginalMerchantInventoryHost
  content: OriginalMerchantInventoryContent
  sourceInventories?: readonly OriginalNpcEquipmentContent[]
  ammoOwner?: () => AuthorityAmmo | null
  npcBirths?: AuthorityNpcBirths
  generator?: OriginalGeneratorsContent
}>
export default class OriginalAmmoSource {
  #closed = false
  readonly #boundOptions: SourceOptions
  readonly #known = new WeakMap<ItemEntity, OriginalAmmoSourceMember>()
  constructor(options: SourceOptions) {
    const bound = sourceFreeze({
      ...options,
      ...(options.sourceInventories ? { sourceInventories: sourceFreeze([...options.sourceInventories]) } : {}),
      ...(options.ammoOwner ? { ammoOwner: options.ammoOwner.bind(options) } : {}),
    })
    this.#boundOptions = bound
    options = bound
    sourceDefine(this, 'options', {
      __proto__: null,
      value: bound,
      writable: true,
      enumerable: true,
      configurable: true,
    } as PropertyDescriptor)
    assertOriginalMerchantInventoryContent(bound.content)
    if (
      types.isProxy(options.manager) ||
      !(options.manager instanceof Manager) ||
      options.ownership.bindingMap.entityManager !== options.manager
    )
      unavailable('actual same-world Manager required')
    apply(hostWorld, options.host, [options.ownership])
    if (apply(hostIdentity, options.host, [options.ownership]) !== options.content.identity)
      unavailable('content and actual inventory host differ')
  }
  capture(entity: ItemEntity): OriginalAmmoSourceMember {
    this.#assertOpen()
    const old = this.#known.get(entity)
    if (old) {
      this.read(old, entity)
      this.review(old, entity)
      return old
    }
    const declared = this.#sourceInventory(entity)
    if (declared) return this.#captureSourceInventory(entity, declared)
    const facts = apply(hostSource, this.#boundOptions.host, [entity]) as ReturnType<
      OriginalMerchantInventoryHost['nativeInventorySource']
    >
    if (!facts || facts.type !== 'Ammo' || !entity.ammo || entity.base.type !== 'Ammo')
      unavailable('actual Source Ammo required')
    let sourceId = entity.sourcePath,
      construction: OriginalMerchantInventoryItem['raw'] | undefined,
      physicalRaw: RawEntityDocument | undefined,
      physicalMap: AuthorityMap = entity.map
    let source =
      sourceItem(this.#boundOptions.content.fixedItems, sourceId) ??
      sourceItem(this.#boundOptions.content.copiedItems, sourceId)
    if (!source && this.#boundOptions.npcBirths) {
      const member = apply(npcSource, this.#boundOptions.npcBirths, [entity]) as ReturnType<
        AuthorityNpcBirths['sourceMember']
      >
      if (
        !member ||
        member.role !== 'item' ||
        !member.active ||
        member.graph.sourceCopies.get(member.sourceId) !== entity.sourcePath
      )
        unavailable('copied allocation has no actual live graph member')
      sourceId = member.sourceId
      source = sourceItem(this.#boundOptions.content.copiedItems, sourceId)
      const history = readAuthorityNpcCopyConstruction(this.#boundOptions.npcBirths, entity)
      const generator = this.#boundOptions.generator
      if (!history || !generator)
        unavailable('copied Ammo requires the actual historical construction reader and paired Generator')
      assertOriginalMerchantInventoryGenerator(this.#boundOptions.content, generator)
      const original = generatorChild(generator.copySource, sourceId)
      if (!original || history.sourceId !== sourceId || history.sourceSha256 !== original.sourceSha256)
        unavailable('copy construction changed immutable ancestry')
      if (!history.constructionRaw) unavailable('copy has no genuine transformed construction document')
      construction = history.sourceRaw
      physicalRaw = history.constructionRaw
      physicalMap = history.constructionMap
    }
    construction ??= source?.raw
    physicalRaw ??= construction
    const raw = construction?.Ammo as { quantity?: unknown; type?: unknown } | undefined,
      type = entity.ammo.type
    if (
      !source ||
      source.type !== 'Ammo' ||
      source.prototypeId !== facts.prototypeId ||
      source.prototypeId !== entity.base.prototype ||
      !raw ||
      typeof type !== 'number' ||
      !Number.isInteger(type) ||
      type < 0 ||
      type > 3 ||
      raw.type !== type ||
      raw.quantity !== entity.ammo.quantity
    )
      unavailable('quantity construction or numeric subtype lacks exact Source enrollment')
    const member: Member = {
      entity: new WeakRef(entity),
      contentIdentity: this.#boundOptions.content.identity,
      construction: construction!,
      initialQuantity: entity.ammo.quantity,
      physical: Object.freeze({ map: physicalMap, raw: physicalRaw! }),
      base: new WeakRef(entity.base),
      item: new WeakRef(entity.item),
      ammo: new WeakRef(entity.ammo),
      lease: apply(captureAllocation, this.#boundOptions.manager, [entity as unknown as Entity]),
      sourceId,
      prototypeId: entity.base.prototype,
      type: type as 0 | 1 | 2 | 3,
    }
    const token: OriginalAmmoSourceMember = Object.freeze({ profile: 'original-ammo-source-member-v1', version: 1 })
    members.set(token, { owner: new WeakRef(this), member })
    this.#known.set(entity, token)
    return token
  }
  #sourceInventory(
    entity: ItemEntity,
  ): Readonly<{ content: OriginalNpcEquipmentContent; source: OriginalNpcEquipmentItem }> | null {
    const contents = this.#boundOptions.sourceInventories ?? []
    for (let i = 0; i < contents.length; i++) {
      const content = contents[i]!,
        source = readOriginalNpcEquipmentItem(content, entity)
      if (source) {
        if (
          source.type !== 'Ammo' ||
          this.#boundOptions.manager.entities.get(entity.id) !== (entity as unknown) ||
          this.#boundOptions.ownership.items.get(entity.sourcePath)?.entity !== entity
        )
          unavailable('declared Source inventory Ammo belongs to another world')
        return sourceFreeze({ content, source })
      }
    }
    return null
  }
  #captureSourceInventory(
    entity: ItemEntity,
    declared: Readonly<{ content: OriginalNpcEquipmentContent; source: OriginalNpcEquipmentItem }>,
  ): OriginalAmmoSourceMember {
    const source = declared.source,
      raw = source.raw.Ammo as { type?: unknown; quantity?: unknown } | undefined,
      type = raw?.type
    if (
      !entity.ammo ||
      entity.base.type !== 'Ammo' ||
      source.sourcePath !== entity.sourcePath ||
      source.prototypeId !== entity.base.prototype ||
      !raw ||
      typeof type !== 'number' ||
      !Number.isInteger(type) ||
      type < 0 ||
      type > 3 ||
      entity.ammo.type !== type ||
      entity.ammo.quantity !== raw.quantity
    )
      unavailable('declared inventory quantity/type lacks exact initial Source enrollment')
    const member: Member = {
      entity: new WeakRef(entity),
      contentIdentity: declared.content.identity,
      construction: source.raw,
      initialQuantity: entity.ammo.quantity,
      physical: sourceFreeze({ map: entity.map, raw: source.raw }),
      base: new WeakRef(entity.base),
      item: new WeakRef(entity.item),
      ammo: new WeakRef(entity.ammo),
      lease: apply(captureAllocation, this.#boundOptions.manager, [entity as unknown as Entity]),
      sourceId: source.sourcePath,
      prototypeId: source.prototypeId,
      type: type as 0 | 1 | 2 | 3,
      sourceInventory: declared,
    }
    const token: OriginalAmmoSourceMember = sourceFreeze({ profile: 'original-ammo-source-member-v1', version: 1 })
    members.set(token, { owner: new WeakRef(this), member })
    this.#known.set(entity, token)
    this.read(token, entity)
    return token
  }
  read(value: OriginalAmmoSourceMember, entity: ItemEntity): OriginalAmmoSourceReading {
    this.#assertOpen()
    const proof = value && typeof value === 'object' ? members.get(value) : undefined,
      member = proof?.member
    if (
      !member ||
      proof!.owner.deref() !== this ||
      member.entity.deref() !== entity ||
      entity.base !== member.base.deref() ||
      entity.item !== member.item.deref() ||
      !entity.ammo ||
      entity.ammo !== member.ammo.deref() ||
      entity.base.type !== 'Ammo' ||
      entity.base.prototype !== member.prototypeId ||
      entity.ammo.type !== member.type
    )
      unavailable('expired or foreign Source allocation')
    if (
      member.sourceInventory &&
      readOriginalNpcEquipmentItem(member.sourceInventory.content, entity) !== member.sourceInventory.source
    )
      unavailable('declared Source inventory membership expired')
    if (member.lease && !member.lease.isCurrent()) unavailable('Source allocation lease expired')
    if (member.birth) {
      const owner = member.birth.owner.deref()
      if (!owner) unavailable('Ammo birth owner expired')
      if (member.birth.published) {
        // History tokens attest one particular retained partition. A legitimate
        // sibling birth or rewind may replace those maps without replacing this
        // allocation or its immutable construction. Reacquire the SAME defining
        // producer's current proof; the old declaration/template remain bound.
        const token = apply(actualBirthMethods().captureHistory, owner, [
          member.sourceId,
        ]) as OriginalItemBirthHistory | null
        if (!token) unavailable('live Ammo birth history is unavailable')
        const history = apply(actualBirthMethods().history, undefined, [
          token,
          this.#boundOptions.ownership,
        ]) as OriginalItemBirthHistoryReading
        if (
          history.declaration !== member.birth.declaration ||
          history.template !== member.birth.template ||
          history.declaration.id !== entity.sourcePath ||
          history.declaration.contentIdentity !== member.contentIdentity ||
          history.declaration.type !== 'Ammo' ||
          history.declaration.ammoQuantity !== member.initialQuantity ||
          history.constructionRaw !== member.construction ||
          history.constructionMap !== member.physical.map ||
          history.template.type !== 'Ammo' ||
          history.template.prototypeId !== member.prototypeId
        )
          unavailable('live Ammo birth construction changed')
      } else {
        const registration = member.birth.registration?.deref()
        if (!registration || !member.birth.prepared) unavailable('prepared Ammo birth context expired')
        const facts = actualBirthMethods().read(
          member.birth.prepared,
          owner,
          this.#boundOptions.ownership,
          entity,
          registration,
        )
        if (
          facts.declaration !== member.birth.declaration ||
          facts.template !== member.birth.template ||
          facts.sourceRaw !== member.construction ||
          facts.constructionMap !== member.physical.map ||
          facts.constructionQuantity !== member.initialQuantity
        )
          unavailable('prepared Ammo construction changed')
        assertManagerNativeRegistrationEntity(
          this.#boundOptions.manager,
          registration,
          registration.entityRegistry,
          entity as unknown as Entity,
        )
      }
    } else if (!member.copy && this.#known.get(entity) !== value) unavailable('initial Source token was replaced')
    if (member.copy) {
      const registration = member.copy.registration.deref()
      if (
        !registration ||
        readManagerNativeRegistration(this.#boundOptions.manager, registration, registration.entityRegistry)
          .completion !== 'open'
      )
        unavailable('copied Source registration expired')
      assertManagerNativeRegistrationEntity(
        this.#boundOptions.manager,
        registration,
        registration.entityRegistry,
        entity as unknown as Entity,
      )
    }
    if (member.lease && !member.lease.isCurrent()) unavailable('Source allocation lease expired')
    return Object.freeze({
      sourceId: member.sourceId,
      contentIdentity: member.contentIdentity,
      prototypeId: member.prototypeId,
      type: member.type,
      initialQuantity: member.initialQuantity,
      raw: member.construction,
    })
  }
  captureBirth(
    entity: ItemEntity,
    births: AuthorityItemBirths,
    value: OriginalAmmoItemBirthMember,
    registration: StagedEntityRegistration,
  ): OriginalAmmoSourceMember {
    this.#assertOpen()
    const facts = actualBirthMethods().read(value, births, this.#boundOptions.ownership, entity, registration),
      raw = facts.sourceRaw.Ammo as { type?: unknown; quantity?: unknown } | undefined,
      type = raw?.type
    assertManagerNativeRegistrationEntity(
      this.#boundOptions.manager,
      registration,
      registration.entityRegistry,
      entity as unknown as Entity,
    )
    if (
      !entity.ammo ||
      facts.declaration.type !== 'Ammo' ||
      facts.declaration.id !== entity.id ||
      entity.sourcePath !== entity.id ||
      !raw ||
      typeof type !== 'number' ||
      !Number.isInteger(type) ||
      type < 0 ||
      type > 3 ||
      entity.ammo.type !== type ||
      facts.template.prototypeId !== entity.base.prototype ||
      raw.quantity !== facts.constructionQuantity
    )
      unavailable('actual normal Ammo construction required')
    const member: Member = {
      entity: new WeakRef(entity),
      contentIdentity: facts.declaration.contentIdentity,
      construction: facts.sourceRaw,
      initialQuantity: facts.constructionQuantity,
      physical: Object.freeze({ map: facts.constructionMap, raw: facts.sourceRaw }),
      base: new WeakRef(entity.base),
      item: new WeakRef(entity.item),
      ammo: new WeakRef(entity.ammo),
      sourceId: facts.declaration.id,
      prototypeId: entity.base.prototype,
      type: type as 0 | 1 | 2 | 3,
      birth: {
        owner: new WeakRef(births),
        prepared: value,
        registration: new WeakRef(registration),
        declaration: facts.declaration,
        template: facts.template,
      },
    }
    const token: OriginalAmmoSourceMember = Object.freeze({ profile: 'original-ammo-source-member-v1', version: 1 })
    members.set(token, { owner: new WeakRef(this), member })
    return token
  }
  publishBirth(value: OriginalAmmoSourceMember, entity: ItemEntity): void {
    const before = this.read(value, entity),
      proof = members.get(value)!,
      birth = proof.member.birth,
      owner = birth?.owner.deref()
    if (!owner || !birth) unavailable('normal birth provenance required')
    const history = apply(actualBirthMethods().captureHistory, owner, [
      entity.sourcePath,
    ]) as OriginalItemBirthHistory | null
    if (!history) unavailable('published Ammo has no actual live birth history')
    const current = apply(actualBirthMethods().history, undefined, [
      history,
      this.#boundOptions.ownership,
    ]) as OriginalItemBirthHistoryReading
    if (
      current.declaration !== birth.declaration ||
      current.template !== birth.template ||
      current.declaration.id !== entity.sourcePath ||
      current.declaration.contentIdentity !== proof.member.contentIdentity ||
      current.declaration.type !== 'Ammo' ||
      current.template.type !== 'Ammo' ||
      current.template.prototypeId !== proof.member.prototypeId ||
      current.constructionRaw !== before.raw ||
      current.constructionMap !== proof.member.physical.map ||
      current.declaration.ammoQuantity !== before.initialQuantity
    )
      unavailable('published Ammo construction differs')
    const lease = apply(captureAllocation, this.#boundOptions.manager, [
      entity as unknown as Entity,
    ]) as EntityAllocationLease
    proof.member.lease = lease
    proof.member.birth = {
      owner: new WeakRef(owner),
      published: true,
      declaration: birth.declaration,
      template: birth.template,
    }
    this.read(value, entity)
  }
  capturePreparedCopy(
    entity: ItemEntity,
    registration: StagedEntityRegistration,
    universe: GoldOwnershipUniverse,
  ): OriginalAmmoSourceMember {
    this.#assertOpen()
    const births = this.#boundOptions.npcBirths,
      generator = this.#boundOptions.generator
    if (!births || !generator) unavailable('copied Source producer is unbound')
    assertOriginalMerchantInventoryGenerator(this.#boundOptions.content, generator)
    const member = apply(npcSource, births, [entity, universe]) as ReturnType<AuthorityNpcBirths['sourceMember']>,
      history = readAuthorityNpcCopyConstruction(births, entity, universe)
    if (
      !member ||
      member.role !== 'item' ||
      member.graph.sourceCopies.get(member.sourceId) !== entity.sourcePath ||
      !history ||
      !history.constructionRaw
    )
      unavailable('actual final copied Source member required')
    const source = sourceItem(this.#boundOptions.content.copiedItems, member.sourceId),
      original = generatorChild(generator.copySource, member.sourceId),
      raw = history.sourceRaw.Ammo as { type?: unknown; quantity?: unknown } | undefined,
      type = raw?.type
    if (
      !source ||
      source.type !== 'Ammo' ||
      !original ||
      history.sourceId !== source.sourceId ||
      history.sourceSha256 !== original.sourceSha256 ||
      !entity.ammo ||
      !raw ||
      typeof type !== 'number' ||
      !Number.isInteger(type) ||
      type < 0 ||
      type > 3 ||
      entity.ammo.type !== type ||
      entity.base.prototype !== source.prototypeId ||
      history.constructionQuantity !== raw.quantity
    )
      unavailable('copied Ammo immutable ancestry changed')
    assertManagerNativeRegistrationEntity(
      this.#boundOptions.manager,
      registration,
      registration.entityRegistry,
      entity as unknown as Entity,
    )
    const token: OriginalAmmoSourceMember = Object.freeze({ profile: 'original-ammo-source-member-v1', version: 1 }),
      row: Member = {
        entity: new WeakRef(entity),
        contentIdentity: this.#boundOptions.content.identity,
        construction: history.sourceRaw,
        initialQuantity: history.constructionQuantity!,
        physical: Object.freeze({ map: history.constructionMap, raw: history.constructionRaw }),
        base: new WeakRef(entity.base),
        item: new WeakRef(entity.item),
        ammo: new WeakRef(entity.ammo),
        sourceId: source.sourceId,
        prototypeId: source.prototypeId,
        type: type as 0 | 1 | 2 | 3,
        copy: { registration: new WeakRef(registration), universe: new WeakRef(universe) },
      }
    members.set(token, { owner: new WeakRef(this), member: row })
    return token
  }
  publishCopy(value: OriginalAmmoSourceMember, entity: ItemEntity): void {
    this.read(value, entity)
    const row = members.get(value)!.member
    if (!row.copy) unavailable('actual prepared copy required')
    const births = this.#boundOptions.npcBirths,
      history = births && readAuthorityNpcCopyConstruction(births, entity)
    if (
      !history ||
      history.sourceRaw !== row.construction ||
      history.constructionRaw !== row.physical.raw ||
      history.constructionMap !== row.physical.map
    )
      unavailable('published copied construction differs')
    row.lease = apply(captureAllocation, this.#boundOptions.manager, [entity as unknown as Entity])
    row.copy = undefined
    this.#known.set(entity, value)
    this.read(value, entity)
  }
  copiedActor(
    entity: AuthorityEntity,
    universe: GoldOwnershipUniverse,
  ): Readonly<{ active: boolean; raw: RawEntityDocument }> {
    this.#assertOpen()
    const births = this.#boundOptions.npcBirths,
      generator = this.#boundOptions.generator
    if (!births || !generator) unavailable('actual copied actor producer required')
    assertOriginalMerchantInventoryGenerator(this.#boundOptions.content, generator)
    const member = apply(npcSource, births, [entity, universe]) as ReturnType<AuthorityNpcBirths['sourceMember']>,
      history = readAuthorityNpcCopyConstruction(births, entity, universe)
    if (
      !member ||
      member.role !== 'npc' ||
      member.graph.npc !== (entity as unknown) ||
      !history ||
      history.sourceId !== generator.copySource.npc.sourceId ||
      history.sourceSha256 !== generator.copySource.npc.sourceSha256 ||
      !history.constructionRaw
    )
      unavailable('actor has no actual copied construction')
    return Object.freeze({ active: member.active, raw: history.constructionRaw })
  }
  pendingWeight(
    entity: ItemEntity,
    universe?: GoldOwnershipUniverse,
    draft?: ScriptTransactionDraft,
    savedWeight?: AuthorityAmmoRestoreWeightContext,
  ): number {
    this.#assertOpen()
    const weight = apply(
      hostWeight,
      this.#boundOptions.host,
      savedWeight === undefined ? [entity, universe, draft] : [entity, universe, draft, savedWeight],
    ) as number
    this.#assertOpen()
    return weight
  }
  physical(value: OriginalAmmoSourceMember, entity: ItemEntity): OriginalAmmoPhysicalConstruction {
    this.read(value, entity)
    return members.get(value)!.member.physical
  }
  /** Full actual provider boundary. Kept separate from read() so a Source
   * comparison can read owner metadata without recursively reviewing itself. */
  review(value: OriginalAmmoSourceMember, entity: ItemEntity): void {
    const proof = value && typeof value === 'object' ? members.get(value) : undefined
    if (proof?.owner.deref() === this && (proof.member.birth || proof.member.sourceInventory)) {
      this.read(value, entity)
      return
    }
    const before = this.read(value, entity),
      universe = proof?.member.copy?.universe.deref(),
      facts = apply(hostSource, this.#boundOptions.host, [entity, universe]) as ReturnType<
        OriginalMerchantInventoryHost['nativeInventorySource']
      >
    this.read(value, entity)
    if (!facts || facts.type !== 'Ammo' || facts.prototypeId !== before.prototypeId)
      unavailable('Source inventory projection changed')
  }
  weight(
    value: OriginalAmmoSourceMember,
    entity: ItemEntity,
    universe?: GoldOwnershipUniverse,
    draft?: ScriptTransactionDraft,
    savedWeight?: AuthorityAmmoRestoreWeightContext,
  ): number {
    this.read(value, entity)
    const member = members.get(value)!.member
    if (member.sourceInventory)
      return this.#sourceInventoryWeight(value, entity, member.sourceInventory.source, universe, draft, savedWeight)
    // The real Host closes live Source fields, then its Ammo-owner reader
    // obtains the same draft's quantity for effective weight. No scalar
    // override or current ECS quantity is substituted by this adapter.
    const weight = apply(
      hostWeight,
      this.#boundOptions.host,
      savedWeight === undefined ? [entity, universe, draft] : [entity, universe, draft, savedWeight],
    ) as number
    this.read(value, entity)
    return weight
  }
  #sourceInventoryWeight(
    value: OriginalAmmoSourceMember,
    entity: ItemEntity,
    source: OriginalNpcEquipmentItem,
    universe: GoldOwnershipUniverse | undefined,
    draft: ScriptTransactionDraft | undefined,
    savedWeight: AuthorityAmmoRestoreWeightContext | undefined,
  ): number {
    const owner = this.#boundOptions.ammoOwner?.()
    if (!owner) unavailable('declared Source inventory weight requires its real Ammo owner')
    let saved: AuthorityAmmoRestoreWeightContext | undefined
    if (savedWeight !== undefined) {
      if (
        types.isProxy(savedWeight) ||
        !savedWeight ||
        typeof savedWeight !== 'object' ||
        draft !== undefined ||
        !universe
      )
        unavailable('saved inventory Ammo weight needs its actual private context')
      const a = sourceOwnDescriptor(savedWeight, 'owner'),
        b = sourceOwnDescriptor(savedWeight, 'view')
      if (!a || !b || !sourceHasOwn(a, 'value') || !sourceHasOwn(b, 'value') || a.value !== owner)
        unavailable('foreign saved inventory Ammo weight context')
      saved = { owner, view: b.value }
      assertAuthorityAmmoRestoreWeight(owner, saved.view, universe)
    }
    const close = () => {
      this.read(value, entity)
      readAuthorityAmmoOwnerIdentity(owner, this.#boundOptions.ownership)
      if (this.#boundOptions.ammoOwner?.() !== owner) unavailable('inventory Ammo weight owner changed')
      if (saved) assertAuthorityAmmoRestoreWeight(owner, saved.view, universe!)
    }
    let result: number | undefined,
      failed = false,
      fault: unknown
    try {
      close()
      const current = readAuthorityAmmoItemProjection(owner, entity, draft)
      if (
        !current ||
        current.type !== (source.raw.Ammo as { type: number }).type ||
        source.sourceWeight.magicAdjustment !== 0
      )
        unavailable('declared inventory Ammo weight requires its admitted quantity and aptitude')
      const quantity = saved ? readAuthorityAmmoRestoreWeightQuantity(owner, saved.view, entity, universe!) : current
      if (quantity.type !== current.type) unavailable('saved inventory Ammo subtype changed')
      result = originalInventoryItemWeight({
        type: 'Ammo',
        baseWeight: source.sourceWeight.base,
        effectiveMagicWeightAdjustment: 0,
        ammoQuantity: quantity.quantity,
      })
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      close()
    } catch (error) {
      if (failed)
        throw new AggregateError([fault, error], 'Declared inventory Ammo weight and independent close failed')
      throw error
    }
    if (failed) throw fault
    return result!
  }
  /** Genuine immutable Generator/Merchant pairing for a current recipe's
   * basis. This is not a current Source verdict: the real Copy producer still
   * performs all source comparisons and supplier fences at their old places. */
  generatorSource(actor: AuthorityEntity): CapturedOriginalNpcCopySource {
    this.#assertOpen()
    const generator = this.#boundOptions.generator
    if (!generator) unavailable('no actual generator content was bound')
    assertOriginalMerchantInventoryGenerator(this.#boundOptions.content, generator)
    const raw = generator.copySource.npc.raw.Base as { prototype: number }
    if (
      actor.sourcePath !== generator.copySource.npc.sourceId ||
      actor.base.type !== 'Npc' ||
      actor.base.prototype !== raw.prototype ||
      this.#boundOptions.manager.entities.get(actor.id) !== (actor as unknown) ||
      this.#boundOptions.ownership.owners.get(actor.sourcePath)?.entity !== actor
    )
      unavailable('current recipe is not for the genuine source Generator actor')
    return generator.copySource
  }
  #assertOpen(): void {
    if (this.#closed) unavailable('disposed Source supplier')
    const descriptor = sourceOwnDescriptor(this, 'options')
    if (!descriptor || !sourceHasOwn(descriptor, 'value') || descriptor.value !== this.#boundOptions)
      unavailable('Source supplier options were replaced')
    apply(hostWorld, this.#boundOptions.host, [this.#boundOptions.ownership])
    const current = sourceOwnDescriptor(this, 'options')
    if (this.#closed || !current || !sourceHasOwn(current, 'value') || current.value !== this.#boundOptions)
      unavailable('Source supplier changed during its world provider')
  }
  assertMetadataAlive(): void {
    this.#assertOpen()
  }
  /** Private Source/Host lifetime only, not an item Source verdict. */
  assertNativeMetadata(ownership: InventoryOwnership, host: OriginalMerchantInventoryHost): void {
    const descriptor = sourceOwnDescriptor(this, 'options')
    if (
      this.#closed ||
      !descriptor ||
      !sourceHasOwn(descriptor, 'value') ||
      descriptor.value !== this.#boundOptions ||
      this.#boundOptions.ownership !== ownership ||
      this.#boundOptions.host !== host
    )
      unavailable('native Source metadata is disposed or foreign')
    apply(nativeHostMetadata, host, [ownership])
  }

  assertBindings(ownership: InventoryOwnership, manager: Manager): void {
    this.#assertOpen()
    if (this.#boundOptions.ownership !== ownership || this.#boundOptions.manager !== manager)
      unavailable('Source supplier belongs to another owner world')
  }
  assertCopyOwner(births: AuthorityNpcBirths): void {
    this.#assertOpen()
    if (this.#boundOptions.npcBirths !== births) unavailable('copied construction belongs to another birth producer')
  }
  dispose(): void {
    this.#closed = true
  }
}

const nativeHostMetadata = OriginalMerchantInventoryHost.prototype.assertSourceWorldMetadata,
  nativeSourceMetadata = OriginalAmmoSource.prototype.assertNativeMetadata
export function assertOriginalAmmoSourceNativeMetadata(
  source: OriginalAmmoSource,
  ownership: InventoryOwnership,
  host: OriginalMerchantInventoryHost,
): void {
  apply(nativeSourceMetadata, source, [ownership, host])
}
