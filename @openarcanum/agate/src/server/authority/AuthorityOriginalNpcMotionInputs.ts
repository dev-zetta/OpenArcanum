// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityOriginalNpcAgenda from './AuthorityOriginalNpcAgenda'
import type { AuthorityOriginalNpcAgendaExpected } from './AuthorityOriginalNpcAgenda'
import type AuthorityOriginalNpcEquipment from './AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentExpected } from './AuthorityOriginalNpcEquipment'
import type OriginalConversationState from './OriginalConversationState'
import {
  readOriginalSocialNpcEquipmentFlags,
  readOriginalSocialNpcAgendaFlags,
  type OriginalSocialNpcEquipmentInputRestore,
  type OriginalSocialNpcEquipmentRestoreContext,
  type OriginalSocialNpcAgendaInputRestore,
  type OriginalSocialNpcAgendaRestoreContext,
} from './OriginalConversationState'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Prototype from '../../shared/entity/Prototype'
import Flags from '../../shared/Flags'
import GameMap from '../../shared/map/GameMap'
import GameComponent from '../../shared/serialize/GameComponent'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import type AuthorityOriginalNpcDestruction from './AuthorityOriginalNpcDestruction'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import {
  assertAuthorityNpcDestructionInputBinding,
  readAuthorityNpcDestructionInputFlags,
  readAuthorityNpcDestructionInputProjection,
} from './AuthorityOriginalNpcDestruction'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { ATTRIBUTE_IDS } from '../../shared/character/NeutralStats'
import { originalEncumbranceLevel } from '../../shared/character/OriginalEncumbrance'
import { originalInventoryItemWeight, checkOriginalInventoryInsertion } from '../trade/OriginalInventoryGrid'
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'
import { originalCanonicalPrototypeSourceDocumentIdentity } from './OriginalInventoryRecipePrototypes'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import InventoryOwnership, {
  readInventoryNpcPickupNativeWeight,
  assertInventoryNpcPickupNativeMembership,
  assertInventoryOwnershipBindings,
  readSelectedOwnershipTerrainFlags,
  type InventoryNpcPickupSupplierReview,
  type OwnershipTerrainFlags,
  type OwnershipTerrainFlagTransition,
} from './InventoryOwnership'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityItemTransactions, {
  readAuthorityItemFinalCandidate,
  readAuthorityItemFinalCandidateOwnershipFlags,
  type AuthorityItemFinalCandidate,
} from './AuthorityItemTransactions'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateMember,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
} from './AuthorityRuntimeReferences'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from './AuthorityResources'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  originalSocialIntCell,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesInitialManager,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'
import type { ActorEntity, AuthorityEntity, AuthorityMap, ItemEntity } from './AuthorityTypes'
import {
  InputEquipmentMap,
  allocation,
  check,
  currentFlags,
  disposalOwners,
  epoch,
  inputEquipmentApply,
  inputOwnedRegistryMetadata,
  inputRegistryValues,
  itemView,
  mapGet,
  ownerView,
  owners,
  pin,
  review,
  same,
  setHas,
  setSize,
  shape,
  sourceBaseline,
  structureTarget,
  type Actor,
  type AgendaPhase,
  type AgendaRole,
  type AuthorityOriginalNpcMotionInputOptions,
  type AuthorityOriginalNpcMotionInputReading,
  type AuthorityOriginalNpcMotionItemFlagsContext,
  type AuthorityOriginalNpcPickupCarryPorts,
  type AuthorityOriginalNpcRunInputReading,
  type AuthorityOriginalNpcTurnInputReading,
  type Binding,
  type EquipmentPhase,
  type EquipmentRole,
  type FlagRecipe,
  type FlagSnapshot,
  type FlagWitness,
  type Item,
  type ItemFlagsBinding,
  type PreparedAuthorityOriginalNpcMotionItemFlags,
  type Shape,
} from './npc-motion-inputs/support'
import {
  assertPlannerBindings as _assertPlannerBindingsImpl,
  enrollNpcEquipment as _enrollNpcEquipmentImpl,
  enrollNpcAgenda as _enrollNpcAgendaImpl,
  _p_current as __p_currentImpl,
  _p_reviewFlags as __p_reviewFlagsImpl,
  _p_itemState as __p_itemStateImpl,
  _p_restoreItems as __p_restoreItemsImpl,
  _p_inventory as __p_inventoryImpl,
  _p_turnSnapshot as __p_turnSnapshotImpl,
  _p_runSnapshot as __p_runSnapshotImpl,
  _p_snapshot as __p_snapshotImpl,
  assertBindings as _assertBindingsImpl,
  read as _readImpl,
  readPickupCarryRejection as _readPickupCarryRejectionImpl,
  _p_pickupCarryScope as __p_pickupCarryScopeImpl,
  bindDestruction as _bindDestructionImpl,
  readDestructionTurn as _readDestructionTurnImpl,
  readTurn as _readTurnImpl,
  readRun as _readRunImpl,
  readTurnRegistration as _readTurnRegistrationImpl,
  readTurnItemFlags as _readTurnItemFlagsImpl,
  readMotionItemFlags as _readMotionItemFlagsImpl,
  prepareItemFlagsBinding as _prepareItemFlagsBindingImpl,
  _p_reviewItemFlags as __p_reviewItemFlagsImpl,
  _p_stepItemFlags as __p_stepItemFlagsImpl,
  _p_prepareBinding as __p_prepareBindingImpl,
  _p_step as __p_stepImpl,
  assertCanDispose as _assertCanDisposeImpl,
  dispose as _disposeImpl,
} from './npc-motion-inputs/methods-1'
export {
  captureOriginalNpcMotionInputSourceBaseline,
  type AuthorityOriginalNpcMotionInputOptions,
  type AuthorityOriginalNpcMotionInputReading,
  type AuthorityOriginalNpcMotionItemFlagsContext,
  type AuthorityOriginalNpcPickupCarryPorts,
  type AuthorityOriginalNpcPickupSupplierReview,
  type AuthorityOriginalNpcRunInputReading,
  type AuthorityOriginalNpcTurnInputReading,
  type OriginalNpcMotionInputSourceBaseline,
  type PreparedAuthorityOriginalNpcMotionItemFlags,
} from './npc-motion-inputs/support'

export default class AuthorityOriginalNpcMotionInputs {
  readonly profile = 'selected-source-npc17106-17262-motion-inputs-v1' as const
  _p_options: AuthorityOriginalNpcMotionInputOptions | null
  _p_equipment = new InputEquipmentMap<AuthorityEntity, EquipmentRole>()
  _p_agenda = new InputEquipmentMap<AuthorityEntity, AgendaRole>()
  _p_lifetimes = new Map<
    AuthorityEntity,
    Readonly<{ owner: WeakRef<AuthorityOriginalNpcDestruction>; world: WeakRef<AuthorityOriginalSpellWorld> }>
  >()
  _p_shape = shape()
  _p_actors: Actor[] = []
  _p_items = new Map<string, Item>()
  _p_flags: FlagRecipe[] = []
  _p_baseFlags = new Map<AuthorityEntity, FlagRecipe>()
  _p_npcFlags: FlagRecipe[] = []
  _p_epoch: string
  _p_reading = false
  _p_binding: Binding | null = null
  _p_itemFlags: ItemFlagsBinding | null = null
  _p_reservation: object | null = null
  _p_transitioning = false
  _p_retired = new WeakSet<object>()
  _p_disposed = false
  constructor(options: AuthorityOriginalNpcMotionInputOptions) {
    const keys = [
      'manager',
      'map',
      'player',
      'scripts',
      'resources',
      'ownership',
      'catalog',
      'groundSources',
      'actorIds',
    ] as const
    check(
      options &&
        typeof options === 'object' &&
        !types.isProxy(options) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(options)) &&
        Reflect.ownKeys(options).length === keys.length + (Object.hasOwn(options, 'sourceBaseline') ? 1 : 0),
      'exact NPC input options required',
    )
    const copy: Record<string, unknown> = {}
    for (const key of [...keys, ...(Object.hasOwn(options, 'sourceBaseline') ? (['sourceBaseline'] as const) : [])]) {
      const d = Object.getOwnPropertyDescriptor(options, key)
      check(d && Object.hasOwn(d, 'value'), 'NPC input options require own DATA')
      copy[key] = d.value
    }
    options = Object.freeze(copy) as unknown as AuthorityOriginalNpcMotionInputOptions
    const supplied = options.actorIds
    check(
      Array.isArray(supplied) &&
        !types.isProxy(supplied) &&
        Object.getPrototypeOf(supplied) === Array.prototype &&
        supplied.length > 0 &&
        supplied.length <= 128 &&
        Reflect.ownKeys(supplied).length === supplied.length + 1,
      'explicit dense selected NPC list required',
    )
    const selection: string[] = []
    for (let i = 0; i < supplied.length; i++) {
      const d = Object.getOwnPropertyDescriptor(supplied, String(i))
      check(
        d && Object.hasOwn(d, 'value') && typeof d.value === 'string' && !selection.includes(d.value),
        'unique ownDATA NPC source path required',
      )
      selection.push(d.value)
    }
    options = Object.freeze({ ...options, actorIds: Object.freeze(selection) })
    check(
      options.manager instanceof Manager &&
        !types.isProxy(options.manager) &&
        options.player instanceof Entity &&
        options.player.id === '0' &&
        options.player.sourcePath === '16086.json' &&
        options.player.map === options.map &&
        options.map.entityManager === options.manager &&
        options.scripts instanceof AuthorityScripts &&
        options.resources instanceof AuthorityResources,
      'genuine same source world required',
    )
    assertOriginalSocialCatalog(options.catalog)
    assertInventoryOwnershipBindings(options.ownership, options.map, options.player)
    const sourceToken = options.sourceBaseline,
      baseline =
        sourceToken === undefined
          ? undefined
          : sourceBaseline(sourceToken, options.groundSources, options.manager, options.actorIds)
    if (!baseline) assertOriginalGroundSourcesInitialManager(options.groundSources, options.manager)
    check(
      readAuthorityScriptsBindingMap(options.scripts, options.player) === options.map,
      'genuine Script source world required',
    )
    const ids = options.actorIds,
      retained = { ...options }
    delete retained.sourceBaseline
    options = Object.freeze(retained)
    this._p_options = options
    this._p_epoch = epoch(options.resources)
    const s = this._p_shape
    for (const key of ['entities', 'prototypes'] as const) pin(s, options.manager, key)
    pin(s, Entity, 'componentToName')
    pin(s, options.map, 'entityManager')
    pin(s, options.map, 'id')
    if (options.map instanceof GameMap) {
      const world = pin(s, options.map, 'world')
      check(world && typeof world === 'object', 'genuine map world required')
      pin(s, world, 'entityManager')
    }
    check(
      (inputOwnedRegistryMetadata(options.manager.entities) || options.manager.entities.get === mapGet) &&
        options.manager.prototypes.get === mapGet,
      'native registry lookup required',
    )
    pin(s, options.manager.entities, 'get')
    pin(s, options.manager.prototypes, 'get')
    pin(s, options.scripts, 'engine')
    pin(s, options.ownership, 'actor')
    pin(s, options.ownership, 'bindingMap')
    check(
      options.ownership.actor === options.player && options.ownership.bindingMap === options.map,
      'selected genuine Ownership world required',
    )
    allocation(s, options.manager, options.player)
    pin(s, options.player, 'spell')
    const flags = (into: Shape, component: object): FlagRecipe => {
      const value = pin(into, component, 'flags')
      check(
        value instanceof Flags && (!types.isProxy(value) || structureTarget.call(Prototype, value) instanceof Flags),
        'native source Flags or genuine loader Flags proxy required',
      )
      const descriptor = Object.getOwnPropertyDescriptor(value, '_set')
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'native source Set DATA required')
      if (!into.nodes.some(row => row.object === value))
        into.nodes.push({ object: value, prototype: Object.getPrototypeOf(value) })
      const recipe = { object: value, descriptor }
      currentFlags(recipe)
      return recipe
    }
    check(options.player.spell, 'controlled source Spell required')
    this._p_flags.push(flags(s, options.player.spell))
    const selected = new Set<string>()
    for (let index = 0; index < ids.length; index++) {
      const d = Object.getOwnPropertyDescriptor(ids, String(index))
      check(
        d && Object.hasOwn(d, 'value') && typeof d.value === 'string' && !selected.has(d.value),
        'unique ownDATA NPC source path required',
      )
      const path = d.value as string
      selected.add(path)
      const matches = Array.from(inputRegistryValues(options.manager.entities) as Iterable<Entity>).filter(
        row => row.sourcePath === path,
      )
      check(matches.length === 1, 'selected source NPC is missing or duplicated')
      const entity = matches[0]! as unknown as AuthorityEntity,
        source = originalSocialActor(options.catalog, path),
        ordinary = deriveReviewedOriginalOrdinaryStats(options.catalog, path)
      check(
        entity !== options.player &&
          entity.map === options.map &&
          source.mapId === options.map.id &&
          source.role === 'source' &&
          source.type === 'Npc' &&
          entity.base.type === 'Npc' &&
          entity.base.prototype === source.prototype &&
          (source.prototype === 17106
            ? ordinary.profile === 'source-human-lukan84-64'
            : source.prototype === 17262 && ordinary.profile === 'source-halfogre-hench85-71'),
        'selected source NPC effect/stat profile required',
      )
      const aid = originalSocialInt(source, 'CURRENT_AID') >>> 0,
        body = (aid >>> 24) & 7
      check(body === (source.prototype === 17106 ? 0 : 3), 'reviewed source NPC ART body type required')
      allocation(s, options.manager, entity)
      for (const key of ['critter', 'spell', 'npc'] as const) pin(s, entity, key)
      check(entity.critter && entity.spell && entity.npc, 'complete source NPC Critter/Spell/Npc required')
      this._p_flags.push(flags(s, entity.critter), flags(s, entity.spell))
      this._p_baseFlags.set(entity, flags(s, entity.base))
      const raw = pin(s, entity.critter, 'stats')
      check(raw && typeof raw === 'object', 'source base stat projection required')
      for (const [slot, key] of [
        ...ATTRIBUTE_IDS.entries(),
        [11, 'speed'],
        [17, 'level'],
        [24, 'poisonLevel'],
      ] as readonly (readonly [number, string])[]) {
        const cell = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', slot)
        check(cell.kind === 'value' && pin(s, raw, key) === cell.value, 'source raw stat differs: ' + key)
      }
      check(
        originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 11).kind === 'value' &&
          Reflect.get(raw, 'speed') === 0 &&
          Reflect.get(raw, 'poisonLevel') === 0,
        'ordinary source speed/poison branch required',
      )
      check(
        pin(s, raw, 'race') === (source.prototype === 17106 ? 'Human' : 'HalfOgre'),
        'source race projection differs',
      )
      for (const [component, key, names] of [
        [entity.base, 'health', ['HP_PTS', 'HP_ADJ', 'HP_DAMAGE']],
        [entity.critter, 'fatigue', ['CRITTER_FATIGUE_PTS', 'CRITTER_FATIGUE_ADJ', 'CRITTER_FATIGUE_DAMAGE']],
      ] as const) {
        const seed = pin(s, component, key)
        check(seed && typeof seed === 'object', 'complete source resource seed required')
        for (const [i, field] of ['points', 'adjustment', 'damage'].entries())
          check(pin(s, seed, field) === originalSocialInt(source, names[i]!), 'current raw resource seed differs')
      }
      const npcFlags = flags(s, entity.npc),
        npcSet = currentFlags(npcFlags)
      check(
        setSize.call(npcSet) === 2 && setHas.call(npcSet, 'WaypointsDay') && setHas.call(npcSet, 'CheckWield'),
        'reviewed NPC66 flags required',
      )
      // Store this mutable flag set separately: these reviewed flags must stay
      // exact; unrelated moving location/current-word fields remain unpinned.
      pin(s, entity.npc, 'flags')
      this._p_npcFlags.push(npcFlags)
      const row: Actor = {
        entity,
        id: entity.id,
        path,
        body: body as 0 | 3,
        resource: source.prototype === 17106 ? 'original-npc84-64' : 'original-npc85-71',
        stats: Object.freeze(ATTRIBUTE_IDS.map((_, i) => ordinary.stats[i]!)),
      }
      this._p_actors.push(row)
      check(
        readAuthorityResourceActor(options.resources, entity).profile === row.resource,
        'selected NPC must have its genuine Resource profile',
      )
      const inventory = ownerView.call(options.ownership, path)
      check(
        inventory.entity === entity && inventory.inventoryIndex === inventory.entries.length,
        'complete current NPC inventory required',
      )
      for (const entry of inventory.entries) {
        if (this._p_items.has(entry.id)) continue
        const view = itemView.call(options.ownership, entry.id)
        check(
          view && !view.destroyed && view.parent === path && view.projectedInventory,
          'source NPC held item differs',
        )
        const item = view.entity,
          proof = options.groundSources.maps
            .find(row => row.mapId === item.map.id)
            ?.proof.objects.find(row => row.census.relativePath === entry.id)
        if (baseline)
          check(
            baseline.held.get(path)?.some(member => member.deref() === item),
            'current initial held item was not in the pre-startup source roster',
          )
        check(
          proof &&
            proof.census.type === item.base.type &&
            proof.census.prototypeId === item.base.prototype &&
            ['Armor', 'Key'].includes(item.base.type),
          'initial NPC item needs exact source Armor/Key proof',
        )
        const rawWeight = proof.effectiveFields.ITEM_WEIGHT,
          magic = proof.effectiveFields.ITEM_MAGIC_WEIGHT_ADJ
        check(
          typeof rawWeight === 'number' &&
            Number.isInteger(rawWeight) &&
            rawWeight >= 0 &&
            rawWeight <= 0x7fffffff &&
            magic === 0,
          'reviewed source item weight/nonmagic adjustment required',
        )
        const is = shape()
        allocation(is, options.manager, item)
        pin(is, item, 'item')
        check(item.item, 'source Item component required')
        check(
          pin(is, item.item, 'weight') === rawWeight && pin(is, item.item, 'magicWeightAdj') === 0,
          'current source item weight differs',
        )
        const weight = originalInventoryItemWeight({
          type: item.base.type as 'Armor' | 'Key',
          baseWeight: rawWeight,
          effectiveMagicWeightAdjustment: 0,
          ammoQuantity: null,
        })
        this._p_items.set(entry.id, {
          entity: item,
          id: item.id,
          path: entry.id,
          weight,
          shape: is,
          flags: flags(is, item.base),
        })
      }
    }
    owners.add(this)
    try {
      for (const row of this._p_actors) this.read(row.entity)
      if (sourceToken !== undefined)
        sourceBaseline(sourceToken, options.groundSources, options.manager, options.actorIds)
    } catch (error) {
      owners.delete(this)
      this._p_options = null
      throw error
    }
    disposalOwners.add(this)
  }
  /** Identity/source-membership seam for a separately reviewed fresh planner
   * reader. No new source row, weight, resistance or pending phase is granted. */
  assertPlannerBindings(manager: Manager, map: AuthorityMap, player: ActorEntity, actor: AuthorityEntity, scripts: AuthorityScripts, resources: AuthorityResources, ownership: InventoryOwnership, catalog: OriginalSocialCatalog, groundSources: OriginalGroundSources, item?: ItemEntity) {
    return _assertPlannerBindingsImpl(this, manager, map, player, actor, scripts, resources, ownership, catalog, groundSources, item)
  }
  enrollNpcEquipment(owner: AuthorityOriginalNpcEquipment, supplied: AuthorityOriginalNpcEquipmentExpected) {
    return _enrollNpcEquipmentImpl(this, owner, supplied)
  }
  enrollNpcAgenda(owner: AuthorityOriginalNpcAgenda, supplied: AuthorityOriginalNpcAgendaExpected) {
    return _enrollNpcAgendaImpl(this, owner, supplied)
  }
  _p_scope(): AuthorityOriginalNpcMotionInputOptions {
    check(this._p_options && owners.has(this), 'input owner ended')
    return this._p_options
  }
  _p_actor(actor: AuthorityEntity): Actor {
    const row = this._p_actors.find(row => row.entity === actor)
    check(row, 'NPC was not explicitly admitted')
    return row
  }
  _p_current(actor: AuthorityEntity, expectedEpoch = this._p_epoch) {
    return __p_currentImpl(this, actor, expectedEpoch)
  }
  _p_flagSnapshot(equipmentPhase?: EquipmentPhase, agendaPhase?: AgendaPhase): FlagSnapshot {
    const snapshot: { rows: FlagWitness[]; off: FlagSnapshot['off'][number][] } = { rows: [], off: [] }
    this._p_reviewFlags(equipmentPhase, agendaPhase, snapshot)
    return snapshot
  }
  /** Check-only callers need every current flag/provider review, but no retained
   * identity witnesses. Collect them only for readers that later compare them. */
  _p_reviewFlags(equipmentPhase?: EquipmentPhase, agendaPhase?: AgendaPhase, snapshot?: { rows: FlagWitness[]; off: FlagSnapshot['off'][number][] }) {
    return __p_reviewFlagsImpl(this, equipmentPhase, agendaPhase, snapshot)
  }
  _p_verifyFlags(snapshot: FlagSnapshot, equipmentPhase?: EquipmentPhase, agendaPhase?: AgendaPhase): void {
    for (const row of snapshot.rows)
      check(currentFlags(row.recipe) === row.value, 'native flag Set changed during current read')
    for (const row of snapshot.off)
      check(
        same(row.descriptor, Object.getOwnPropertyDescriptor(row.actor, 'scriptOff')),
        'native Off state changed during current read',
      )
    this._p_reviewFlags(equipmentPhase, agendaPhase)
  }
  _p_semanticFlags(): void {
    this._p_reviewFlags()
  }
  _p_itemState(item: Item, registry: ReadonlyMap<string, Entity>) {
    return __p_itemStateImpl(this, item, registry)
  }
  _p_item(item: Item): FlagWitness {
    const row = this._p_itemState(item, this._p_scope().manager.entities)
    check(
      !setHas.call(row.value, 'Off') && !setHas.call(row.value, 'Destroyed'),
      'held source item is off or destroyed',
    )
    return row
  }
  _p_restoreItems(proof: OwnershipTerrainFlags | undefined, registry: ReadonlyMap<string, Entity>) {
    return __p_restoreItemsImpl(this, proof, registry)
  }
  _p_inventory(row: Actor, draft?: ScriptTransactionDraft, pickupOperands?: AuthorityRawPlanningData) {
    return __p_inventoryImpl(this, row, draft, pickupOperands)
  }
  /** Native goal53 reads current turn eligibility, not movement carrying facts.
   * Keep fresh Source/flag/allocation/Resource guards; no Ownership census or
   * inventory weight is part of this dedicated query's result or authority. */
  _p_turnSnapshot(actor: AuthorityEntity, draft?: ScriptTransactionDraft, allowInactive = false) {
    return __p_turnSnapshotImpl(this, actor, draft, allowInactive)
  }
  /** Admission45D790 and fatigue430FC0 need these actor facts. The later
   *434400 encumbrance leaf keeps its independent full carrying query.
   * Reuse every fresh turn-purpose physical/Resource/flag guard, then project
   * only the admitted private body/source metadata. No callback or verdict is
   * retained between native host calls. */
  _p_runSnapshot(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return __p_runSnapshotImpl(this, actor, draft)
  }
  _p_snapshot(actor: AuthorityEntity, draft?: ScriptTransactionDraft, pickupOperands?: AuthorityRawPlanningData) {
    return __p_snapshotImpl(this, actor, draft, pickupOperands)
  }
  /** Identity-only pairing, valid while a genuine binding receipt reserves reads. */
  assertBindings(manager: Manager, map: AuthorityMap, player: AuthorityEntity, actor: AuthorityEntity, scripts: AuthorityScripts, resources: AuthorityResources) {
    return _assertBindingsImpl(this, manager, map, player, actor, scripts, resources)
  }
  assertCurrent(actor: AuthorityEntity): void {
    check(
      !this._p_binding && !this._p_itemFlags && !this._p_reservation && !this._p_transitioning,
      'NPC input binding reserves ordinary reads',
    )
    this._p_current(actor)
  }
  read(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readImpl(this, actor, draft)
  }
  /** Bounded66510 prefix only. A real overweight Source item is an ordinary
   * rejection. Fitting/equal-capacity items still require the unimplemented
   * complexity/grid/goal owner. This never grants a pickup or chosen cell. */
  readPickupCarryRejection(actor: AuthorityEntity, item: ItemEntity, draft: ScriptTransactionDraft) {
    return _readPickupCarryRejectionImpl(this, actor, item, draft)
  }
  /** The actual66510 checker runs INSIDE this scope; returning a host factory
   * cannot retain a live read permission. Effects occur only after it returns. */
  withPickupCarryInputs<T>(
    actor: AuthorityEntity,
    item: ItemEntity,
    draft: ScriptTransactionDraft,
    body: (ports: AuthorityOriginalNpcPickupCarryPorts) => T,
  ): T {
    check(typeof body === 'function', 'synchronous NPC carrying checker required')
    return this._p_pickupCarryScope(actor, item, draft, ports => body(ports))
  }
  _p_pickupCarryScope<T>(actor: AuthorityEntity, item: ItemEntity, draft: ScriptTransactionDraft, body: (ports: AuthorityOriginalNpcPickupCarryPorts, path: string, type: 'Food' | 'Generic' | 'Written') => T) {
    return __p_pickupCarryScopeImpl(this, actor, item, draft, body)
  }
  bindDestruction(owner: AuthorityOriginalNpcDestruction, world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) {
    return _bindDestructionImpl(this, owner, world, actor)
  }
  readDestructionTurn(owner: AuthorityOriginalNpcDestruction, world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readDestructionTurnImpl(this, owner, world, actor, draft)
  }
  readTurn(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readTurnImpl(this, actor, draft)
  }
  readRun(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readRunImpl(this, actor, draft)
  }
  /** Only the exact BEFORE side of a genuine prepared same-epoch Source
   * registration. This reads current facts again; it grants no ordinary read,
   * installed/restore phase, cached verdict or mutation permission. */
  readTurnRegistration(actor: AuthorityEntity, generation: AuthorityOriginalSourceRestoreGeneration) {
    return _readTurnRegistrationImpl(this, actor, generation)
  }
  /** Only the exact BEFORE side of a genuine prepared same-registry item
   * Flags receipt for this retained draft. The sealed candidate authenticates
   * that association even after the active Script draft has been revoked. */
  readTurnItemFlags(actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readTurnItemFlagsImpl(this, actor, draft)
  }
  /** Full current Motion facts while the exact retained item candidate owns
   * this Input reservation. Phase comes only from private binding/candidate
   * state; no draft API, cached reading or ordinary-read permission escapes. */
  readMotionItemFlags(actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readMotionItemFlagsImpl(this, actor, draft)
  }
  /** Prepare only from the exact engine-authenticated sealed item candidate.
   * Call after References preparation; apply after physical item and Reference
   * writes. Pure Source offsets remain separate from these reserved Input reads. */
  prepareItemFlagsBinding(context: AuthorityOriginalNpcMotionItemFlagsContext) {
    return _prepareItemFlagsBindingImpl(this, context)
  }
  // Escaping receipt closures are created outside preparation's lexical scope:
  // they must retain only the weak owner and opaque token, never context/world.
  static _p_itemFlagsReceipt(
    owner: WeakRef<AuthorityOriginalNpcMotionInputs>,
    token: object,
  ): PreparedAuthorityOriginalNpcMotionItemFlags {
    const step = (
      operation:
        | 'preflightApply'
        | 'apply'
        | 'preflightRollback'
        | 'rollback'
        | 'rollbackComplete'
        | 'publish'
        | 'discard',
    ) => {
      const value = owner.deref()
      check(value, 'NPC input owner expired')
      value._p_stepItemFlags(token, operation)
    }
    return Object.freeze({
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      rollbackComplete: () => step('rollbackComplete'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  _p_reviewItemFlags(work: ItemFlagsBinding, phase: 'before' | 'installed' | 'publication' | 'rollback-complete') {
    return __p_reviewItemFlagsImpl(this, work, phase)
  }
  _p_stepItemFlags(token: object, operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard') {
    return __p_stepItemFlagsImpl(this, token, operation)
  }
  prepareRegistrationBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    ownershipFlags?: OwnershipTerrainFlags,
  ): PreparedAuthorityOriginalSourceBinding {
    return this._p_prepareBinding(generation, target, 'registration', ownershipFlags)
  }
  prepareRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    ownershipFlags?: OwnershipTerrainFlags,
    equipmentFlags?: OriginalSocialNpcEquipmentInputRestore,
    agendaFlags?: OriginalSocialNpcAgendaInputRestore,
  ): PreparedAuthorityOriginalSourceBinding {
    return this._p_prepareBinding(generation, target, 'restore', ownershipFlags, equipmentFlags, agendaFlags)
  }
  _p_prepareBinding(generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity, mode: 'registration' | 'restore', ownershipFlags?: OwnershipTerrainFlags, equipmentFlags?: OriginalSocialNpcEquipmentInputRestore, agendaFlags?: OriginalSocialNpcAgendaInputRestore) {
    return __p_prepareBindingImpl(this, generation, target, mode, ownershipFlags, equipmentFlags, agendaFlags)
  }
  _p_step(token: object, operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard') {
    return __p_stepImpl(this, token, operation)
  }
  assertCanDispose() {
    return _assertCanDisposeImpl(this)
  }
  dispose() {
    return _disposeImpl(this)
  }
}
export const read = AuthorityOriginalNpcMotionInputs.prototype.read
export function readAuthorityOriginalNpcMotionInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalNpcMotionInputReading {
  check(owners.has(owner), 'genuine NPC input owner required')
  return read.call(owner, actor, draft)
}

export const pickupCarryRead = AuthorityOriginalNpcMotionInputs.prototype.readPickupCarryRejection
/** Genuine Input/Ownership prefix only: no DTO, raw weight or copied profile is authority. */
export function readAuthorityOriginalNpcPickupCarryRejection(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
): 1 {
  check(owners.has(owner), 'genuine NPC input owner required')
  return pickupCarryRead.call(owner, actor, item, draft)
}
export const pickupCarryScopeRead = AuthorityOriginalNpcMotionInputs.prototype.withPickupCarryInputs
/** The synchronous checker consumes all carrying ports here. The result is
 * metadata only; the real insertion/transfer owner remains responsible. */
export function withAuthorityOriginalNpcPickupCarryInputs<T>(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
  body: (ports: AuthorityOriginalNpcPickupCarryPorts) => T,
): T {
  check(owners.has(owner), 'genuine NPC input owner required')
  return inputEquipmentApply(pickupCarryScopeRead, owner, [actor, item, draft, body]) as T
}

export const runRead = AuthorityOriginalNpcMotionInputs.prototype.readRun
export function readAuthorityOriginalNpcRunInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalNpcRunInputReading {
  check(owners.has(owner), 'genuine NPC input owner required')
  return runRead.call(owner, actor, draft)
}
export const readTurn = AuthorityOriginalNpcMotionInputs.prototype.readTurn
export function readAuthorityOriginalNpcTurnInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalNpcTurnInputReading {
  check(owners.has(owner), 'genuine NPC input owner required')
  return readTurn.call(owner, actor, draft)
}

export const plannerBindings = AuthorityOriginalNpcMotionInputs.prototype.assertPlannerBindings
/** Captured genuine tuple/member check, not a replaceable provider callback. */
export function assertAuthorityOriginalNpcPlannerInputBindings(
  owner: AuthorityOriginalNpcMotionInputs,
  manager: Manager,
  map: AuthorityMap,
  player: ActorEntity,
  actor: AuthorityEntity,
  scripts: AuthorityScripts,
  resources: AuthorityResources,
  ownership: InventoryOwnership,
  catalog: OriginalSocialCatalog,
  groundSources: OriginalGroundSources,
  item?: ItemEntity,
): void {
  check(owners.has(owner), 'genuine NPC input owner required')
  plannerBindings.call(owner, manager, map, player, actor, scripts, resources, ownership, catalog, groundSources, item)
}

export const registrationTurnRead = AuthorityOriginalNpcMotionInputs.prototype.readTurnRegistration,
  registrationTurnApply = Reflect.apply
export function readAuthorityOriginalNpcTurnRegistrationInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  generation: AuthorityOriginalSourceRestoreGeneration,
): AuthorityOriginalNpcTurnInputReading {
  check(owners.has(owner), 'genuine NPC input owner required')
  return registrationTurnApply(registrationTurnRead, owner, [actor, generation])
}

export const itemFlagsTurnRead = AuthorityOriginalNpcMotionInputs.prototype.readTurnItemFlags,
  itemFlagsTurnApply = Reflect.apply
export function readAuthorityOriginalNpcTurnItemFlagsInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcTurnInputReading {
  check(owners.has(owner), 'genuine NPC input owner required')
  return itemFlagsTurnApply(itemFlagsTurnRead, owner, [actor, draft])
}

export const itemFlagsMotionRead = AuthorityOriginalNpcMotionInputs.prototype.readMotionItemFlags,
  itemFlagsMotionApply = Reflect.apply
export function readAuthorityOriginalNpcMotionItemFlagsInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcMotionInputReading | undefined {
  check(owners.has(owner), 'genuine NPC input owner required')
  return itemFlagsMotionApply(itemFlagsMotionRead, owner, [actor, draft])
}

export const npcInputDisposeHas = WeakSet.prototype.has,
  npcInputDisposeCheck = AuthorityOriginalNpcMotionInputs.prototype.assertCanDispose
export function assertAuthorityOriginalNpcMotionInputsCanDispose(owner: AuthorityOriginalNpcMotionInputs): void {
  npcInputDisposeCheck.call(owner)
}

export const equipmentInputEnroll = AuthorityOriginalNpcMotionInputs.prototype.enrollNpcEquipment,
  equipmentInputApply = Reflect.apply
export function enrollAuthorityOriginalNpcMotionEquipmentInputs(
  inputs: AuthorityOriginalNpcMotionInputs,
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
): void {
  equipmentInputApply(equipmentInputEnroll, inputs, [owner, expected])
}

export const agendaInputEnroll = AuthorityOriginalNpcMotionInputs.prototype.enrollNpcAgenda
export function enrollAuthorityOriginalNpcMotionAgendaInputs(
  inputs: AuthorityOriginalNpcMotionInputs,
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
): void {
  equipmentInputApply(agendaInputEnroll, inputs, [owner, expected])
}

export const destructionInputBind = AuthorityOriginalNpcMotionInputs.prototype.bindDestruction,
  destructionTurnRead = AuthorityOriginalNpcMotionInputs.prototype.readDestructionTurn
export function bindAuthorityNpcDestructionInputs(
  input: AuthorityOriginalNpcMotionInputs,
  ...args: Parameters<AuthorityOriginalNpcMotionInputs['bindDestruction']>
): void {
  check(owners.has(input), 'genuine NPC Input required')
  inputEquipmentApply(destructionInputBind, input, args)
}
export function readAuthorityNpcDestructionTurnInputs(
  input: AuthorityOriginalNpcMotionInputs,
  ...args: Parameters<AuthorityOriginalNpcMotionInputs['readDestructionTurn']>
) {
  check(owners.has(input), 'genuine NPC Input required')
  return inputEquipmentApply(destructionTurnRead, input, args) as AuthorityOriginalNpcTurnInputReading
}
