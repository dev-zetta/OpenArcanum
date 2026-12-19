// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { originalObjectFieldDefinition } from '@openarcanum/original-formats/maps/OriginalObject'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityServer } from './AuthorityServer'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import type { OriginalArmorResistanceContribution } from '../../shared/character/OriginalCritterDamage'
import { originalItemAdjustedMagicValue } from '../combat/OriginalArmorClass'
import { evaluateOriginalSourceAptitude } from '../combat/OriginalSourceAptitude'
import {
  readAuthorityResourceActor,
  readAuthorityResourceSourceAptitudeTerms,
  type AuthorityResourceReading,
} from './AuthorityResources'
import {
  captureOriginalRouteTerrainCatalog,
  readOriginalRouteTerrainAptitudeAdjustment,
} from './OriginalItemBirthTerrain'
import { readOriginalSourceActorState } from './OriginalSpellActorState'
import { peekAuthorityOriginalRegisteredCurrentAid } from './AuthorityOriginalCurrentAid'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import {
  assertOriginalNpcEquipmentContent,
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentSource,
} from './OriginalNpcEquipmentContent'
import { readInventoryNativePlanningHeld } from './InventoryOwnership'
import {
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatNpcFlags,
  disposeOriginalSocialPlanningLeader,
} from './OriginalConversationState'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningPoint,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

/** Read-only ports for one actual selected NPC. They expire when the callback
 * returns and grant no attacker role, animation cell or damage operation. */
export interface AuthoritySourceDefenderReadScope {
  actor(): AuthorityEntity
  intField(entity: AuthorityEntity, field: number): number
  intArrayField(entity: AuthorityEntity, field: number, index: number): number
  location(entity: AuthorityEntity): Readonly<{ low: number; high: number }>
  resources(): AuthorityResourceReading
  targetWorn(slot: number): ItemEntity | null
  aptitude(): number
  controlledPcFlags(): number
}

interface SourceDefenderArmor {
  readonly id: string
  readonly slot: number
  readonly armorClass: number
  readonly adjustedMagicArmorClass: number
  readonly resistance: OriginalArmorResistanceContribution
}

/** Read numeric protection from the first item in each worn slot. Worn
 * item-spell dispatch remains the responsibility of the impact owner. */
export function readSourceDefenderArmor(read: AuthoritySourceDefenderReadScope): readonly SourceDefenderArmor[] {
  const armor: SourceDefenderArmor[] = []
  for (let slot = 1000; slot <= 1008; slot++) {
    const item = read.targetWorn(slot)
    if (!item || read.intField(item, 0x14f) !== 7) continue
    const complexity = read.intField(item, 0x60)
    let aptitude: number | undefined
    const adjustment = {
      complexity: () => complexity,
      wearerType: () => 16,
      aptitude: () => (aptitude ??= read.aptitude()),
    }
    const armorClass = read.intField(item, 0x98),
      magicArmorClass = read.intField(item, 0x99)
    const normalResistance = read.intArrayField(item, 0x9a, 0),
      magicResistance = read.intArrayField(item, 0x9b, 0)
    armor.push(
      Object.freeze({
        id: item.sourcePath,
        slot,
        armorClass,
        adjustedMagicArmorClass: originalItemAdjustedMagicValue(adjustment, magicArmorClass),
        resistance: Object.freeze({
          adjustment: normalResistance,
          magicAdjustment: originalItemAdjustedMagicValue(adjustment, magicResistance),
        }),
      }),
    )
  }
  return Object.freeze(armor)
}
function readPorts(
  implementation: AuthoritySourceDefenderReadScope | null,
): Readonly<{ scope: AuthoritySourceDefenderReadScope; revoke(): void }> {
  const current = () => {
    check(implementation, 'read scope expired')
    return implementation
  }
  const scope: AuthoritySourceDefenderReadScope = Object.freeze({
    actor: () => current().actor(),
    intField: (entity: AuthorityEntity, id: number) => current().intField(entity, id),
    intArrayField: (entity: AuthorityEntity, id: number, index: number) => current().intArrayField(entity, id, index),
    location: (entity: AuthorityEntity) => current().location(entity),
    resources: () => current().resources(),
    targetWorn: (slot: number) => current().targetWorn(slot),
    aptitude: () => current().aptitude(),
    controlledPcFlags: () => current().controlledPcFlags(),
  })
  return Object.freeze({
    scope,
    revoke: () => {
      implementation = null
    },
  })
}
type Routes = Pick<
  typeof import('./AuthorityOriginalSpellWorld'),
  | 'readAuthorityOriginalSourceDefenderInputBindings'
  | 'readAuthorityOriginalSourceDefenderExperience'
  | 'readAuthorityOriginalSourceDefenderScreenOffset'
  | 'readAuthorityOriginalSourceActorWords'
>
let worldRoutes: Routes | undefined
function routes(): Routes {
  if (!worldRoutes) {
    const m = require('./AuthorityOriginalSpellWorld') as Routes
    worldRoutes = Object.freeze({
      readAuthorityOriginalSourceDefenderInputBindings: m.readAuthorityOriginalSourceDefenderInputBindings,
      readAuthorityOriginalSourceDefenderExperience: m.readAuthorityOriginalSourceDefenderExperience,
      readAuthorityOriginalSourceDefenderScreenOffset: m.readAuthorityOriginalSourceDefenderScreenOffset,
      readAuthorityOriginalSourceActorWords: m.readAuthorityOriginalSourceActorWords,
    })
  }
  return worldRoutes
}
const apply = Reflect.apply,
  capture = Manager.prototype.captureEntityAllocation,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  pcFlags = Object.freeze(projectOriginalFlags('PC_FLAGS', 0x3f)),
  blitFlags = Object.freeze(projectOriginalFlags('BLIT_FLAGS', 0x003fffff))
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error('Source defender inputs: ' + detail), { code: 'UNSUPPORTED_SOURCE_DEFENDER_INPUTS' })
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'signed32 field required',
  )
  return value
}
function sparse(input: unknown, index: number, raw: AuthorityRawPlanningData): number {
  check(Number.isInteger(index) && index >= 0 && index <= 2047, 'bounded signed-array index required')
  if (input === null) return 0
  const field = (o: unknown, k: PropertyKey) => readAuthorityRawPlanningField(raw, o, k)
  check(
    field(input, 'kind') === 'sparse-array' && field(input, 'elementSize') === 4,
    'original signed32 sparse array required',
  )
  const mask = readAuthorityRawPlanningArray(raw, field(input, 'mask')),
    rows = readAuthorityRawPlanningArray(raw, field(input, 'entries'))
  check(mask.length <= 64 && rows.length <= 2048, 'bounded original sparse array required')
  let count = 0,
    previous = -1,
    result = 0
  for (const value of mask) {
    check(
      typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
      'sparse mask DWORD required',
    )
    for (let bit = 0; bit < 32; bit++) count += (value >>> bit) & 1
  }
  check(count === rows.length, 'sparse mask count differs')
  for (const row of rows) {
    const slot = field(row, 'slot'),
      bytes = field(row, 'bytes')
    check(
      typeof slot === 'number' &&
        Number.isInteger(slot) &&
        slot > previous &&
        slot >= 0 &&
        slot < mask.length * 32 &&
        (((mask[slot >>> 5] as number) >>> (slot & 31)) & 1) !== 0 &&
        typeof bytes === 'string' &&
        /^[0-9a-fA-F]{8}$/.test(bytes) &&
        field(row, 'value') === bytes,
      'ordered signed32 sparse cell required',
    )
    previous = slot
    if (slot === index) result = Buffer.from(bytes, 'hex').readInt32LE()
  }
  return result
}
function physical(actual: unknown, expected: unknown, raw: AuthorityRawPlanningData, depth = 0): void {
  check(depth <= 24, 'bounded physical Source shape required')
  if (expected === null || typeof expected !== 'object') {
    check(Object.is(actual, expected), 'physical Source scalar differs')
    return
  }
  check(actual !== null && typeof actual === 'object', 'physical Source node required')
  if (Array.isArray(expected)) {
    const source = readAuthorityRawPlanningArray(raw, expected)
    if (Array.isArray(actual)) {
      const values = readAuthorityRawPlanningArray(raw, actual)
      check(values.length === source.length, 'physical Source array differs')
      for (let i = 0; i < source.length; i++) physical(values[i], source[i], raw, depth + 1)
      return
    }
    if (source.length === 2 && source.every(v => typeof v === 'number')) {
      const point = readAuthorityRawPlanningPoint(raw, actual)
      check(point[0] === source[0] && point[1] === source[1], 'physical Source point differs')
      return
    }
    check(
      source.every(v => typeof v === 'string'),
      'Source flag names required',
    )
    const flags = readAuthorityRawPlanningFlags(raw, actual, source as string[])
    check(flags === (source.length === 32 ? 0xffffffff : 2 ** source.length - 1), 'physical Source flags differ')
    return
  }
  readAuthorityRawPlanningRecord(raw, actual)
  for (const [key, value] of readAuthorityRawPlanningRecord(raw, expected))
    physical(readAuthorityRawPlanningField(raw, actual, key), value, raw, depth + 1)
}

export function withAuthoritySourceDefenderInputs<T>(
  world: AuthorityOriginalSpellWorld,
  server: AuthorityServer,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  body: (read: AuthoritySourceDefenderReadScope) => T,
): T {
  // A genuine World must be established before inspecting supplied actors,
  // drafts or callbacks. The Server then authenticates this exact World tuple.
  const r = routes(),
    b = r.readAuthorityOriginalSourceDefenderInputBindings(world, server, actor, draft)
  check(typeof body === 'function', 'synchronous read consumer required')
  return draft.guard(() => {
    const raw = createAuthorityRawPlanningData(),
      leases: EntityAllocationLease[] = [],
      referencePins: {
        entity: AuthorityEntity
        handle: NonNullable<ReturnType<AuthorityRuntimeReferences['handleFor']>>
      }[] = [],
      field = (o: unknown, k: PropertyKey) => readAuthorityRawPlanningField(raw, o, k)
    let open = true
    const bindingKeys = [
      'sources',
      'manager',
      'map',
      'player',
      'scripts',
      'resources',
      'references',
      'ownership',
      'social',
      'actor',
      'metadata',
      'catalog',
      'currentAid',
      'motion',
      'terrain',
    ] as const
    const live = () => {
      check(open, 'read scope expired')
      assertAuthorityRawPlanningData(raw)
      for (const lease of leases) check(lease.isCurrent(), 'selected allocation expired')
      for (const pin of referencePins)
        check(
          apply(resolve, b.references, [pin.handle])?.entity === pin.entity,
          'selected Reference allocation expired',
        )
      const now = r.readAuthorityOriginalSourceDefenderInputBindings(world, server, actor, draft)
      for (const key of bindingKeys) check(now[key] === b[key], 'selected defender binding changed: ' + key)
      assertAuthorityRawPlanningData(raw)
    }
    const provider = <V>(read: () => V): V => {
      live()
      let result: V | undefined,
        error: unknown,
        failed = false
      try {
        result = read()
      } catch (e) {
        failed = true
        error = e
      }
      try {
        live()
      } catch (e) {
        if (failed) throw new AggregateError([error, e], 'Defender read and close failed')
        throw e
      }
      if (failed) throw error
      return result as V
    }
    const pin = (entity: AuthorityEntity) => {
      leases.push(apply(capture, b.manager, [entity]) as EntityAllocationLease)
      const handle = apply(handleFor, b.references, [entity]) as ReturnType<AuthorityRuntimeReferences['handleFor']>
      check(
        handle && apply(resolve, b.references, [handle])?.entity === entity,
        'selected Reference allocation differs',
      )
      referencePins.push({ entity, handle })
    }
    const resource = () =>
      provider(() => {
        const value = readAuthorityResourceActor(b.resources, actor, draft)
        check(
          value.profile !== 'owned-combat' && value.profile !== 'original-pc64',
          'actual Source NPC resource profile required',
        )
        return value
      })
    const source = (entity: AuthorityEntity): OriginalNpcEquipmentSource => {
      live()
      if (entity === actor) return b.metadata.actorSource
      const held = provider(() => readInventoryNativePlanningHeld(b.ownership, raw, actor, draft))
      check(
        held.items.some(row => row.entity === entity),
        'item is outside the selected defender held list',
      )
      const item = provider(() => readOriginalNpcEquipmentItem(b.metadata, entity as ItemEntity))
      check(item, 'selected item has no genuine Source metadata')
      pin(entity)
      // Source item fields remain immutable in this reader. Quantity/ownership
      // changes require their real current owners rather than prototype defaults.
      for (const [key, value] of readAuthorityRawPlanningRecord(raw, item.raw)) {
        check(typeof key === 'string' && key.length > 0, 'Source component name required')
        physical(field(entity, key[0]!.toLowerCase() + key.slice(1)), value, raw)
      }
      return item
    }
    const state = () => provider(() => readOriginalSourceActorState(b.resources, actor, draft))
    const intField = (entity: AuthorityEntity, id: number): number => {
      live()
      check(Number.isInteger(id) && id >= 1 && id <= 0x14f, 'numeric original field required')
      const record = source(entity)
      if (id === 0x14f) return record.typeId
      if (entity === actor) {
        if (id === 1) {
          const current = provider(() => peekAuthorityOriginalRegisteredCurrentAid(b.currentAid, actor, draft))
          if (current !== null) return current | 0
          // An unregistered actor has no original animation writer. Admit only its
          // unchanged physical Source word, never an inferred/guessed animation.
          const word = field(field(field(field(actor, 'visual'), 'classes'), 'current'), 'rawId')
          check(
            typeof word === 'number' &&
              Number.isInteger(word) &&
              word >= 0 &&
              word <= 0xffffffff &&
              word === signed(field(record.fields, 'CURRENT_AID')) >>> 0,
            'unregistered defender current artwork differs from Source',
          )
          return word | 0
        }
        if (id === 0x13) return state().objectFlags | 0
        if (id === 0x14 || id === 0xda || id === 0xdb) {
          const words = provider(() => r.readAuthorityOriginalSourceActorWords(world, b.resources, actor, draft))
          return (id === 0x14 ? words.spellFlags : id === 0xda ? words.critterFlags : words.critterFlags2) | 0
        }
        if (id === 3 || id === 4) {
          const offset = provider(() => r.readAuthorityOriginalSourceDefenderScreenOffset(world, server, actor, draft))
          if (offset) return offset[id - 3]! | 0
          return signed(readAuthorityRawPlanningPoint(raw, field(field(actor, 'base'), 'offset'))[id - 3])
        }
        if (id === 9)
          return (
            readAuthorityRawPlanningFlags(raw, field(field(field(actor, 'visual'), 'render'), 'flags'), blitFlags) | 0
          )
        if (id === 0x118)
          return provider(() => {
            const cap = captureOriginalSocialCombatLinks(
              b.social,
              { map: b.map, player: b.player, catalog: b.catalog, engine: b.scripts.engine },
              draft,
              actor.sourcePath,
            )
            try {
              return readOriginalSocialCombatNpcFlags(b.social, cap, draft).npcFlags | 0
            } finally {
              disposeOriginalSocialPlanningLeader(b.social, cap)
            }
          })
        if (id === 0x11e)
          return provider(() => r.readAuthorityOriginalSourceDefenderExperience(world, server, actor, draft))
        if (id === 0x1d) {
          const value = resource()
          return (value.maxHitPoints - value.hitPoints) | 0
        }
        if (id === 0xe2) {
          const value = resource()
          return (value.maxFatigue - value.fatiguePoints) | 0
        }
        if (id === 0xef)
          return provider(() => readInventoryNativePlanningHeld(b.ownership, raw, actor, draft)).inventoryIndex
      }
      const definition = originalObjectFieldDefinition(record.typeId, id)
      check(definition && definition.storage === 'i', 'field is absent or not a serialized integer')
      return signed(field(record.fields, definition.name))
    }
    const implementation: AuthoritySourceDefenderReadScope = {
      actor: () => {
        live()
        return actor
      },
      intField,
      intArrayField: (entity, id, index) => {
        const record = source(entity),
          definition = originalObjectFieldDefinition(record.typeId, id)
        check(definition?.storage === 'a4', 'field is absent or not a signed32 array')
        return sparse(field(record.fields, definition.name), index, raw)
      },
      location: entity => {
        check(entity === actor, 'actual selected defender location required')
        return state().location
      },
      resources: resource,
      targetWorn: slot => {
        live()
        check(Number.isInteger(slot) && slot >= 1000 && slot <= 1008, 'native worn slot1000..1008 required')
        const held = provider(() => readInventoryNativePlanningHeld(b.ownership, raw, actor, draft)),
          item = held.items.find(row => row.invLocation === slot)?.entity ?? null
        if (item) source(item)
        return item
      },
      aptitude: () =>
        provider(() => {
          const terrainSource = b.terrain,
            mapId = b.map.id
          check(terrainSource && mapId, 'worn armor aptitude requires captured sector terrain')
          const terrain = captureOriginalRouteTerrainCatalog(terrainSource)
          const { low, high } = state().location,
            terms = readAuthorityResourceSourceAptitudeTerms(b.resources, actor, draft)
          return evaluateOriginalSourceAptitude(terms, () =>
            readOriginalRouteTerrainAptitudeAdjustment(terrain, mapId, [high, low]),
          )
        }),
      controlledPcFlags: () => {
        live()
        provider(() => readAuthorityResourceActor(b.resources, b.player, draft))
        return readAuthorityRawPlanningFlags(raw, field(field(b.player, 'pc'), 'flags'), pcFlags) | 0
      },
    }
    const lease = readPorts(implementation)
    let failed = false,
      error: unknown,
      result: T | undefined
    try {
      assertOriginalNpcEquipmentContent(b.metadata, { sources: b.sources, manager: b.manager, map: b.map, actor })
      pin(actor)
      resource()
      result = body(lease.scope)
      check(!types.isPromise(result), 'asynchronous read consumer is not permitted')
    } catch (e) {
      failed = true
      error = e
    }
    try {
      live()
    } catch (e) {
      error = failed ? new AggregateError([error, e], 'Defender consumer and close failed') : e
      failed = true
    } finally {
      open = false
      lease.revoke()
      disposeAuthorityRawPlanningData(raw)
    }
    if (failed) throw error
    return result as T
  })
}
