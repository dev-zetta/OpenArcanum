// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
const plannerOwnedRegistry = readOwnedRegistryGenerationMetadata,
  plannerOwnedGet = registryMapGet,
  plannerOwnedValues = registryMapValues
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import Prototype from '../../shared/entity/Prototype'
import type Entity from '../../shared/entity/Entity'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ActorEntity, AuthorityEntity, AuthorityMap, ItemEntity } from './AuthorityTypes'
import AuthorityScripts from './AuthorityScripts'
import AuthorityResources, {
  readAuthorityResourceRevision,
  readAuthorityResourceSourceNpcResistanceSource,
} from './AuthorityResources'
import InventoryOwnership from './InventoryOwnership'
import AuthorityOriginalNpcMotionInputs, {
  readAuthorityOriginalNpcMotionInputs,
  assertAuthorityOriginalNpcPlannerInputBindings,
} from './AuthorityOriginalNpcMotionInputs'
import { assertOriginalGroundSources, type OriginalGroundSources } from './OriginalGroundSources'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import { originalObjectTypeId } from '@openarcanum/original-formats/maps/OriginalObjectType'
import { originalDamageResistance } from '../combat/OriginalDamageResistance'
import { originalItemAdjustedMagicValue } from '../combat/OriginalArmorClass'
import { foldOriginalResourceEffects } from '../../shared/character/OriginalCritterResources'

export interface AuthorityOriginalNpcPlannerInputOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: ActorEntity
  readonly actor: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly ownership: InventoryOwnership
  readonly inputs: AuthorityOriginalNpcMotionInputs
  readonly catalog: OriginalSocialCatalog
  readonly groundSources: OriginalGroundSources
}
export interface AuthorityOriginalNpcPlannerInputReading {
  readonly profile: 'selected-source-lukan17106-planner-fire-v1' | 'source-reviewed-npc-planner-fire-v1'
  readonly actorId: string
  readonly sourcePath: string
  readonly strength: number
  readonly fireResistance: number
  /** Exact425BF0 predicate. This is no collision/path/goal permission. */
  readonly avoidFire: boolean
  /** FIRST native invLocation match for each1000..1008 slot, before type filtering. */
  readonly equipment: readonly { readonly slot: number; readonly itemId: string | null; readonly type: string | null }[]
}
interface Edge {
  readonly object: object
  readonly key: PropertyKey
  readonly descriptor: PropertyDescriptor | undefined
}
interface Shape {
  readonly edges: Edge[]
  readonly nodes: readonly [object, object | null][]
}
interface Pending {
  readonly token: object
  readonly draft: ScriptTransactionDraft
  readonly signature: string
  phase: 'prepared' | 'applied' | 'closed'
}
interface Armor {
  readonly entity: ItemEntity
  readonly path: string
  readonly fire: number
  readonly magic: number
  readonly shape: Shape
}
const owners = new WeakSet<object>(),
  disposalOwners = new WeakSet<object>(),
  assertDraft = ScriptEngine.prototype.assertDraft,
  capture = Manager.prototype.captureEntityAllocation,
  structureTarget = Prototype.componentStructureTarget,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  validateOwnership = InventoryOwnership.prototype.validateCurrent,
  mapGet = Map.prototype.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC planner inputs: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_PLANNER_INPUTS',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function same(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
  return a === undefined
    ? b === undefined
    : b !== undefined &&
        a.value === b.value &&
        a.get === b.get &&
        a.set === b.set &&
        a.writable === b.writable &&
        a.enumerable === b.enumerable &&
        a.configurable === b.configurable
}
function shape(): Shape {
  return { edges: [], nodes: [] }
}
/** Only DATA edges on ordinary objects or the loader's private branded proxy.
 * No unknown proxy/getter is invoked to discover an equal source value. */
function pin(into: Shape, object: object, key: PropertyKey): unknown {
  const visit = (value: object, key: PropertyKey, depth: number): void => {
    check(depth < 16 && into.edges.length < 512 && into.nodes.length < 128, 'bounded source DATA chain required')
    check(!types.isProxy(value) || structureTarget.call(Prototype, value) !== null, 'unbranded source proxy')
    if (!into.nodes.some(([row]) => row === value))
      (into.nodes as [object, object | null][]).push([value, Object.getPrototypeOf(value)])
    if (into.edges.some(row => row.object === value && row.key === key)) return
    const d = Object.getOwnPropertyDescriptor(value, key)
    check(!d || Object.hasOwn(d, 'value'), 'source field must be DATA: ' + String(key))
    into.edges.push({ object: value, key, descriptor: d })
    const parent = Object.getPrototypeOf(value) as object | null
    if (parent) visit(parent, key, depth + 1)
    if (key !== '_prototype') visit(value, '_prototype', depth + 1)
    const source = Object.getOwnPropertyDescriptor(value, '_prototype')?.value
    if (source && typeof source === 'object') visit(source, key, depth + 1)
  }
  visit(object, key, 0)
  return Reflect.get(object, key)
}
function review(value: Shape): void {
  for (const row of value.edges)
    check(
      same(row.descriptor, Object.getOwnPropertyDescriptor(row.object, row.key)),
      'captured source DATA edge changed: ' + String(row.key),
    )
  for (const [object, prototype] of value.nodes)
    check(Object.getPrototypeOf(object) === prototype, 'captured source prototype changed')
}
function i32(value: unknown, detail: string): number {
  check(Number.isSafeInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff, detail)
  return value as number
}
/**4072D0 ->408BB0 ->4E4180 ->4E76C0. Null arrays and an
 * actually unset bit return zero;4E76C0 zero-fills exactly elementSize. Validate
 * the complete retained mask/entry relation before interpreting absence. */
function rawFire(value: unknown): number {
  if (value === null) return 0
  const data = (object: object, key: PropertyKey): unknown => {
    const d = Object.getOwnPropertyDescriptor(object, key)
    check(d && Object.hasOwn(d, 'value'), 'retained sparse array requires own DATA')
    return d.value
  }
  const plain = (object: unknown, keys: readonly string[]): object => {
    check(
      object &&
        typeof object === 'object' &&
        !types.isProxy(object) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(object)),
      'retained sparse array object required',
    )
    check(
      Reflect.ownKeys(object).length === keys.length && keys.every(key => Object.hasOwn(object, key)),
      'exact retained sparse array fields required',
    )
    return object
  }
  const array = (object: unknown, bound: number): readonly unknown[] => {
    check(
      Array.isArray(object) && !types.isProxy(object) && Object.getPrototypeOf(object) === Array.prototype,
      'retained sparse dense array required',
    )
    const length = data(object, 'length')
    check(
      Number.isInteger(length) &&
        (length as number) >= 0 &&
        (length as number) <= bound &&
        Reflect.ownKeys(object).length === (length as number) + 1,
      'bounded retained sparse array required',
    )
    return Array.from({ length: length as number }, (_, i) => data(object, String(i)))
  }
  const row = plain(value, ['kind', 'elementSize', 'serializedBitsetId', 'mask', 'entries']),
    id = data(row, 'serializedBitsetId')
  check(
    data(row, 'kind') === 'sparse-array' &&
      data(row, 'elementSize') === 4 &&
      Number.isInteger(id) &&
      (id as number) >= 0 &&
      (id as number) <= 0xffffffff,
    'retained native INT32 array required',
  )
  const mask = array(data(row, 'mask'), 4096),
    entries = array(data(row, 'entries'), 65536),
    slots: number[] = []
  for (let word = 0; word < mask.length; word++) {
    const value = mask[word]
    check(
      Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 0xffffffff,
      'retained unsigned native mask required',
    )
    for (let bit = 0; bit < 32; bit++) if ((((value as number) >>> bit) & 1) !== 0) slots.push(word * 32 + bit)
  }
  check(slots.length === entries.length, 'retained native sparse mask/count mismatch')
  let fire = 0
  for (let i = 0; i < entries.length; i++) {
    const entry = plain(entries[i], ['slot', 'bytes', 'value']),
      slot = data(entry, 'slot'),
      bytes = data(entry, 'bytes')
    check(
      slot === slots[i] && typeof bytes === 'string' && /^[0-9a-f]{8}$/.test(bytes) && data(entry, 'value') === bytes,
      'retained native sparse slot/bytes mismatch',
    )
    if (slot === 1) fire = Buffer.from(bytes, 'hex').readInt32LE()
  }
  return fire
}
function sourceField(fields: Readonly<Record<string, unknown>>, name: string): unknown {
  check(Object.hasOwn(fields, name), 'required retained source field absent: ' + name)
  return fields[name]
}
function firePart(into: Shape, component: object, key: string, expected: number): void {
  const value = pin(into, component, key)
  check(value && typeof value === 'object', 'complete projected resistance object required')
  check(pin(into, value, 'fire') === expected, 'projected source fire cell differs')
}
/** Fresh source-only425BF0 fire inputs for actual checked Human17106/84+64
 * and HalfOgre17262/85+71 rows and their captured initial equipment. No
 * effect/aptitude/collision/world or goal capability is minted. Source
 * enrollment remains owned by genuine NPC Inputs. */
export default class AuthorityOriginalNpcPlannerInputs {
  readonly profile: AuthorityOriginalNpcPlannerInputReading['profile']
  #options: AuthorityOriginalNpcPlannerInputOptions | null
  #shape = shape()
  #armor = new Map<ItemEntity, Armor>()
  #reading = false
  #base = 0
  #prototype: 17106 | 17262
  #ordinaryProfile: 'source-human-lukan84-64' | 'source-halfogre-hench85-71'
  #body: 0 | 3
  #pending = new Map<object, Pending>()
  #drafts = new WeakMap<ScriptTransactionDraft, object>()
  #reviewing = false
  #disposed = false
  constructor(options: AuthorityOriginalNpcPlannerInputOptions) {
    const keys = [
      'manager',
      'map',
      'player',
      'actor',
      'scripts',
      'resources',
      'ownership',
      'inputs',
      'catalog',
      'groundSources',
    ] as const
    check(
      options &&
        typeof options === 'object' &&
        !types.isProxy(options) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(options)) &&
        Reflect.ownKeys(options).length === keys.length,
      'exact planner supplier tuple required',
    )
    const copy: Record<string, unknown> = {}
    for (const key of keys) {
      const d = Object.getOwnPropertyDescriptor(options, key)
      check(d && Object.hasOwn(d, 'value'), 'planner options require own DATA')
      copy[key] = d.value
    }
    this.#options = Object.freeze(copy) as unknown as AuthorityOriginalNpcPlannerInputOptions
    const o = this.#options
    this.#bindings()
    assertOriginalSocialCatalog(o.catalog)
    assertOriginalGroundSources(o.groundSources)
    const source = originalSocialActor(o.catalog, o.actor.sourcePath),
      ordinary = deriveReviewedOriginalOrdinaryStats(o.catalog, o.actor.sourcePath)
    const human =
        source.prototype === 17106 &&
        ordinary.profile === 'source-human-lukan84-64' &&
        ordinary.effectIds.length === 2 &&
        ordinary.effectIds[0] === 84 &&
        ordinary.effectIds[1] === 64,
      halfOgre =
        source.prototype === 17262 &&
        ordinary.profile === 'source-halfogre-hench85-71' &&
        ordinary.effectIds.length === 2 &&
        ordinary.effectIds[0] === 85 &&
        ordinary.effectIds[1] === 71
    check(
      source.type === 'Npc' &&
        source.role === 'source' &&
        (human || halfOgre) &&
        o.actor.base.prototype === source.prototype,
      'reviewed Human84/64 or HalfOgre85/71 source required',
    )
    this.#prototype = source.prototype as 17106 | 17262
    this.#ordinaryProfile = ordinary.profile as 'source-human-lukan84-64' | 'source-halfogre-hench85-71'
    this.#body = human ? 0 : 3
    this.profile = human ? 'selected-source-lukan17106-planner-fire-v1' : 'source-reviewed-npc-planner-fire-v1'
    this.#base = rawFire(sourceField(source.fields, 'RESISTANCE_IDX'))
    firePart(this.#shape, o.actor.base, 'resistance', this.#base)
    const proof = o.groundSources.maps
      .find(row => row.mapId === o.map.id)
      ?.proof.objects.find(row => row.census.relativePath === source.sourcePath)
    check(
      proof &&
        proof.census.type === 'Npc' &&
        proof.census.prototypeId === this.#prototype &&
        rawFire(sourceField(proof.effectiveFields, 'RESISTANCE_IDX')) === this.#base,
      'Ground/Social source fire join differs',
    )
    const raw = proof.projectedDocument.Critter as { inventory?: unknown; inventoryIndex?: unknown } | undefined
    check(
      raw &&
        Array.isArray(raw.inventory) &&
        raw.inventoryIndex === raw.inventory.length &&
        raw.inventory.length <= 1024,
      'complete original source inventory required',
    )
    const all = Array.from(
        (plannerOwnedRegistry(o.manager.entities)
          ? plannerOwnedValues(o.manager.entities)
          : Map.prototype.values.call(o.manager.entities)) as Iterable<AuthorityEntity>,
      ),
      seen = new Set<string>()
    for (const entry of raw.inventory as { id: string }[]) {
      check(typeof entry.id === 'string' && !seen.has(entry.id), 'unique initial source item path required')
      seen.add(entry.id)
      const matches = all.filter(row => row.sourcePath === entry.id)
      check(matches.length === 1, 'initial equipment allocation missing or duplicated')
      const actor = matches[0]! as ItemEntity
      this.#bindings(actor)
      if (actor.base.type !== 'Armor') continue
      check(
        human ? actor.base.prototype === 8090 || actor.base.prototype === 8152 : actor.base.prototype === 8127,
        'reviewed initial Human Armor8090/8152 or HalfOgre Armor8127 required',
      )
      const row = o.groundSources.maps
        .find(row => row.mapId === o.map.id)
        ?.proof.objects.find(row => row.census.relativePath === entry.id)
      check(
        row && row.census.type === 'Armor' && row.census.prototypeId === actor.base.prototype,
        'genuine initial Armor source proof required',
      )
      const fields = row.effectiveFields,
        s = shape(),
        part = pin(s, actor, 'armor')
      check(part && typeof part === 'object', 'actual Armor component required')
      const item = pin(s, actor, 'item')
      check(item && typeof item === 'object', 'actual Item component required')
      // Actual zero complexity selects461590's direct raw-adjustment branch;
      // no fake magical aptitude provider is used or required.
      check(
        sourceField(fields, 'ITEM_MAGIC_TECH_COMPLEXITY') === 0 && pin(s, item, 'magicTechComplexity') === 0,
        'nonzero source complexity requires broader native adjustment authority',
      )
      const fire = rawFire(sourceField(fields, 'ARMOR_RESISTANCE_ADJ_IDX')),
        magic = rawFire(sourceField(fields, 'ARMOR_MAGIC_RESISTANCE_ADJ_IDX'))
      firePart(s, part, 'resistanceAdjustment', fire)
      firePart(s, part, 'magicResistanceAdjustment', magic)
      this.#armor.set(actor, { entity: actor, path: entry.id, fire, magic, shape: s })
      review(s)
    }
    owners.add(this)
    try {
      this.read()
    } catch (error) {
      owners.delete(this)
      this.#options = null
      this.#armor.clear()
      throw error
    }
    disposalOwners.add(this)
  }
  #scope(): AuthorityOriginalNpcPlannerInputOptions {
    check(this.#options && owners.has(this), 'planner owner ended')
    return this.#options
  }
  #bindings(item?: ItemEntity): void {
    const o = this.#options
    check(o, 'planner owner ended')
    assertAuthorityOriginalNpcPlannerInputBindings(
      o.inputs,
      o.manager,
      o.map,
      o.player,
      o.actor,
      o.scripts,
      o.resources,
      o.ownership,
      o.catalog,
      o.groundSources,
      item,
    )
  }
  /** Identity pairing remains available while the actual read receipt is pending. */
  assertBindings(expected: AuthorityOriginalNpcPlannerInputOptions): void {
    const o = this.#scope()
    this.#bindings()
    for (const key of [
      'manager',
      'map',
      'player',
      'actor',
      'scripts',
      'resources',
      'ownership',
      'inputs',
      'catalog',
      'groundSources',
    ] as const)
      check(o[key] === expected[key], 'planner belongs to another exact source owner tuple')
  }
  #inventory(draft?: ScriptTransactionDraft): Readonly<{
    signature: string
    selected: readonly (ItemEntity | null)[]
    leases: readonly EntityAllocationLease[]
    positions: Shape
  }> {
    const o = this.#scope(),
      owner = ownerView.call(o.ownership, o.actor.sourcePath, draft),
      positions = shape(),
      seen = new Set<string>(),
      facts: unknown[][] = [],
      rows: { entity: ItemEntity; nativeSlot: number }[] = [],
      leases: EntityAllocationLease[] = []
    check(
      owner.entity === o.actor && owner.inventoryIndex === owner.entries.length && owner.entries.length <= 1024,
      'complete current native inventory count/list required',
    )
    for (const entry of owner.entries) {
      check(typeof entry.id === 'string' && !seen.has(entry.id), 'duplicate native inventory entry')
      seen.add(entry.id)
      const view = itemView.call(o.ownership, entry.id, draft)
      check(
        view && !view.destroyed && view.projectedInventory && view.parent === o.actor.sourcePath && view.map === o.map,
        'current native inventory parent/map differs',
      )
      const entity = view.entity
      check(
        (plannerOwnedRegistry(o.manager.entities)
          ? plannerOwnedGet(o.manager.entities, entity.id)
          : mapGet.call(o.manager.entities, entity.id)) === entity && entity.map === o.map,
        'current native inventory allocation differs',
      )
      i32(view.invLocation, 'native invLocation must be signed32')
      leases.push(capture.call(o.manager, entity as unknown as Entity))
      const location = pin(positions, entity.base, 'location')
      check(location && typeof location === 'object', 'current source physical Location required')
      const x = pin(positions, location, 'x'),
        y = pin(positions, location, 'y')
      i32(x, 'native location x required')
      i32(y, 'native location y required')
      facts.push([
        entry.id,
        entry.slot,
        entity.id,
        entity.sourcePath,
        entity.base.type,
        entity.base.prototype,
        view.invLocation,
        view.location[0],
        view.location[1],
        x,
        y,
      ])
      rows.push({ entity, nativeSlot: view.invLocation })
    }
    // FIRST match is retained even if it is not Armor; do not search beyond it.
    const selected = Array.from({ length: 9 }, (_, i) => rows.find(row => row.nativeSlot === 1000 + i)?.entity ?? null)
    return {
      signature: JSON.stringify([owner.inventoryIndex, facts.map(row => row.slice(0, 7))]),
      selected,
      leases,
      positions,
    }
  }
  read(draft?: ScriptTransactionDraft): AuthorityOriginalNpcPlannerInputReading {
    check(!this.#reading, 'planner read reentry')
    const o = this.#scope()
    this.#reading = true
    const run = (): AuthorityOriginalNpcPlannerInputReading => {
      this.#bindings()
      const before = readAuthorityOriginalNpcMotionInputs(o.inputs, o.actor, draft),
        prefix = readAuthorityResourceRevision(o.resources),
        registry = o.manager.entities
      validateOwnership.call(o.ownership)
      review(this.#shape)
      const actorPosition = shape(),
        location = pin(actorPosition, o.actor.base, 'location')
      check(location && typeof location === 'object', 'current NPC physical Location required')
      pin(actorPosition, location, 'x')
      pin(actorPosition, location, 'y')
      const inventory = this.#inventory(draft),
        equipment: AuthorityOriginalNpcPlannerInputReading['equipment'][number][] = [],
        ordinary = deriveReviewedOriginalOrdinaryStats(o.catalog, o.actor.sourcePath)
      check(
        ordinary.profile === this.#ordinaryProfile &&
          ordinary.stats[0] === before.strength &&
          before.bodyType === this.#body &&
          o.actor.base.prototype === this.#prototype,
        'fresh native body/Strength/effect prefix differs',
      )
      const actorId = o.actor.sourcePath,
        item = (id: string) => {
          const entity = inventory.selected.find(row => row?.sourcePath === id)
          check(entity, 'actual selected resistance item required')
          return entity
        },
        armor = (id: string) => {
          const entity = item(id)
          this.#bindings(entity)
          const row = this.#armor.get(entity)
          check(row && row.path === id, 'reached Armor was not in the captured original source roster')
          review(row.shape)
          return row
        },
        terms = () => {
          const row = readAuthorityResourceSourceNpcResistanceSource(o.resources, o.actor, 1, draft)
          check(row.base === this.#base, 'planner fire Source base changed')
          return row
        }
      const resistance = originalDamageResistance(
        {
          guard: body => (draft ? draft.guard(body) : body()),
          intField: (id, field) => {
            if (id === actorId) {
              this.#bindings()
              if (field === 0x14f) return 16
              const flags = o.actor.critter?.flags
              check(
                field === 0xda && flags && [...flags].length === 0,
                'planner requires its actual empty Source critter flags',
              )
              return 0
            }
            const entity = item(id)
            this.#bindings(entity)
            check(field === 0x14f, 'unexpected planner item scalar field')
            const type = originalObjectTypeId(entity.base.type)
            check(type !== null, 'actual native item type required')
            return type
          },
          intArrayField: (id, field, index) => {
            check(index === 1, 'planner consumes the actual fire resistance cell only')
            if (id === actorId) {
              check(field === 0x1f, 'actual NPC resistance base array required')
              return terms().base
            }
            const row = armor(id)
            check(field === 0x9a || field === 0x9b, 'actual Armor resistance array required')
            return field === 0x9a ? row.fire : row.magic
          },
          worn: (id, slot) => {
            check(id === actorId && slot >= 1000 && slot <= 1008, 'actual planner wearer/slot required')
            const entity = inventory.selected[slot - 1000] ?? null
            equipment.push(Object.freeze({ slot, itemId: entity?.sourcePath ?? null, type: entity?.base.type ?? null }))
            return entity?.sourcePath ?? null
          },
          armorMagicAllowed: () => fail('restricted magic is outside the original planner argument0'),
          adjustedMagicValue: (id, wearer, value) => {
            check(wearer === actorId, 'actual planner magic wearer required')
            const row = armor(id)
            return originalItemAdjustedMagicValue(
              {
                complexity: () => i32(row.entity.item.magicTechComplexity, 'actual planner Armor complexity required'),
                wearerType: () => fail('initial zero-complexity Armor cannot query wearer aptitude'),
                aptitude: () => fail('initial zero-complexity Armor cannot query aptitude'),
              },
              value,
            )
          },
          constitution: () => fail('fire planning cannot query poison Constitution'),
          foldResistance: (id, type, value) => {
            check(id === actorId && type === 1, 'actual planner resistance effect query required')
            return foldOriginalResourceEffects(value, type, terms().effects)
          },
        },
        actorId,
        1,
        0,
      )
      const again = this.#inventory(draft),
        after = readAuthorityOriginalNpcMotionInputs(o.inputs, o.actor, draft)
      this.#bindings()
      review(this.#shape)
      for (const armor of this.#armor.values()) review(armor.shape)
      review(actorPosition)
      review(inventory.positions)
      review(again.positions)
      for (const lease of [...inventory.leases, ...again.leases])
        check(lease.isCurrent(), 'inventory allocation expired during planner read')
      check(
        o.manager.entities === registry &&
          inventory.signature === again.signature &&
          readAuthorityResourceRevision(o.resources) === prefix &&
          JSON.stringify(before) === JSON.stringify(after),
        'planner source/ownership/Resource prefix changed during read',
      )
      if (draft) this.#reserve(draft, inventory.signature)
      return Object.freeze({
        profile: this.profile,
        actorId: o.actor.id,
        sourcePath: o.actor.sourcePath,
        strength: before.strength,
        fireResistance: resistance,
        avoidFire: resistance < 45 && before.strength !== 0,
        equipment: Object.freeze(equipment),
      })
    }
    // The constructor captured this exact Input-paired Script owner. Authenticate
    // its active draft before calling guard; all source checks stay inside run.
    try {
      if (draft) assertDraft.call(o.scripts.engine, draft)
      return draft ? draft.guard(run) : run()
    } finally {
      this.#reading = false
    }
  }
  #reserve(draft: ScriptTransactionDraft, signature: string): void {
    const existing = this.#drafts.get(draft),
      pending = existing && this.#pending.get(existing)
    if (pending) {
      check(
        pending.phase === 'prepared' && pending.signature === signature,
        'equipment changed after an earlier planner decision',
      )
      return
    }
    const token = Object.freeze({}),
      work: Pending = { token, draft, signature, phase: 'prepared' }
    this.#pending.set(token, work)
    this.#drafts.set(draft, token)
    try {
      draft.enlist(AuthorityOriginalNpcPlannerInputs.#receipt(new WeakRef(this), token))
    } catch (error) {
      this.#pending.delete(token)
      this.#drafts.delete(draft)
      throw error
    }
  }
  static #receipt(owner: WeakRef<AuthorityOriginalNpcPlannerInputs>, token: object) {
    const step = (
      operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
    ): void => {
      const current = owner.deref()
      check(current, 'planner read owner expired')
      current.#step(token, operation)
    }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  #step(
    token: object,
    operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    const work = this.#pending.get(token)
    if (!work) {
      check(operation === 'discard', 'planner read receipt expired')
      return
    }
    check(!this.#reading && !this.#reviewing, 'planner phase reentry')
    this.#reviewing = true
    const release = () => {
      work.phase = 'closed'
      this.#pending.delete(token)
      this.#drafts.delete(work.draft)
    }
    try {
      if (operation === 'discard') {
        check(work.phase !== 'applied', 'roll back applied planner read before discard')
        release()
        return
      }
      if (operation === 'rollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'planner rollback terminal')
        if (work.phase === 'applied') this.#passive(work)
        release()
        return
      }
      if (operation === 'preflightRollback') {
        if (work.phase === 'applied') this.#passive(work)
        return
      }
      check(work.phase === (operation === 'publish' ? 'applied' : 'prepared'), 'planner read phase differs')
      if (operation === 'publish') {
        try {
          this.#passive(work)
        } finally {
          release()
        }
        return
      }
      this.#passive(work)
      if (operation === 'apply') work.phase = 'applied'
    } finally {
      this.#reviewing = false
    }
  }
  /** Passive reviewers authenticate the originally bound Input/Ownership tuple
   * and exact native equipment candidate after ScriptEngine revokes the draft.
   * They never call guard/assertDraft/readInputs at these terminal boundaries.
   * CurrentAid/Motion pending operations may change pose, so positions are
   * fenced freshly within EACH review, rather than frozen to a prior tile. */
  #passive(work: Pending): void {
    const o = this.#scope(),
      prefix = readAuthorityResourceRevision(o.resources),
      registry = o.manager.entities
    this.#bindings()
    review(this.#shape)
    validateOwnership.call(o.ownership)
    const before = this.#inventory(work.draft),
      positions = shape(),
      location = pin(positions, o.actor.base, 'location')
    check(location && typeof location === 'object', 'current NPC physical Location required')
    i32(pin(positions, location, 'x'), 'native NPC location x required')
    i32(pin(positions, location, 'y'), 'native NPC location y required')
    for (const actor of before.selected)
      if (actor?.base.type === 'Armor') {
        this.#bindings(actor)
        const armor = this.#armor.get(actor)
        check(armor, 'reached Armor left original roster')
        review(armor.shape)
      }
    const after = this.#inventory(work.draft)
    this.#bindings()
    review(this.#shape)
    for (const armor of this.#armor.values()) review(armor.shape)
    review(before.positions)
    review(after.positions)
    review(positions)
    for (const lease of [...before.leases, ...after.leases])
      check(lease.isCurrent(), 'inventory allocation expired during planner phase')
    check(
      this.#pending.get(work.token) === work &&
        o.manager.entities === registry &&
        before.signature === work.signature &&
        after.signature === work.signature &&
        readAuthorityResourceRevision(o.resources) === prefix,
      'planner source/equipment/Resource prefix changed before terminal phase',
    )
  }
  /** Passive cohort teardown preflight; no gameplay/Source providers run. */
  assertCanDispose(): void {
    check(
      plannerDisposeHas.call(disposalOwners, this) &&
        (plannerDisposeHas.call(owners, this) || this.#disposed) &&
        !this.#reading &&
        !this.#reviewing &&
        this.#pending.size === 0,
      'finish planner reads/receipts before disposal',
    )
  }
  dispose(): void {
    check(
      !this.#reading && !this.#reviewing && this.#pending.size === 0,
      'finish planner reads/receipts before disposal',
    )
    owners.delete(this)
    this.#options = null
    this.#armor.clear()
    this.#shape = shape()
    this.#disposed = true
  }
}
const read = AuthorityOriginalNpcPlannerInputs.prototype.read
export function readAuthorityOriginalNpcPlannerInputs(
  owner: AuthorityOriginalNpcPlannerInputs,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalNpcPlannerInputReading {
  check(owners.has(owner), 'genuine planner input owner required')
  return read.call(owner, draft)
}

const plannerBindings = AuthorityOriginalNpcPlannerInputs.prototype.assertBindings
export function assertAuthorityOriginalNpcRoutePlannerBindings(
  owner: AuthorityOriginalNpcPlannerInputs,
  expected: AuthorityOriginalNpcPlannerInputOptions,
): void {
  check(owners.has(owner), 'genuine planner input owner required')
  plannerBindings.call(owner, expected)
}

const plannerDisposeHas = WeakSet.prototype.has,
  plannerCanDispose = AuthorityOriginalNpcPlannerInputs.prototype.assertCanDispose
export function assertAuthorityOriginalNpcPlannerCanDispose(owner: AuthorityOriginalNpcPlannerInputs): void {
  check(plannerDisposeHas.call(disposalOwners, owner), 'genuine planner input owner required')
  plannerCanDispose.call(owner)
}
