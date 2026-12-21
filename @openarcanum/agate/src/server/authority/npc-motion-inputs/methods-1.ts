// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityOriginalNpcAgenda from '../AuthorityOriginalNpcAgenda'
import type { AuthorityOriginalNpcAgendaExpected } from '../AuthorityOriginalNpcAgenda'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentExpected } from '../AuthorityOriginalNpcEquipment'
import type OriginalConversationState from '../OriginalConversationState'
import {
  readOriginalSocialNpcEquipmentFlags,
  readOriginalSocialNpcAgendaFlags,
  type OriginalSocialNpcEquipmentInputRestore,
  type OriginalSocialNpcEquipmentRestoreContext,
  type OriginalSocialNpcAgendaInputRestore,
  type OriginalSocialNpcAgendaRestoreContext,
} from '../OriginalConversationState'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapValues,
} from '../../../shared/entity/OwnedRegistryGeneration'
import Manager, { type EntityAllocationLease } from '../../../shared/entity/Manager'
import Entity from '../../../shared/entity/Entity'
import Prototype from '../../../shared/entity/Prototype'
import Flags from '../../../shared/Flags'
import GameMap from '../../../shared/map/GameMap'
import GameComponent from '../../../shared/serialize/GameComponent'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../../shared/scripting/ScriptEngine'
import type AuthorityOriginalNpcDestruction from '../AuthorityOriginalNpcDestruction'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import {
  assertAuthorityNpcDestructionInputBinding,
  readAuthorityNpcDestructionInputFlags,
  readAuthorityNpcDestructionInputProjection,
} from '../AuthorityOriginalNpcDestruction'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import { ATTRIBUTE_IDS } from '../../../shared/character/NeutralStats'
import { originalEncumbranceLevel } from '../../../shared/character/OriginalEncumbrance'
import { originalInventoryItemWeight, checkOriginalInventoryInsertion } from '../../trade/OriginalInventoryGrid'
import { entitySourceDocumentIdentity } from '../../../shared/entity/EntitySourceDocument'
import { originalCanonicalPrototypeSourceDocumentIdentity } from '../OriginalInventoryRecipePrototypes'
import type { RawEntityDocument } from '../../../shared/entity/EntityData'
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
} from '../AuthorityRawPlanningData'
import InventoryOwnership, {
  readInventoryNpcPickupNativeWeight,
  assertInventoryNpcPickupNativeMembership,
  assertInventoryOwnershipBindings,
  readSelectedOwnershipTerrainFlags,
  type InventoryNpcPickupSupplierReview,
  type OwnershipTerrainFlags,
  type OwnershipTerrainFlagTransition,
} from '../InventoryOwnership'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import AuthorityItemTransactions, {
  readAuthorityItemFinalCandidate,
  readAuthorityItemFinalCandidateOwnershipFlags,
  type AuthorityItemFinalCandidate,
} from '../AuthorityItemTransactions'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateMember,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
} from '../AuthorityRuntimeReferences'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from '../AuthorityResources'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  originalSocialIntCell,
  type OriginalSocialCatalog,
} from '../../dialogue/OriginalSocialCatalog'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesInitialManager,
  type OriginalGroundSources,
} from '../OriginalGroundSources'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import type { ActorEntity, AuthorityEntity, AuthorityMap, ItemEntity } from '../AuthorityTypes'
import AuthorityOriginalNpcMotionInputs from '../AuthorityOriginalNpcMotionInputs'
import {
  InputEquipmentMap,
  InputEquipmentWeakRef,
  agendaInputRestore,
  agendaView,
  allocation,
  allocationRow,
  assertDraft,
  capture,
  check,
  currentFlags,
  disposalOwners,
  documentIdentity,
  epoch,
  equipmentInputRestore,
  equipmentView,
  fail,
  handleFor,
  inputEquipmentApply,
  inputEquipmentDeref,
  inputEquipmentDescriptor,
  inputEquipmentFreeze,
  inputEquipmentHasOwn,
  inputEquipmentKeys,
  inputEquipmentMapClear,
  inputEquipmentMapEach,
  inputEquipmentMapGet,
  inputEquipmentMapHas,
  inputEquipmentMapSet,
  inputEquipmentMapSize,
  inputOwnedRegistryMetadata,
  inputPickupDefine,
  inputPickupSameValue,
  inputRegistryGet,
  itemView,
  knownWeight,
  mapGet,
  ownerView,
  owners,
  pickupBaseFlagNames,
  pickupCarryPortLease,
  pickupIdentityMethods,
  pickupItemFlagNames,
  pin,
  referenceIdentity,
  review,
  same,
  setHas,
  setSize,
  shape,
  validateOwnership,
  type Actor,
  type AgendaPhase,
  type AgendaRole,
  type AuthorityOriginalNpcMotionInputReading,
  type AuthorityOriginalNpcMotionItemFlagsContext,
  type AuthorityOriginalNpcPickupCarryPorts,
  type AuthorityOriginalNpcRunInputReading,
  type AuthorityOriginalNpcTurnInputReading,
  type EquipmentPhase,
  type EquipmentRole,
  type FlagRecipe,
  type FlagSnapshot,
  type FlagWitness,
  type Item,
  type ItemFlagsBinding,
  type PreparedAuthorityOriginalNpcMotionItemFlags,
  type Shape,
} from './support'
import {
  npcInputDisposeHas,
  read as _tailRead,
  readTurn as _tailReadTurn,
} from '../AuthorityOriginalNpcMotionInputs'

export function assertPlannerBindings(_self: AuthorityOriginalNpcMotionInputs, 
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
  const o = _self._p_scope()
  check(
    o.manager === manager &&
      o.map === map &&
      o.player === player &&
      o.scripts === scripts &&
      o.resources === resources &&
      o.ownership === ownership &&
      o.catalog === catalog &&
      o.groundSources === groundSources,
    'planner supplier tuple differs',
  )
  check(!_self._p_reading && !_self._p_transitioning, 'finish input callback transition before planner review')
  _self._p_current(actor)
  if (item) {
    const row = [..._self._p_items.values()].find(row => row.entity === item)
    check(row, 'planner item was not initially admitted')
    _self._p_item(row)
  }
  _self._p_current(actor)
}

export function enrollNpcEquipment(_self: AuthorityOriginalNpcMotionInputs, owner: AuthorityOriginalNpcEquipment, supplied: AuthorityOriginalNpcEquipmentExpected): void {
  const o = _self._p_scope()
  check(
    !_self._p_reading && !_self._p_binding && !_self._p_itemFlags && !_self._p_reservation && !_self._p_transitioning,
    'quiescent NPC inputs required for equipment enrollment',
  )
  check(
    supplied && typeof supplied === 'object' && !types.isProxy(supplied) && inputEquipmentKeys(supplied).length === 3,
    'exact equipment Input tuple required',
  )
  const read = (key: 'root' | 'actor' | 'metadata') => {
      const d = inputEquipmentDescriptor(supplied, key)
      check(d && inputEquipmentHasOwn(d, 'value'), 'equipment Input tuple must be DATA')
      return d.value
    },
    expected = inputEquipmentFreeze({
      root: read('root'),
      actor: read('actor'),
      metadata: read('metadata'),
    }) as AuthorityOriginalNpcEquipmentExpected,
    view = equipmentView(owner, expected),
    options = view.owners.options
  check(
    !inputEquipmentApply(inputEquipmentMapHas, _self._p_equipment, [expected.actor]) &&
      view.root.manager === o.manager &&
      view.root.map === o.map &&
      view.root.player === o.player &&
      view.root.scripts === o.scripts &&
      view.root.resources === o.resources &&
      view.root.ownership === o.ownership &&
      view.root.catalog === o.catalog &&
      view.root.sources === o.groundSources &&
      options.inputs === _self &&
      options.actor === expected.actor &&
      options.social === view.social,
    'foreign or duplicate equipment Input role',
  )
  _self._p_current(expected.actor)
  readOriginalSocialNpcEquipmentFlags(view.social, owner, expected)
  const next = new InputEquipmentMap<AuthorityEntity, EquipmentRole>()
  inputEquipmentApply(inputEquipmentMapEach, _self._p_equipment, [
    (value: EquipmentRole, key: AuthorityEntity) => inputEquipmentApply(inputEquipmentMapSet, next, [key, value]),
  ])
  inputEquipmentApply(inputEquipmentMapSet, next, [
    expected.actor,
    inputEquipmentFreeze({ owner: new InputEquipmentWeakRef(owner), social: view.social, expected }),
  ])
  _self._p_equipment = next
}

export function enrollNpcAgenda(_self: AuthorityOriginalNpcMotionInputs, owner: AuthorityOriginalNpcAgenda, supplied: AuthorityOriginalNpcAgendaExpected): void {
  const o = _self._p_scope()
  check(
    !_self._p_reading && !_self._p_binding && !_self._p_itemFlags && !_self._p_reservation && !_self._p_transitioning,
    'quiescent NPC inputs required for agenda enrollment',
  )
  check(
    supplied && typeof supplied === 'object' && !types.isProxy(supplied) && inputEquipmentKeys(supplied).length === 3,
    'exact agenda Input tuple required',
  )
  const read = (key: 'root' | 'actor' | 'metadata') => {
      const d = inputEquipmentDescriptor(supplied, key)
      check(d && inputEquipmentHasOwn(d, 'value'), 'agenda Input tuple must be DATA')
      return d.value
    },
    expected = inputEquipmentFreeze({
      root: read('root'),
      actor: read('actor'),
      metadata: read('metadata'),
    }) as AuthorityOriginalNpcAgendaExpected,
    view = agendaView(owner, expected),
    options = view.owners.options,
    equipment = inputEquipmentApply(inputEquipmentMapGet, _self._p_equipment, [expected.actor]) as
      | EquipmentRole
      | undefined
  check(
    !inputEquipmentApply(inputEquipmentMapHas, _self._p_agenda, [expected.actor]) &&
      view.actor === expected.actor &&
      view.metadata === expected.metadata &&
      equipment &&
      inputEquipmentApply(inputEquipmentDeref, equipment.owner, []) === view.equipment &&
      equipment.expected.root === expected.root &&
      equipment.expected.metadata === expected.metadata &&
      equipment.social === view.social &&
      view.root.manager === o.manager &&
      view.root.map === o.map &&
      view.root.player === o.player &&
      view.root.scripts === o.scripts &&
      view.root.resources === o.resources &&
      view.root.ownership === o.ownership &&
      view.root.catalog === o.catalog &&
      view.root.sources === o.groundSources &&
      options.inputs === _self &&
      options.actor === expected.actor &&
      options.social === view.social,
    'foreign or duplicate agenda Input role',
  )
  _self._p_current(expected.actor)
  readOriginalSocialNpcAgendaFlags(view.social, owner, expected)
  const closing = agendaView(owner, expected)
  check(
    closing.owners === view.owners &&
      closing.social === view.social &&
      closing.equipment === view.equipment &&
      closing.actorMetadata === view.actorMetadata,
    'agenda Input enrollment changed during providers',
  )
  const next = new InputEquipmentMap<AuthorityEntity, AgendaRole>()
  inputEquipmentApply(inputEquipmentMapEach, _self._p_agenda, [
    (value: AgendaRole, key: AuthorityEntity) => inputEquipmentApply(inputEquipmentMapSet, next, [key, value]),
  ])
  inputEquipmentApply(inputEquipmentMapSet, next, [
    expected.actor,
    inputEquipmentFreeze({ owner: new InputEquipmentWeakRef(owner), social: view.social, expected }),
  ])
  _self._p_agenda = next
}

export function _p_current(_self: AuthorityOriginalNpcMotionInputs, actor: AuthorityEntity, expectedEpoch = _self._p_epoch): Actor {
  const o = _self._p_scope(),
    row = _self._p_actor(actor)
  review(_self._p_shape)
  check(
    (inputOwnedRegistryMetadata(o.manager.entities) || o.manager.entities.get === mapGet) &&
      o.manager.prototypes.get === mapGet,
    'native registry lookup changed',
  )
  for (const lease of _self._p_shape.leases) check(lease.isCurrent(), 'selected source allocation expired')
  check(
    inputRegistryGet(o.manager.entities, row.id) === actor &&
      actor.id === row.id &&
      actor.sourcePath === row.path &&
      actor.map === o.map &&
      o.player.map === o.map &&
      o.map.entityManager === o.manager &&
      epoch(o.resources) === expectedEpoch,
    'selected source allocation/world/Resource epoch changed',
  )
  _self._p_semanticFlags()
  review(_self._p_shape)
  return row
}

export function _p_reviewFlags(_self: AuthorityOriginalNpcMotionInputs, 
  equipmentPhase?: EquipmentPhase,
  agendaPhase?: AgendaPhase,
  snapshot?: { rows: FlagWitness[]; off: FlagSnapshot['off'][number][] },
): void {
  const read = (recipe: FlagRecipe): Set<string> => {
    const value = currentFlags(recipe)
    if (snapshot) snapshot.rows.push({ recipe, value })
    return value
  }
  for (const recipe of _self._p_flags)
    check(setSize.call(read(recipe)) === 0, 'ordinary NPC/controlled Spell/Critter flags must remain empty')
  for (const [actor, recipe] of _self._p_baseFlags) {
    const flags = read(recipe),
      descriptor = Object.getOwnPropertyDescriptor(actor, 'scriptOff')
    check(!descriptor || Object.hasOwn(descriptor, 'value'), 'source NPC Off state must be DATA')
    const role = _self._p_lifetimes.get(actor),
      owner = role?.owner.deref()
    if (role) {
      check(owner && role.world.deref(), 'Source NPC lifetime role expired')
      const value = readAuthorityNpcDestructionInputFlags(owner, _self, actor)
      check(
        setHas.call(flags, 'Destroyed') === value.destroyed &&
          (descriptor?.value ?? setHas.call(flags, 'Off')) === value.off,
        'Source NPC lifetime flags differ',
      )
    } else
      check(
        !descriptor?.value && !setHas.call(flags, 'Off') && !setHas.call(flags, 'Destroyed'),
        'source NPC is off or destroyed',
      )
    if (snapshot) snapshot.off.push({ actor, descriptor })
  }
  for (let index = 0; index < _self._p_npcFlags.length; index++) {
    const recipe = _self._p_npcFlags[index]!,
      flags = read(recipe),
      actor = _self._p_actors[index]!.entity,
      role = inputEquipmentApply(inputEquipmentMapGet, _self._p_equipment, [actor]) as EquipmentRole | undefined
    if (!role) {
      check(
        setSize.call(flags) === 2 && setHas.call(flags, 'WaypointsDay') && setHas.call(flags, 'CheckWield'),
        'NPC66 flags changed',
      )
      continue
    }
    const owner = inputEquipmentApply(inputEquipmentDeref, role.owner, []) as
      | AuthorityOriginalNpcEquipment
      | undefined
    check(owner, 'equipment Input owner expired')
    let restoring: Parameters<typeof readOriginalSocialNpcEquipmentFlags>[3]
    if (equipmentPhase) {
      const c = equipmentPhase.flags
      check(c.owner === owner && c.root === role.expected.root, 'equipment Input restore owner differs')
      const context: OriginalSocialNpcEquipmentRestoreContext = {
        owner: c.owner,
        root: c.root,
        token: c.token,
        generation: equipmentPhase.generation,
        transaction: c.transaction,
      }
      restoring = { context, proof: c.proof, phase: equipmentPhase.phase }
    }
    const word = readOriginalSocialNpcEquipmentFlags(role.social, owner, role.expected, restoring).npcFlags,
      agenda = inputEquipmentApply(inputEquipmentMapGet, _self._p_agenda, [actor]) as AgendaRole | undefined
    if (agenda) {
      const agendaOwner = inputEquipmentApply(inputEquipmentDeref, agenda.owner, []) as
        | AuthorityOriginalNpcAgenda
        | undefined
      check(agendaOwner, 'agenda Input owner expired')
      let agendaRestoring: Parameters<typeof readOriginalSocialNpcAgendaFlags>[3]
      if (agendaPhase) {
        const c = agendaPhase.flags
        check(
          c.owner === agendaOwner &&
            c.root === agenda.expected.root &&
            equipmentPhase &&
            c.proof === equipmentPhase.flags.proof &&
            agendaPhase.generation === equipmentPhase.generation,
          'agenda Input restore owner or generation differs',
        )
        const context: OriginalSocialNpcAgendaRestoreContext = {
          owner: c.owner,
          root: c.root,
          token: c.token,
          generation: agendaPhase.generation,
          transaction: c.transaction,
        }
        agendaRestoring = { context, proof: c.proof, phase: agendaPhase.phase }
      }
      check(
        agenda.social === role.social &&
          agenda.expected.root === role.expected.root &&
          agenda.expected.metadata === role.expected.metadata &&
          readOriginalSocialNpcAgendaFlags(agenda.social, agendaOwner, agenda.expected, agendaRestoring).npcFlags ===
            word,
        'agenda and equipment Input flag words differ',
      )
    }
    const count = 1 + (word & 64 ? 1 : 0) + (word & 128 ? 1 : 0) + (agenda && word & 512 ? 1 : 0)
    check(
      currentFlags(recipe) === flags &&
        setSize.call(flags) === count &&
        setHas.call(flags, 'WaypointsDay') &&
        setHas.call(flags, 'CheckWield') === !!(word & 64) &&
        setHas.call(flags, 'CheckWeapon') === !!(word & 128) &&
        setHas.call(flags, 'WaypointsBed') === !!(agenda && word & 512),
      'genuine enrolled NPC flag projection changed',
    )
  }
}

export function _p_itemState(_self: AuthorityOriginalNpcMotionInputs, item: Item, registry: ReadonlyMap<string, Entity>): FlagWitness {
  const o = _self._p_scope()
  review(item.shape)
  check(
    (inputOwnedRegistryMetadata(o.manager.entities) || o.manager.entities.get === mapGet) &&
      o.manager.prototypes.get === mapGet,
    'native item registry lookup changed',
  )
  for (const lease of item.shape.leases) check(lease.isCurrent(), 'held source item allocation expired')
  check(
    inputRegistryGet(registry, item.id) === item.entity &&
      item.entity.id === item.id &&
      item.entity.sourcePath === item.path &&
      item.entity.map === o.map,
    'held source item allocation changed',
  )
  review(item.shape)
  return { recipe: item.flags, value: currentFlags(item.flags) }
}

export function _p_restoreItems(_self: AuthorityOriginalNpcMotionInputs, 
  proof: OwnershipTerrainFlags | undefined,
  registry: ReadonlyMap<string, Entity>,
): Readonly<{ items: Map<string, Item>; transitions: readonly OwnershipTerrainFlagTransition[] }> {
  const o = _self._p_scope(),
    items = new Map(_self._p_items),
    transitions: OwnershipTerrainFlagTransition[] = []
  for (const item of _self._p_items.values()) _self._p_itemState(item, registry)
  if (proof === undefined) return { items: _self._p_items, transitions }
  const view = readSelectedOwnershipTerrainFlags(
    proof,
    o.manager,
    registry,
    [..._self._p_items.values()].map(item => item.entity),
  )
  check(view.phase === 'before' && view.epoch === 0, 'fresh epoch0 NPC ownership Flags proof must precede apply')
  const rows = new Map(view.rows.map(row => [row.entity, row]))
  check(rows.size === view.rows.length, 'duplicate ownership Flags transition')
  // Cover every initially admitted item, including one now held by the PC:
  // returning it to this NPC later must not revive an obsolete Flags edge.
  for (const [id, item] of _self._p_items) {
    const row = rows.get(item.entity)
    if (!row) continue
    check(
      row.base === item.entity.base && row.before === item.flags.object,
      'ownership Flags transition does not match captured source item',
    )
    const next = row.after
    check(next instanceof Flags && !types.isProxy(next), 'genuine owned replacement Flags required')
    const descriptor = Object.getOwnPropertyDescriptor(next, '_set')
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'replacement native Flags Set DATA required')
    const flags: FlagRecipe = { object: next, descriptor }
    currentFlags(flags)
    let replaced = 0
    const fields = item.shape.fields.map(edge => {
      if (edge.object !== row.base || edge.key !== 'flags') return edge
      check(
        !edge.descriptor || (Object.hasOwn(edge.descriptor, 'value') && edge.descriptor.writable),
        'captured writable source Flags DATA edge required',
      )
      replaced++
      // This is precisely prepareExactWrites' descriptor policy. Inherited
      // canonical/source edges stay pinned and are never recaptured.
      return {
        ...edge,
        descriptor: edge.descriptor
          ? { ...edge.descriptor, value: next }
          : { value: next, writable: true, configurable: true, enumerable: true },
      }
    })
    check(replaced === 1, 'exact captured source Base.flags edge required')
    const nodes = item.shape.nodes.filter(node => node.object !== item.flags.object)
    nodes.push({ object: next, prototype: Object.getPrototypeOf(next) })
    items.set(id, {
      ...item,
      shape: { fields, nodes, leases: item.shape.leases, canonical: item.shape.canonical },
      flags,
    })
    transitions.push(row)
  }
  return { items, transitions: Object.freeze(transitions) }
}

export function _p_inventory(_self: AuthorityOriginalNpcMotionInputs, 
  row: Actor,
  draft?: ScriptTransactionDraft,
  pickupOperands?: AuthorityRawPlanningData,
): Readonly<{
  weight: number
  signature: string
  leases: readonly EntityAllocationLease[]
  known: readonly Item[]
  flags: readonly FlagWitness[]
}> {
  const o = _self._p_scope(),
    owner = ownerView.call(o.ownership, row.path, draft),
    seen = new Set<string>(),
    slots = new Set<number>(),
    facts: unknown[] = [],
    leases: EntityAllocationLease[] = [],
    known: Item[] = [],
    flags: FlagWitness[] = []
  check(
    owner.entity === row.entity &&
      Number.isInteger(owner.inventoryIndex) &&
      owner.inventoryIndex === owner.entries.length &&
      owner.entries.length <= 1024,
    'complete native NPC inventory count/list required',
  )
  let weight = 0
  for (const entry of owner.entries) {
    check(
      typeof entry.id === 'string' &&
        !seen.has(entry.id) &&
        Number.isInteger(entry.slot) &&
        entry.slot >= 0 &&
        !slots.has(entry.slot),
      'unique current NPC inventory entries required',
    )
    seen.add(entry.id)
    slots.add(entry.slot)
    const view = itemView.call(o.ownership, entry.id, draft)
    check(
      view && !view.destroyed && view.parent === row.path && view.projectedInventory && view.map === o.map,
      'current native NPC parent/list differs',
    )
    if (pickupOperands) {
      const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(pickupOperands, value, key),
        base = field(view.entity, 'base'),
        part = field(view.entity, 'item')
      for (const key of ['manager', 'id', 'sourcePath', 'map'] as const) field(view.entity, key)
      for (const key of ['type', 'prototype'] as const) field(base, key)
      for (const key of ['weight', 'magicWeightAdj', 'parent', 'invLocation'] as const) field(part, key)
      readAuthorityRawPlanningFlags(pickupOperands, field(base, 'flags'), pickupBaseFlagNames)
      readAuthorityRawPlanningFlags(pickupOperands, field(part, 'flags'), pickupItemFlagNames)
      const ammo = field(view.entity, 'ammo')
      if (ammo && typeof ammo === 'object') field(ammo, 'quantity')
    }
    const source = _self._p_items.get(entry.id)
    let value: number
    if (source) {
      check(source.entity === view.entity, 'held source item replaced')
      flags.push(_self._p_item(source))
      known.push(source)
      value = source.weight
    } else value = knownWeight.call(o.ownership, view.entity)
    check(
      Number.isInteger(value) && value >= 0 && value <= 0x7fffffff && weight <= 0x7fffffff - value,
      'current NPC carrying weight exceeds reviewed signed32 profile',
    )
    leases.push(capture.call(o.manager, view.entity as unknown as Entity))
    weight += value
    facts.push([
      entry.id,
      entry.slot,
      view.entity.id,
      view.entity.sourcePath,
      view.entity.base.type,
      view.entity.base.prototype,
      view.invLocation,
      value,
    ])
  }
  return Object.freeze({
    weight,
    signature: JSON.stringify([owner.inventoryIndex, facts]),
    leases: Object.freeze(leases),
    known: Object.freeze(known),
    flags: Object.freeze(flags),
  })
}

export function _p_turnSnapshot(_self: AuthorityOriginalNpcMotionInputs, 
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  allowInactive = false,
): AuthorityOriginalNpcTurnInputReading {
  const row = _self._p_current(actor),
    o = _self._p_scope(),
    prefix = readAuthorityResourceRevision(o.resources),
    flags = _self._p_flagSnapshot()
  const lifetime = _self._p_lifetimes.get(actor)?.owner.deref()
  if (lifetime && !allowInactive) {
    const state = readAuthorityNpcDestructionInputFlags(lifetime, _self, actor)
    check(!state.off && !state.destroyed, 'current NPC is Off or destroyed')
  }
  if (draft && !allowInactive) check(!draft.objectIsOff(row.path), 'current draft NPC is Off')
  assertInventoryOwnershipBindings(o.ownership, o.map, o.player)
  check(readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map, 'Script owner world changed')
  _self._p_current(actor)
  const resource = readAuthorityResourceActor(o.resources, actor, draft)
  check(resource.profile === row.resource, 'NPC Resource profile changed')
  _self._p_current(actor)
  check(readAuthorityResourceRevision(o.resources) === prefix, 'NPC Resource provider changed during read')
  if (draft && !allowInactive) check(!draft.objectIsOff(row.path), 'current draft NPC became Off')
  review(_self._p_shape)
  _self._p_verifyFlags(flags)
  check(
    _self._p_options === o && readAuthorityResourceRevision(o.resources) === prefix,
    'input world changed before result',
  )
  return Object.freeze({
    profile: 'selected-source-npc17106-17262-turn-inputs-v1' as const,
    actorId: row.path,
    life: resource.life,
    hitPoints: resource.hitPoints,
    fatiguePoints: resource.fatiguePoints,
  })
}

export function _p_runSnapshot(_self: AuthorityOriginalNpcMotionInputs, actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOriginalNpcRunInputReading {
  const row = _self._p_actor(actor),
    value = _self._p_turnSnapshot(actor, draft)
  return Object.freeze({
    profile: 'selected-source-npc17106-17262-run-inputs-v1' as const,
    actorId: value.actorId,
    sourcePath: row.path,
    bodyType: row.body,
    life: value.life,
    hitPoints: value.hitPoints,
    fatiguePoints: value.fatiguePoints,
  })
}

export function _p_snapshot(_self: AuthorityOriginalNpcMotionInputs, 
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  pickupOperands?: AuthorityRawPlanningData,
): AuthorityOriginalNpcMotionInputReading {
  const row = _self._p_current(actor),
    o = _self._p_scope(),
    prefix = readAuthorityResourceRevision(o.resources),
    flags = _self._p_flagSnapshot()
  const lifetime = _self._p_lifetimes.get(actor)?.owner.deref()
  if (lifetime) {
    const state = readAuthorityNpcDestructionInputFlags(lifetime, _self, actor)
    check(!state.off && !state.destroyed, 'current NPC is Off or destroyed')
  }
  if (draft) check(!draft.objectIsOff(row.path), 'current draft NPC is Off')
  assertInventoryOwnershipBindings(o.ownership, o.map, o.player)
  check(readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map, 'Script owner world changed')
  validateOwnership.call(o.ownership)
  _self._p_current(actor)
  const resource = readAuthorityResourceActor(o.resources, actor, draft)
  check(resource.profile === row.resource, 'NPC Resource profile changed')
  const inventory = _self._p_inventory(row, draft, pickupOperands),
    again = _self._p_inventory(row, draft, pickupOperands)
  _self._p_current(actor)
  check(
    inventory.signature === again.signature && inventory.weight === again.weight,
    'NPC carrying candidate changed during read',
  )
  check(readAuthorityResourceRevision(o.resources) === prefix, 'NPC Resource provider changed during read')
  const strength = row.stats[0]!,
    dexterity = row.stats[1]!,
    capacity = strength * 500
  check(
    Number.isInteger(strength) &&
      strength >= 1 &&
      strength <= 24 &&
      Number.isInteger(dexterity) &&
      dexterity >= 1 &&
      dexterity <= 20 &&
      capacity <= 0x7fffffff,
    'reviewed ordinary NPC Strength/Dexterity required',
  )
  const speed = Math.max(1, Math.min(100, dexterity + (dexterity >= 20 ? 5 : 0)))
  // The resource revision is a genuine private callback-free tail. Captured
  // DATA descriptors are reread after lease/provider calls. No cached pass,
  // retained DTO, world scan fallback or immutable source HP assumption.
  if (draft) check(!draft.objectIsOff(row.path), 'current draft NPC became Off')
  for (const item of again.known) _self._p_item(item)
  for (const lease of again.leases) check(lease.isCurrent(), 'current carried item allocation changed after provider')
  for (const row of [...inventory.flags, ...again.flags])
    check(currentFlags(row.recipe) === row.value, 'held item flag Set changed during current read')
  review(_self._p_shape)
  _self._p_verifyFlags(flags)
  check(
    _self._p_options === o && readAuthorityResourceRevision(o.resources) === prefix,
    'input world changed before result',
  )
  return Object.freeze({
    profile: _self.profile,
    actorId: row.path,
    sourcePath: row.path,
    bodyType: row.body,
    strength,
    dexterity,
    speed,
    life: resource.life,
    hitPoints: resource.hitPoints,
    fatiguePoints: resource.fatiguePoints,
    weight: inventory.weight,
    capacity,
    encumbrance: originalEncumbranceLevel(inventory.weight, capacity),
  })
}

export function assertBindings(_self: AuthorityOriginalNpcMotionInputs, 
  manager: Manager,
  map: AuthorityMap,
  player: AuthorityEntity,
  actor: AuthorityEntity,
  scripts: AuthorityScripts,
  resources: AuthorityResources,
): void {
  const o = _self._p_scope()
  check(
    o.manager === manager &&
      o.map === map &&
      o.player === player &&
      o.scripts === scripts &&
      o.resources === resources,
    'foreign NPC input world',
  )
  _self._p_actor(actor)
}

export function read(_self: AuthorityOriginalNpcMotionInputs, actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOriginalNpcMotionInputReading {
  const o = _self._p_scope()
  check(
    !_self._p_binding && !_self._p_itemFlags && !_self._p_reservation && !_self._p_transitioning && !_self._p_reading,
    'NPC input read/binding is nonreentrant',
  )
  _self._p_reading = true
  try {
    if (draft) {
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => _self._p_snapshot(actor, draft))
    }
    return _self._p_snapshot(actor)
  } finally {
    _self._p_reading = false
  }
}

export function readPickupCarryRejection(_self: AuthorityOriginalNpcMotionInputs, actor: AuthorityEntity, item: ItemEntity, draft: ScriptTransactionDraft): 1 {
  return _self._p_pickupCarryScope<1>(actor, item, draft, (ports, path, type) => {
    const later = (): never => fail('reached66510 complexity/grid and full pickup goal owner is not implemented')
    const outcome = checkOriginalInventoryInsertion({
      itemId: path,
      itemType: type,
      holderType: 'Npc',
      keyRingPresent: later,
      readCurrentWeight: ports.readCurrentWeight,
      readIncomingWeight: ports.readIncomingWeight,
      readCarryCapacity: ports.readCarryCapacity,
      readMagicTechComplexity: later,
      readBackgroundId: later,
      findMatchingStack: later,
      readEntries: later,
      readIncomingFootprint: later,
    })
    check(outcome.code === 1, 'only an actual66510 overweight rejection may continue the agenda')
    return 1
  })
}

export function _p_pickupCarryScope<T>(_self: AuthorityOriginalNpcMotionInputs, 
  actor: AuthorityEntity,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
  body: (ports: AuthorityOriginalNpcPickupCarryPorts, path: string, type: 'Food' | 'Generic' | 'Written') => T,
): T {
  const o = _self._p_scope()
  check(
    !_self._p_binding && !_self._p_itemFlags && !_self._p_reservation && !_self._p_transitioning && !_self._p_reading,
    'NPC pickup input read/binding is nonreentrant',
  )
  check(typeof body === 'function', 'synchronous NPC carrying checker required')
  _self._p_actor(actor)
  assertDraft.call(o.scripts.engine, draft)
  _self._p_reading = true
  try {
    return draft.guard(() => {
      _self._p_current(actor)
      const recipe = createAuthorityRawPlanningData(),
        field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, object, key)
      let nativeReady = false
      const member = (): void => {
        if (nativeReady) assertInventoryNpcPickupNativeMembership(o.ownership, item)
      }
      // These closures add no provider shortcut. Each unknown supplier keeps
      // its own immediately fresh incoming DATA close, including on faults.
      const observed = <T>(body: () => T): T => {
        assertAuthorityRawPlanningData(recipe)
        member()
        let result: T | undefined,
          failed = false,
          fault: unknown
        try {
          result = body()
        } catch (error) {
          failed = true
          fault = error
        }
        let rawFailed = false,
          rawFault: unknown,
          memberFailed = false,
          memberFault: unknown
        try {
          assertAuthorityRawPlanningData(recipe)
        } catch (error) {
          rawFailed = true
          rawFault = error
        }
        try {
          member()
        } catch (error) {
          memberFailed = true
          memberFault = error
        }
        if (rawFailed || memberFailed) {
          const errors: unknown[] = [],
            append = (value: unknown) => {
              inputPickupDefine(errors, errors.length, {
                __proto__: null,
                value,
                writable: true,
                enumerable: true,
                configurable: true,
              } as PropertyDescriptor)
            }
          if (failed) append(fault)
          if (rawFailed) append(rawFault)
          if (memberFailed) append(memberFault)
          if (errors.length === 1) throw errors[0]
          throw new AggregateError(errors, 'NPC pickup input provider and independent DATA/membership closes failed')
        }
        if (failed) throw fault
        return result as T
      }
      const synchronous = <R>(supplier: () => R, detail: string): R => {
        // Close the actual supplier BEFORE an unknown then getter can run.
        const value = observed(supplier)
        if (
          value &&
          (typeof value === 'object' || typeof value === 'function') &&
          typeof observed(() => Reflect.get(value as object, 'then')) === 'function'
        ) {
          void Promise.resolve(value).catch(() => {})
          fail(detail)
        }
        return value
      }
      let result: T | undefined,
        failed = false,
        fault: unknown,
        lease: EntityAllocationLease | undefined
      // A port fault must close this frame before the OUTER Engine guard
      // poisons the draft. Otherwise its independent full Input close cannot
      // read the genuine draft candidate. Retain the first value, even undefined.
      let portFailed = false,
        portFault: unknown
      const recordPortFault = (error: unknown): void => {
        if (!portFailed) {
          portFailed = true
          portFault = error
        }
      }
      try {
        check(!types.isProxy(item) && item instanceof Entity, 'genuine incoming Source item allocation required')
        assertInventoryNpcPickupNativeMembership(o.ownership, item, recipe)
        nativeReady = true
        const path = field(item, 'sourcePath'),
          id = field(item, 'id'),
          base = field(item, 'base'),
          part = field(item, 'item'),
          registry = field(o.manager, 'entities'),
          mapId = field(o.map, 'id'),
          prototypes = field(o.manager, 'prototypes'),
          type = field(base, 'type'),
          prototypeId = field(base, 'prototype'),
          weight = field(part, 'weight'),
          adjustment = field(part, 'magicWeightAdj')
        check(
          field(item, 'manager') === o.manager &&
            field(item, 'map') === o.map &&
            typeof id === 'string' &&
            typeof path === 'string' &&
            inputRegistryGet(registry as ReadonlyMap<string, Entity>, id as string) === item &&
            (type === 'Food' || type === 'Generic' || type === 'Written'),
          'incoming item must be a current same-world ordinary Source allocation',
        )
        field(part, 'parent')
        field(part, 'invLocation')
        readAuthorityRawPlanningFlags(recipe, field(base, 'flags'), pickupBaseFlagNames)
        readAuthorityRawPlanningFlags(recipe, field(part, 'flags'), pickupItemFlagNames)
        // Original sources are genuine owner-bound metadata, not an arbitrary
        // returned DTO. Restrict this first prefix to actual initial MOB/PRO
        // rows with authenticated unchanged zero-adjustment weight metadata.
        observed(() => assertOriginalGroundSources(o.groundSources))
        const maps = readAuthorityRawPlanningArray(recipe, field(o.groundSources, 'maps'))
        let row: any = null
        for (let m = 0; m < maps.length; m++) {
          const map = maps[m]
          if (field(map, 'mapId') !== mapId) continue
          const proof = field(map, 'proof'),
            rows = readAuthorityRawPlanningArray(recipe, field(proof, 'objects'))
          for (let i = 0; i < rows.length; i++) {
            const candidate = rows[i]
            if (field(field(candidate, 'census'), 'relativePath') === path) {
              check(row === null, 'unique incoming source row required')
              row = candidate
            }
          }
        }
        check(row, 'incoming item requires its initial byte-backed Source row')
        const census = field(row, 'census'),
          effective = field(row, 'effectiveFields'),
          document = field(row, 'projectedDocument')
        check(
          field(census, 'type') === type &&
            field(census, 'prototypeId') === prototypeId &&
            field(effective, 'ITEM_WEIGHT') === weight &&
            field(effective, 'ITEM_MAGIC_WEIGHT_ADJ') === adjustment &&
            Number.isInteger(weight) &&
            typeof weight === 'number' &&
            weight >= 0 &&
            weight <= 0x7fffffff &&
            adjustment === 0,
          'incoming Source weight requires unchanged reviewed nonnegative zero-adjustment metadata',
        )
        const canonical = inputEquipmentApply(mapGet, prototypes, [String(prototypeId)]) as Entity | undefined,
          witness = observed(() => o.groundSources.prototypeDocument(mapId as string, prototypeId as number))
        check(canonical && witness, 'incoming canonical PRO source is missing')
        const expectedDocument = observed(() => entitySourceDocumentIdentity(document as RawEntityDocument)),
          prototypeDocument = field(witness, 'sourceDocumentIdentity')
        check(
          observed(() => documentIdentity.call(o.manager, item)) === expectedDocument &&
            observed(() => originalCanonicalPrototypeSourceDocumentIdentity(o.manager, canonical as Prototype)) ===
              prototypeDocument,
          'incoming loader MOB/PRO source document differs',
        )
        lease = observed(() => capture.call(o.manager, item))
        check(
          observed(() => lease!.isCurrent()),
          'incoming allocation expired',
        )
        const available = () => {
          const view = observed(() => itemView.call(o.ownership, path, draft))
          check(
            view &&
              view.entity === item &&
              !view.destroyed &&
              view.parent === null &&
              !view.projectedInventory &&
              view.map === o.map,
            'incoming item is not the actual available ground Ownership allocation',
          )
        }
        for (let i = 0; i < pickupIdentityMethods.length; i++) {
          const method = pickupIdentityMethods[i]!
          check(
            field(o.ownership, method.name) === method.value,
            'native Ownership identity dispatch changed: ' + method.name,
          )
        }
        field(o.ownership, 'nativeItemReview')
        field(o.ownership, 'nativeItemWeight')
        available()
        // Also witness the current physical owner/list/stats. The full Input
        // reader below captures every actually carried item's weight operands
        // during both original scans. Immediate closes after incoming review
        // therefore precede any later Source provider that could repair them.
        const critter = field(actor, 'critter'),
          inventory = readAuthorityRawPlanningArray(recipe, field(critter, 'inventory'))
        field(critter, 'inventoryIndex')
        readAuthorityRawPlanningRecord(recipe, field(critter, 'stats'))
        for (let i = 0; i < inventory.length; i++) {
          field(inventory[i], 'id')
          field(inventory[i], 'slot')
        }
        let live = true,
          phase = 0,
          executing = false
        const requireLive = (): void => check(live, 'NPC carrying ports are closed')
        const run = (expected: number, next: number, read: () => number): number => {
          requireLive()
          if (portFailed) throw portFault
          let started = false
          try {
            check(!executing && phase === expected, 'NPC carrying ports require Current then Incoming then Capacity')
            executing = true
            started = true
            const value = read()
            if (portFailed) throw portFault
            phase = next
            return value
          } catch (error) {
            recordPortFault(error)
            throw error
          } finally {
            if (started) executing = false
          }
        }
        const implementation: AuthorityOriginalNpcPickupCarryPorts = inputEquipmentFreeze({
          readCurrentWeight: () => run(0, 1, () => observed(() => _self._p_snapshot(actor, draft, recipe).weight)),
          readIncomingWeight: () =>
            run(1, 2, () => {
              const value = observed(() =>
                readInventoryNpcPickupNativeWeight(o.ownership, item, recipe, ports.review),
              )
              // This full independent current-inventory close is separate from
              // the later native capacity read. RAW checks run first so neither
              // its Source nor lease providers can repair the earlier mutation.
              observed(() => _self._p_snapshot(actor, draft, recipe))
              check(value === weight, 'incoming reviewed weight differs from authenticated Source operand')
              return value
            }),
          // Do not retain capacity from the earlier current-weight DTO across
          // the incoming weight provider: native66510 reads it AFTER that call.
          readCarryCapacity: () => run(2, 3, () => observed(() => _self._p_snapshot(actor, draft).capacity)),
          review: <R>(supplier: () => R): R => {
            requireLive()
            if (portFailed) throw portFault
            try {
              check(
                (executing || phase === 3) && typeof supplier === 'function',
                'NPC carrying metadata review requires its active ordered scope',
              )
              const value = synchronous(supplier, 'NPC carrying metadata supplier must finish synchronously')
              if (portFailed) throw portFault
              return value
            } catch (error) {
              recordPortFault(error)
              throw error
            }
          },
        })
        const portLease = pickupCarryPortLease(implementation),
          ports = portLease.ports
        try {
          result = synchronous(
            () => body(ports, path as string, type as 'Food' | 'Generic' | 'Written'),
            'NPC carrying checker must finish synchronously',
          )
          if (portFailed) throw portFault
          check(phase === 3, 'NPC carrying checker did not complete its ordered ports')
        } finally {
          live = false
          portLease.revoke()
        }
        available()
        check(
          observed(() => lease!.isCurrent()),
          'incoming allocation expired after carrying read',
        )
      } catch (error) {
        failed = true
        fault = error
      }
      let closing: unknown[] | undefined
      const append = (errors: unknown[], value: unknown): void => {
        inputPickupDefine(errors, errors.length, {
          __proto__: null,
          value,
          writable: true,
          enumerable: true,
          configurable: true,
        } as PropertyDescriptor)
      }
      const close = (body: () => void): void => {
        try {
          body()
        } catch (error) {
          if (!closing) closing = []
          append(closing, error)
        }
      }
      try {
        // Record an early RAW failure before any provider can repair it, but
        // ALWAYS attempt the original full Input close independently anyway.
        close(() => assertAuthorityRawPlanningData(recipe))
        close(member)
        close(() => {
          _self._p_snapshot(actor, draft)
        })
        close(() => assertAuthorityRawPlanningData(recipe))
        close(member)
        if (lease)
          close(() => {
            check(lease!.isCurrent(), 'incoming allocation expired at closing review')
          })
        close(() => check(_self._p_options === o, 'NPC pickup input world changed'))
        close(() => assertAuthorityRawPlanningData(recipe))
        close(member)
      } finally {
        disposeAuthorityRawPlanningData(recipe)
      }
      // A checker can catch a failed port and throw a different value. Keep
      // the first port fault first, but construct no error until ALL closes ran.
      if (portFailed && (!failed || !inputPickupSameValue(fault, portFault))) {
        const errors: unknown[] = []
        append(errors, portFault)
        if (failed) append(errors, fault)
        if (closing) for (let i = 0; i < closing.length; i++) append(errors, closing[i])
        throw new AggregateError(errors, 'NPC carrying first port fault and independent closing reviews failed')
      }
      if (closing) {
        if (failed) {
          const errors: unknown[] = []
          append(errors, fault)
          for (let i = 0; i < closing.length; i++) append(errors, closing[i])
          throw new AggregateError(errors, 'NPC pickup input operation and independent closing reviews failed')
        }
        if (closing.length === 1) throw closing[0]
        throw new AggregateError(closing, 'NPC pickup input independent closing reviews failed')
      }
      if (failed) throw fault
      return result!
    })
  } finally {
    _self._p_reading = false
  }
}

export function bindDestruction(_self: AuthorityOriginalNpcMotionInputs, 
  owner: AuthorityOriginalNpcDestruction,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): void {
  _self._p_scope()
  check(
    !_self._p_reading &&
      !_self._p_binding &&
      !_self._p_itemFlags &&
      !_self._p_reservation &&
      !_self._p_transitioning &&
      !_self._p_lifetimes.has(actor) &&
      _self._p_actors.some(row => row.entity === actor),
    'actual cold NPC Input lifetime member required',
  )
  assertAuthorityNpcDestructionInputBinding(owner, world, _self, actor)
  _self._p_lifetimes.set(actor, Object.freeze({ owner: new WeakRef(owner), world: new WeakRef(world) }))
  _self._p_semanticFlags()
}

export function readDestructionTurn(_self: AuthorityOriginalNpcMotionInputs, 
  owner: AuthorityOriginalNpcDestruction,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalNpcTurnInputReading {
  const o = _self._p_scope(),
    role = _self._p_lifetimes.get(actor)
  check(
    role?.owner.deref() === owner &&
      role.world.deref() === world &&
      !_self._p_reading &&
      !_self._p_binding &&
      !_self._p_itemFlags &&
      !_self._p_reservation &&
      !_self._p_transitioning,
    'actual retained NPC lifetime Input role required',
  )
  const projection = readAuthorityNpcDestructionInputProjection(owner, world, _self, actor, draft)
  check(projection, 'actual active, finalizing or retired lifetime projection required')
  const mode = projection.mode
  if (mode === 'active') {
    check(draft, 'actual active destruction draft required')
    assertDraft.call(o.scripts.engine, draft)
  }
  if (mode === 'finalizing') {
    check(draft, 'actual finalizing destruction draft required')
    assertScriptFinalizingDraft(o.scripts.engine, draft)
  }
  _self._p_reading = true
  try {
    return mode === 'active'
      ? draft!.guard(() => _self._p_turnSnapshot(actor, draft, true))
      : _self._p_turnSnapshot(actor, undefined, true)
  } finally {
    _self._p_reading = false
  }
}

export function readTurn(_self: AuthorityOriginalNpcMotionInputs, actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOriginalNpcTurnInputReading {
  const o = _self._p_scope()
  check(
    !_self._p_binding && !_self._p_itemFlags && !_self._p_reservation && !_self._p_transitioning && !_self._p_reading,
    'NPC input read/binding is nonreentrant',
  )
  _self._p_reading = true
  try {
    if (draft) {
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => _self._p_turnSnapshot(actor, draft))
    }
    return _self._p_turnSnapshot(actor)
  } finally {
    _self._p_reading = false
  }
}

export function readRun(_self: AuthorityOriginalNpcMotionInputs, actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOriginalNpcRunInputReading {
  const o = _self._p_scope()
  check(
    !_self._p_binding && !_self._p_itemFlags && !_self._p_reservation && !_self._p_transitioning && !_self._p_reading,
    'NPC input read/binding is nonreentrant',
  )
  _self._p_reading = true
  try {
    if (draft) {
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => _self._p_runSnapshot(actor, draft))
    }
    return _self._p_runSnapshot(actor)
  } finally {
    _self._p_reading = false
  }
}

export function readTurnRegistration(_self: AuthorityOriginalNpcMotionInputs, 
  actor: AuthorityEntity,
  generation: AuthorityOriginalSourceRestoreGeneration,
): AuthorityOriginalNpcTurnInputReading {
  const o = _self._p_scope(),
    binding = _self._p_binding
  check(
    binding &&
      binding.mode === 'registration' &&
      binding.generation === generation &&
      binding.phase === 'prepared' &&
      !binding.appliedOnce &&
      !_self._p_reading &&
      !_self._p_itemFlags &&
      !_self._p_reservation &&
      !_self._p_transitioning,
    'prepared exact registration turn read required',
  )
  const before = () => {
    check(
      _self._p_binding === binding &&
        binding.phase === 'prepared' &&
        !binding.appliedOnce &&
        _self._p_options === o &&
        binding.options === o &&
        _self._p_shape === binding.before &&
        _self._p_items === binding.beforeItems &&
        _self._p_epoch === binding.beforeEpoch,
      'registration turn read prefix changed',
    )
    const source = readAuthorityOriginalSourceRestore(generation, binding.expected, 'before')
    check(
      source.mode === 'registration' &&
        source.beforeResourceEpoch === binding.beforeEpoch &&
        source.resourceEpoch === binding.afterEpoch &&
        binding.beforeEpoch === binding.afterEpoch,
      'registration turn Source generation changed',
    )
  }
  _self._p_reading = true
  try {
    before()
    const prefix = readAuthorityResourceRevision(o.resources),
      flags = _self._p_flagSnapshot(),
      result = _self._p_turnSnapshot(actor)
    before()
    // The closing Source reader also reviews real providers. Close their
    // observations with the same Input DATA/flags and private Resource tail.
    for (const lease of _self._p_shape.leases)
      check(lease.isCurrent(), 'selected source allocation expired after registration review')
    review(_self._p_shape)
    _self._p_verifyFlags(flags)
    check(
      _self._p_binding === binding &&
        binding.phase === 'prepared' &&
        !binding.appliedOnce &&
        _self._p_options === o &&
        _self._p_shape === binding.before &&
        _self._p_items === binding.beforeItems &&
        _self._p_epoch === binding.beforeEpoch &&
        readAuthorityResourceRevision(o.resources) === prefix,
      'registration turn read changed before result',
    )
    return result
  } finally {
    _self._p_reading = false
  }
}

export function readTurnItemFlags(_self: AuthorityOriginalNpcMotionInputs, actor: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalNpcTurnInputReading {
  const o = _self._p_scope(),
    work = _self._p_itemFlags
  check(
    work &&
      work.context.draft === draft &&
      work.phase === 'prepared' &&
      !work.appliedOnce &&
      !_self._p_reading &&
      !_self._p_binding &&
      !_self._p_reservation &&
      !_self._p_transitioning,
    'prepared exact item Flags turn read required',
  )
  const before = () => {
    check(
      _self._p_itemFlags === work &&
        work.context.draft === draft &&
        work.phase === 'prepared' &&
        !work.appliedOnce &&
        _self._p_options === o &&
        work.options === o &&
        _self._p_items === work.beforeItems &&
        _self._p_epoch === work.resourceEpoch,
      'item Flags turn read prefix changed',
    )
    _self._p_reviewItemFlags(work, 'before')
  }
  _self._p_reading = true
  try {
    before()
    const prefix = readAuthorityResourceRevision(o.resources),
      flags = _self._p_flagSnapshot(),
      result = _self._p_turnSnapshot(actor)
    before()
    // The closing candidate/proof review invokes genuine providers. Close
    // those observations with current Input DATA, flags and Resource revision.
    for (const lease of _self._p_shape.leases)
      check(lease.isCurrent(), 'selected source allocation expired after item Flags review')
    review(_self._p_shape)
    _self._p_verifyFlags(flags)
    check(
      _self._p_itemFlags === work &&
        work.context.draft === draft &&
        work.phase === 'prepared' &&
        !work.appliedOnce &&
        _self._p_options === o &&
        _self._p_items === work.beforeItems &&
        _self._p_epoch === work.resourceEpoch &&
        readAuthorityResourceRevision(o.resources) === prefix,
      'item Flags turn read changed before result',
    )
    return result
  } finally {
    _self._p_reading = false
  }
}

export function readMotionItemFlags(_self: AuthorityOriginalNpcMotionInputs, 
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcMotionInputReading | undefined {
  const o = _self._p_scope(),
    work = _self._p_itemFlags
  if (!work) return undefined
  check(
    work.context.draft === draft && !_self._p_reading && !_self._p_binding && !_self._p_reservation && !_self._p_transitioning,
    'exact item Flags Motion draft/read required',
  )
  check(work.phase === 'prepared' || work.phase === 'applied', 'live item Flags Motion phase required')
  _self._p_reading = true
  try {
    const candidate = readAuthorityItemFinalCandidate(work.context.value, work.context.transactions),
      phase =
        work.phase === 'prepared' && !work.appliedOnce && candidate.phase === 'prepared'
          ? 'before'
          : work.phase === 'applied' && work.appliedOnce && candidate.phase === 'applied'
            ? 'installed'
            : work.phase === 'applied' && work.appliedOnce && candidate.phase === 'published'
              ? 'publication'
              : null
    check(phase, 'live item Flags Motion phase required')
    const ownerPhase = work.phase,
      candidatePhase = candidate.phase,
      items = ownerPhase === 'applied' ? work.afterItems : work.beforeItems,
      current = () => {
        check(
          _self._p_itemFlags === work &&
            work.context.draft === draft &&
            work.phase === ownerPhase &&
            _self._p_options === o &&
            work.options === o &&
            _self._p_items === items &&
            _self._p_epoch === work.resourceEpoch,
          'item Flags Motion read prefix changed',
        )
        const row = readAuthorityItemFinalCandidate(work.context.value, work.context.transactions)
        check(
          row.phase === candidatePhase && row.draft === draft && row.entityRegistry === work.context.registry,
          'item Flags Motion candidate changed',
        )
        _self._p_reviewItemFlags(work, phase)
      }
    current()
    const prefix = readAuthorityResourceRevision(o.resources),
      flags = _self._p_flagSnapshot(),
      result = _self._p_snapshot(actor)
    current()
    // Candidate/Reference/Ownership review can invoke genuine suppliers.
    // Close fresh carrying, Source DATA and private Resource observations.
    for (const lease of _self._p_shape.leases)
      check(lease.isCurrent(), 'selected source allocation expired after item Flags Motion review')
    review(_self._p_shape)
    _self._p_verifyFlags(flags)
    check(
      _self._p_itemFlags === work &&
        work.context.draft === draft &&
        work.phase === ownerPhase &&
        _self._p_options === o &&
        _self._p_items === items &&
        _self._p_epoch === work.resourceEpoch &&
        readAuthorityResourceRevision(o.resources) === prefix,
      'item Flags Motion read changed before result',
    )
    return result
  } finally {
    _self._p_reading = false
  }
}

export function prepareItemFlagsBinding(_self: AuthorityOriginalNpcMotionInputs, 
  context: AuthorityOriginalNpcMotionItemFlagsContext,
): PreparedAuthorityOriginalNpcMotionItemFlags | undefined {
  check(
    !_self._p_reading && !_self._p_binding && !_self._p_itemFlags && !_self._p_reservation && !_self._p_transitioning,
    'quiescent NPC inputs required for item Flags binding',
  )
  const keys = ['transactions', 'value', 'draft', 'references', 'allocations', 'registry'] as const,
    copy: Record<string, unknown> = {}
  check(
    context &&
      typeof context === 'object' &&
      !types.isProxy(context) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(context)) &&
      Reflect.ownKeys(context).length === keys.length,
    'exact item Flags context required',
  )
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(context, key)
    check(d && Object.hasOwn(d, 'value'), 'item Flags context requires own DATA')
    copy[key] = d.value
  }
  const c = Object.freeze(copy) as unknown as AuthorityOriginalNpcMotionItemFlagsContext,
    token = Object.freeze({})
  _self._p_reservation = token
  try {
    const o = _self._p_scope(),
      candidate = readAuthorityItemFinalCandidate(c.value, c.transactions)
    check(
      candidate.phase === 'prepared' &&
        candidate.draft === c.draft &&
        candidate.entityRegistry === c.registry &&
        c.registry === o.manager.entities,
      'fresh prepared same-registry item candidate required',
    )
    o.manager.assertStagedRegistration(candidate.registration)
    const proof = readAuthorityItemFinalCandidateOwnershipFlags(c.value, c.transactions, {
      draft: c.draft,
      engine: o.scripts.engine,
      ownership: o.ownership,
    })
    for (const row of _self._p_actors) _self._p_current(row.entity)
    const anchors = [o.player, ..._self._p_actors.map(row => row.entity)].map(actor => {
      const handle = handleFor.call(c.references, actor),
        live = handle && allocationRow.call(c.references, handle),
        next = readAuthorityRuntimeReferenceCandidateMember(
          c.allocations,
          c.references,
          o.manager,
          c.registry,
          actor,
          'before',
        )
      check(
        live?.actor === actor &&
          live.row.active &&
          next?.actor === actor &&
          next.row.active &&
          referenceIdentity(live) === referenceIdentity(next),
        'same-registry selected Reference continuity required',
      )
      return Object.freeze({ actor, identity: referenceIdentity(live) })
    })
    const state = _self._p_restoreItems(proof, c.registry)
    check(
      _self._p_reservation === token && !_self._p_binding && !_self._p_itemFlags && _self._p_options === o,
      'NPC item Flags preparation changed',
    )
    if (proof === undefined) return undefined // genuine finalized Ownership no-op
    const work: ItemFlagsBinding = {
      token,
      context: c,
      options: o,
      resourceEpoch: _self._p_epoch,
      beforeItems: _self._p_items,
      afterItems: state.items,
      ownershipFlags: proof,
      flagTransitions: state.transitions,
      anchors: Object.freeze(anchors),
      phase: 'prepared',
      appliedOnce: false,
    }
    _self._p_itemFlags = work
    try {
      _self._p_reviewItemFlags(work, 'before')
    } catch (error) {
      _self._p_itemFlags = null
      throw error
    }
  } finally {
    if (_self._p_reservation === token) _self._p_reservation = null
  }
  return AuthorityOriginalNpcMotionInputs._p_itemFlagsReceipt(new WeakRef(_self), token)
}

export function _p_reviewItemFlags(_self: AuthorityOriginalNpcMotionInputs, work: ItemFlagsBinding, phase: 'before' | 'installed' | 'publication' | 'rollback-complete'): void {
  const o = work.options,
    c = work.context,
    after = phase === 'installed' || phase === 'publication',
    items = after ? work.afterItems : work.beforeItems,
    prefix = readAuthorityResourceRevision(o.resources),
    flags = _self._p_flagSnapshot(),
    expected = { draft: c.draft, engine: o.scripts.engine, ownership: o.ownership }
  check(
    _self._p_options === o &&
      _self._p_itemFlags === work &&
      _self._p_items === (work.phase === 'applied' ? work.afterItems : work.beforeItems) &&
      _self._p_epoch === work.resourceEpoch &&
      epoch(o.resources) === work.resourceEpoch,
    'NPC item Flags private world/epoch changed',
  )
  check(c.registry === o.manager.entities, 'same-registry item Flags binding left its registry')
  check(
    readAuthorityItemFinalCandidateOwnershipFlags(c.value, c.transactions, expected) === work.ownershipFlags,
    'finalized item Flags association changed',
  )
  if (phase !== 'rollback-complete') {
    const candidate = readAuthorityItemFinalCandidate(c.value, c.transactions)
    check(
      candidate.draft === c.draft &&
        candidate.entityRegistry === c.registry &&
        (phase === 'before'
          ? candidate.phase === 'prepared'
          : phase === 'installed'
            ? candidate.phase === 'applied'
            : candidate.phase === 'applied' || candidate.phase === 'published'),
      'item candidate phase differs from Input binding',
    )
  }
  review(_self._p_shape)
  const witnesses = [...items.values()].map(item => _self._p_itemState(item, c.registry))
  for (const row of _self._p_actors) {
    _self._p_current(row.entity)
    check(
      readAuthorityResourceActor(o.resources, row.entity).profile === row.resource,
      'same-epoch NPC Resource profile changed',
    )
  }
  check(readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map, 'same-registry Source Script binding changed')
  for (const anchor of work.anchors) {
    // Upstream References revoke their candidate on rollback/publication.
    // At those terminal boundaries only genuine live allocation readers apply.
    const handle =
        phase === 'publication' || phase === 'rollback-complete' ? handleFor.call(c.references, anchor.actor) : null,
      row =
        phase === 'publication' || phase === 'rollback-complete'
          ? handle && allocationRow.call(c.references, handle)
          : readAuthorityRuntimeReferenceCandidateMember(
              c.allocations,
              c.references,
              o.manager,
              c.registry,
              anchor.actor,
              phase === 'before' ? 'before' : 'installed',
            )
    check(
      row?.actor === anchor.actor && row.row.active && referenceIdentity(row) === anchor.identity,
      'same-registry selected Reference allocation changed',
    )
  }
  const proof = readSelectedOwnershipTerrainFlags(
    work.ownershipFlags,
    o.manager,
    c.registry,
    [...items.values()].map(item => item.entity),
  )
  check(
    proof.phase === (after ? 'after' : 'before') &&
      (after
        ? proof.epoch === 1
        : phase === 'rollback-complete'
          ? proof.epoch === 2 || (!work.appliedOnce && proof.epoch === 0)
          : proof.epoch === 0),
    'same-registry ownership Flags phase/epoch differs',
  )
  for (const expected of work.flagTransitions) {
    const row = proof.rows.find(row => row.entity === expected.entity)
    check(
      row && row.base === expected.base && row.before === expected.before && row.after === expected.after,
      'same-registry ownership Flags transition changed',
    )
  }
  for (const item of items.values()) _self._p_itemState(item, c.registry)
  for (const witness of witnesses)
    check(currentFlags(witness.recipe) === witness.value, 'source item Flags Set changed during item binding review')
  review(_self._p_shape)
  _self._p_verifyFlags(flags)
  check(
    readAuthorityItemFinalCandidateOwnershipFlags(c.value, c.transactions, expected) === work.ownershipFlags &&
      _self._p_itemFlags === work &&
      _self._p_options === o &&
      c.registry === o.manager.entities &&
      readAuthorityResourceRevision(o.resources) === prefix,
    'NPC item Flags binding changed during phase review',
  )
}

export function _p_stepItemFlags(_self: AuthorityOriginalNpcMotionInputs, 
  token: object,
  operation:
    | 'preflightApply'
    | 'apply'
    | 'preflightRollback'
    | 'rollback'
    | 'rollbackComplete'
    | 'publish'
    | 'discard',
): void {
  check(!_self._p_reading && !_self._p_transitioning, 'NPC item Flags transition is nonreentrant')
  _self._p_transitioning = true
  try {
    const work = _self._p_itemFlags
    if (!work) {
      check(operation === 'discard' && _self._p_retired.has(token), 'NPC item Flags binding expired')
      return
    }
    check(work.token === token && _self._p_options === work.options, 'foreign NPC item Flags binding')
    const release = () => {
      _self._p_retired.add(token)
      _self._p_itemFlags = null
    }
    if (operation === 'preflightApply') {
      check(work.phase === 'prepared', 'NPC item Flags binding not prepared')
      _self._p_reviewItemFlags(work, 'before')
      return
    }
    if (operation === 'apply') {
      check(work.phase === 'prepared', 'NPC item Flags apply terminal')
      _self._p_reviewItemFlags(work, 'installed')
      _self._p_items = work.afterItems
      work.phase = 'applied'
      work.appliedOnce = true
      return
    }
    if (operation === 'preflightRollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'NPC item Flags undo terminal')
      if (work.phase === 'applied') _self._p_reviewItemFlags(work, 'installed')
      return
    }
    if (operation === 'rollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'NPC item Flags undo terminal')
      if (work.phase === 'applied') _self._p_reviewItemFlags(work, 'installed')
      _self._p_items = work.beforeItems
      work.phase = 'undone'
      return
    }
    if (operation === 'rollbackComplete') {
      check(work.phase === 'undone', 'outer NPC item rollback incomplete')
      _self._p_reviewItemFlags(work, 'rollback-complete')
      release()
      return
    }
    if (operation === 'publish') {
      check(work.phase === 'applied', 'unapplied NPC item Flags publication')
      try {
        _self._p_reviewItemFlags(work, 'publication')
      } finally {
        release()
      }
      return
    }
    if (work.phase === 'undone') return
    check(work.phase === 'prepared', 'finish NPC item Flags binding before discard')
    release()
  } finally {
    _self._p_transitioning = false
  }
}

export function _p_prepareBinding(_self: AuthorityOriginalNpcMotionInputs, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
  mode: 'registration' | 'restore',
  ownershipFlags?: OwnershipTerrainFlags,
  equipmentFlags?: OriginalSocialNpcEquipmentInputRestore,
  agendaFlags?: OriginalSocialNpcAgendaInputRestore,
): PreparedAuthorityOriginalSourceBinding {
  check(
    !_self._p_reading && !_self._p_binding && !_self._p_itemFlags && !_self._p_reservation && !_self._p_transitioning,
    'quiescent NPC inputs required for binding',
  )
  equipmentFlags = equipmentFlags === undefined ? undefined : equipmentInputRestore(equipmentFlags)
  agendaFlags = agendaFlags === undefined ? undefined : agendaInputRestore(agendaFlags)
  const token = Object.freeze({})
  _self._p_reservation = token
  try {
    for (const row of _self._p_actors) _self._p_current(row.entity)
    const o = _self._p_scope(),
      expected = {
        manager: o.manager,
        map: o.map,
        player: o.player,
        target,
        resources: o.resources,
        scripts: o.scripts,
      },
      r = readAuthorityOriginalSourceRestore(generation, expected, 'before')
    check(
      r.mode === mode &&
        r.beforeResourceEpoch === _self._p_epoch &&
        r.resourceEpoch === (mode === 'restore' ? String(Number(_self._p_epoch) + 1) : _self._p_epoch),
      'genuine exact NPC input generation required',
    )
    for (const row of _self._p_actors)
      check(
        readAuthorityResourceActor(o.resources, row.entity, undefined, r.preparedResources).profile === row.resource,
        'candidate NPC Resource profile changed',
      )
    if (mode === 'restore') {
      const enrolled = inputEquipmentApply(inputEquipmentMapSize, _self._p_equipment, []) > 0,
        agendaEnrolled = inputEquipmentApply(inputEquipmentMapSize, _self._p_agenda, []) > 0
      check(
        enrolled ? !!equipmentFlags : equipmentFlags === undefined,
        'equipment Input restore proof must match actual enrollment',
      )
      check(
        agendaEnrolled ? !!agendaFlags : agendaFlags === undefined,
        'agenda Input restore proof must match actual enrollment',
      )
      if (agendaFlags)
        check(
          equipmentFlags && agendaFlags.proof === equipmentFlags.proof && agendaFlags.root === equipmentFlags.root,
          'Source flag roles must restore the same Social writer and root',
        )
      if (equipmentFlags)
        _self._p_flagSnapshot(
          { flags: equipmentFlags, generation, phase: 'before' },
          agendaFlags ? { flags: agendaFlags, generation, phase: 'before' } : undefined,
        )
    } else check(!equipmentFlags && !agendaFlags, 'runtime Source Input registration cannot borrow a restore proof')
    const itemState = _self._p_restoreItems(ownershipFlags, r.beforeRegistry)
    const after: Shape = {
      fields: _self._p_shape.fields
        .filter(row => row.object !== r.beforeRegistry)
        .map(row =>
          row.object === o.manager && row.key === 'entities'
            ? row.ownedRegistry
              ? { ...row, ownedRegistry: r.registry }
              : { ...row, descriptor: { ...row.descriptor, value: r.registry } }
            : row,
        ),
      nodes: _self._p_shape.nodes.filter(row => row.object !== r.beforeRegistry),
      leases: _self._p_shape.leases,
      canonical: _self._p_shape.canonical,
    }
    check(
      after.fields.some(
        row =>
          row.object === o.manager &&
          row.key === 'entities' &&
          (row.ownedRegistry === r.registry || row.descriptor?.value === r.registry),
      ) && Object.getPrototypeOf(r.registry) === Object.getPrototypeOf(r.beforeRegistry),
      'same NPC registry DATA structure required',
    )
    pin(after, r.registry, 'get')
    check(inputOwnedRegistryMetadata(r.registry) || r.registry.get === mapGet, 'native new registry lookup required')
    check(
      _self._p_reservation === token && !_self._p_binding && _self._p_options === o,
      'NPC binding changed during preparation',
    )
    _self._p_binding = {
      token,
      generation,
      expected,
      options: o,
      before: _self._p_shape,
      after,
      mode,
      beforeEpoch: _self._p_epoch,
      afterEpoch: r.resourceEpoch,
      beforeItems: _self._p_items,
      afterItems: itemState.items,
      ownershipFlags,
      flagTransitions: itemState.transitions,
      equipmentFlags,
      agendaFlags,
      phase: 'prepared',
      appliedOnce: false,
    }
  } finally {
    if (_self._p_reservation === token) _self._p_reservation = null
  }
  const owner = new WeakRef(_self),
    step = (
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
      value._p_step(token, operation)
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

export function _p_step(_self: AuthorityOriginalNpcMotionInputs, 
  token: object,
  operation:
    | 'preflightApply'
    | 'apply'
    | 'preflightRollback'
    | 'rollback'
    | 'rollbackComplete'
    | 'publish'
    | 'discard',
): void {
  check(!_self._p_reading && !_self._p_transitioning, 'NPC binding transition is nonreentrant')
  _self._p_transitioning = true
  try {
    const work = _self._p_binding
    if (!work) {
      check(operation === 'discard' && _self._p_retired.has(token), 'NPC binding expired')
      return
    }
    check(work.token === token && _self._p_options === work.options, 'foreign NPC input binding')
    const reviewPhase = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
        const r = readAuthorityOriginalSourceRestore(work.generation, work.expected, phase),
          after = phase === 'installed' || phase === 'publication',
          s = after ? work.after : work.before,
          prefix = readAuthorityResourceRevision(work.options.resources),
          equipmentPhase = work.equipmentFlags
            ? { flags: work.equipmentFlags, generation: work.generation, phase }
            : undefined,
          agendaPhase = work.agendaFlags
            ? { flags: work.agendaFlags, generation: work.generation, phase }
            : undefined,
          flags = _self._p_flagSnapshot(equipmentPhase, agendaPhase)
        check(
          r.mode === work.mode &&
            r.beforeResourceEpoch === work.beforeEpoch &&
            r.resourceEpoch === work.afterEpoch &&
            _self._p_epoch === (work.phase === 'applied' ? work.afterEpoch : work.beforeEpoch),
          'NPC input generation changed',
        )
        check(
          _self._p_items === (work.phase === 'applied' ? work.afterItems : work.beforeItems),
          'NPC private item generation changed',
        )
        review(s)
        const items = after ? work.afterItems : work.beforeItems,
          registry = after ? r.registry : r.beforeRegistry,
          itemFlags = [...items.values()].map(item => _self._p_itemState(item, registry))
        if (work.ownershipFlags) {
          const view = readSelectedOwnershipTerrainFlags(
            work.ownershipFlags,
            work.options.manager,
            registry,
            [...items.values()].map(item => item.entity),
          )
          check(
            view.phase === (after ? 'after' : 'before') &&
              (after
                ? view.epoch === 1
                : phase === 'rollback-complete'
                  ? view.epoch === 2 || (!work.appliedOnce && view.epoch === 0)
                  : view.epoch === 0),
            'NPC ownership Flags phase/epoch differs',
          )
          for (const expected of work.flagTransitions) {
            const row = view.rows.find(row => row.entity === expected.entity)
            check(
              row && row.base === expected.base && row.before === expected.before && row.after === expected.after,
              'NPC ownership Flags proof changed',
            )
          }
        }
        for (const lease of s.leases) check(lease.isCurrent(), 'NPC binding allocation expired')
        for (const row of _self._p_actors) {
          check(
            inputRegistryGet(after ? r.registry : r.beforeRegistry, row.id) === row.entity,
            'NPC registry generation lost selected actor',
          )
          if (phase === 'before' || phase === 'installed')
            check(
              readAuthorityResourceActor(work.options.resources, row.entity, undefined, r.preparedResources)
                .profile === row.resource,
              'NPC generation Resource changed',
            )
        }
        for (const item of items.values()) _self._p_itemState(item, registry)
        for (const row of itemFlags)
          check(currentFlags(row.recipe) === row.value, 'source item Flags Set changed during binding review')
        review(s)
        _self._p_verifyFlags(flags, equipmentPhase, agendaPhase)
        check(
          epoch(work.options.resources) === (after ? work.afterEpoch : work.beforeEpoch) &&
            readAuthorityResourceRevision(work.options.resources) === prefix &&
            _self._p_binding === work &&
            _self._p_options === work.options,
          'NPC binding changed during phase review',
        )
      },
      release = () => {
        _self._p_retired.add(token)
        _self._p_binding = null
      }
    if (operation === 'preflightApply') {
      check(work.phase === 'prepared', 'NPC binding not prepared')
      reviewPhase('before')
      return
    }
    if (operation === 'apply') {
      check(work.phase === 'prepared', 'NPC binding apply terminal')
      reviewPhase('installed')
      _self._p_shape = work.after
      _self._p_items = work.afterItems
      _self._p_epoch = work.afterEpoch
      work.phase = 'applied'
      work.appliedOnce = true
      return
    }
    if (operation === 'preflightRollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'NPC binding undo terminal')
      if (work.phase === 'applied') reviewPhase('installed')
      return
    }
    if (operation === 'rollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'NPC binding undo terminal')
      if (work.phase === 'applied') reviewPhase('installed')
      _self._p_shape = work.before
      _self._p_items = work.beforeItems
      _self._p_epoch = work.beforeEpoch
      work.phase = 'undone'
      return
    }
    if (operation === 'rollbackComplete') {
      check(work.phase === 'undone', 'outer NPC rollback incomplete')
      reviewPhase('rollback-complete')
      release()
      return
    }
    if (operation === 'publish') {
      check(work.phase === 'applied', 'unapplied NPC binding publication')
      try {
        reviewPhase('publication')
      } finally {
        release()
      }
      return
    }
    if (work.phase === 'undone') return
    check(work.phase === 'prepared', 'finish NPC input binding before discard')
    release()
  } finally {
    _self._p_transitioning = false
  }
}

export function assertCanDispose(_self: AuthorityOriginalNpcMotionInputs): void {
  check(
    npcInputDisposeHas.call(disposalOwners, _self) &&
      (npcInputDisposeHas.call(owners, _self) || _self._p_disposed) &&
      !_self._p_reading &&
      !_self._p_binding &&
      !_self._p_itemFlags &&
      !_self._p_reservation &&
      !_self._p_transitioning,
    'finish NPC input reads/bindings before disposal',
  )
}

export function dispose(_self: AuthorityOriginalNpcMotionInputs): void {
  check(
    !_self._p_reading && !_self._p_binding && !_self._p_itemFlags && !_self._p_reservation && !_self._p_transitioning,
    'finish NPC input reads/bindings before disposal',
  )
  owners.delete(_self)
  _self._p_options = null
  _self._p_actors = []
  _self._p_items.clear()
  _self._p_flags = []
  _self._p_baseFlags.clear()
  _self._p_lifetimes.clear()
  _self._p_npcFlags = []
  inputEquipmentApply(inputEquipmentMapClear, _self._p_equipment, [])
  inputEquipmentApply(inputEquipmentMapClear, _self._p_agenda, [])
  _self._p_shape = shape()
  _self._p_disposed = true
}
