// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine, { assertScriptHostEventDispatch } from '../../shared/scripting/ScriptEngine'
import { runOriginalTakingDamageHook } from './OriginalTakingDamage'
import type {
  ScriptDamageType,
  ScriptInvocation,
  ScriptTransactionDraft,
  ScriptFatigueEvent,
  ScriptRestingEvent,
} from '../../shared/scripting/ScriptApi'
import type { AuthorityServer } from './AuthorityServer'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import type {
  AuthorityOriginalNpcScriptMovementRoot,
  AuthorityOriginalNpcScriptMovementOwners,
} from './AuthorityOriginalNpcScriptMovement'
import type AuthorityOriginalNpcAgenda from './AuthorityOriginalNpcAgenda'
import type AuthorityResources from './AuthorityResources'
import {
  readAuthorityResourceActor,
  readAuthorityResourceSourceNpcConstitution,
  readAuthorityResourceSourceNpcHealRate,
  readAuthorityResourceSourceNpcResistanceSource,
  bindAuthorityResourceOriginalNpcFatigueCoordinator,
  readAuthorityResourceOriginalNpcFatigueState,
  stageAuthorityResourceOriginalNpcHpAbsolute,
  stageAuthorityResourceOriginalNpcFatigueAbsolute,
  stageAuthorityResourceOriginalNpcZeroPoison,
} from './AuthorityResources'
import {
  assertOriginalNpcEquipmentContent,
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentItem,
} from './OriginalNpcEquipmentContent'
import { originalSocialIntCell, type OriginalSocialActor } from '../dialogue/OriginalSocialCatalog'
import { originalObjectTypeId } from '@openarcanum/original-formats/maps/OriginalObjectType'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { originalDamageResistance } from '../combat/OriginalDamageResistance'
import { originalItemAdjustedMagicValue } from '../combat/OriginalArmorClass'
import { originalFatigueRecovery } from '../combat/OriginalFatigue'
import { originalRestingRecovery } from '../combat/OriginalResting'
import { planOriginalCritterHpHealing } from '../../shared/character/OriginalCritterHpHealing'
import { originalNpcHpPercentage } from './OriginalNpcRecovery'
import { readOriginalNpcRecoveryWornItem } from './OriginalNpcRecoveryQueries'
import OriginalConversationState from './OriginalConversationState'
import { foldOriginalResourceEffects } from '../../shared/character/OriginalCritterResources'
import {
  originalScriptDamageChannels,
  applyOriginalDamageResistance,
  ORIGINAL_DAMAGE_RESISTANCE_ORDER,
  type OriginalDamageResistanceReads,
} from '../../shared/character/OriginalCritterDamage'
import InventoryOwnership from './InventoryOwnership'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import OriginalCalendar from './OriginalCalendar'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningMutableFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

export interface AuthoritySourceNpcDamageOwners {
  readonly root: AuthorityOriginalNpcScriptMovementRoot
  readonly actor: AuthorityEntity
  readonly owners: AuthorityOriginalNpcScriptMovementOwners
  readonly metadata: OriginalNpcEquipmentContent
  readonly agenda: AuthorityOriginalNpcAgenda
  readonly calendar: OriginalCalendar
}
type Scope = AuthoritySourceNpcDamageOwners & {
  readonly server: AuthorityServer
  readonly engine: ScriptEngine
  readonly id: string
  readonly path: string
  readonly lease: EntityAllocationLease
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  owners = new WeakSet<object>(),
  assertDraft = ScriptEngine.prototype.assertDraft,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  inventoryValidate = InventoryOwnership.prototype.validateCurrent,
  capture = Manager.prototype.captureEntityAllocation,
  dateTime = OriginalCalendar.prototype.dateTimeAt,
  leaderId = OriginalConversationState.prototype.leaderId,
  flags = freeze(projectOriginalFlags('FLAGS', 0x7fffffff)),
  keys = freeze(['damage', 'fire', 'electrical', 'poison', 'magic'] as const)
let serverRead: typeof import('./AuthorityServer').readAuthoritySourceNpcScriptDamageOwners | undefined
let reaction: typeof import('./AuthorityOriginalNpcAgenda').stageAuthorityOriginalNpcDamageReaction | undefined
let seconds: typeof import('./AuthorityOriginalItemDecay').originalItemDecayGameSeconds | undefined
let motionInputs: typeof import('./AuthorityOriginalNpcMotionInputs').readAuthorityOriginalNpcMotionInputs | undefined
function read(server: AuthorityServer, actor: AuthorityEntity, owner?: unknown): AuthoritySourceNpcDamageOwners {
  const fn = (serverRead ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .readAuthoritySourceNpcScriptDamageOwners)
  return fn(server, actor, owner)
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original Source NPC script damage: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_DAMAGE',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function i32(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'native signed32 required',
  )
  return value
}
function cell(source: OriginalNpcEquipmentItem, name: string, index: number): number {
  const value = originalSocialIntCell(source as unknown as OriginalSocialActor, name, index)
  return value.kind === 'value' ? value.value : 0
}

/** SCRIPT60's conscious nonfatal branch on genuine Source movement/AI actors.
 * Poison, unconsciousness and physical critical effects keep their
 * explicit missing owners. A PC coordinator is never borrowed for an NPC. */
export default class AuthoritySourceNpcScriptDamage {
  #scope: Scope | null
  #ready = false
  #draft: ScriptTransactionDraft | null = null
  #depth = 0
  constructor(server: AuthorityServer, actor: AuthorityEntity) {
    const context = read(server, actor),
      r = context.root,
      reading = readAuthorityResourceActor(r.resources, actor)
    check(
      actor.base.type === 'Npc' &&
        reading.profile !== 'owned-combat' &&
        reading.profile !== 'original-pc64' &&
        reading.hitPoints === reading.maxHitPoints &&
        reading.fatiguePoints > 0,
      'actual healthy conscious Source NPC resources required',
    )
    const lease = apply(capture, r.manager, [actor]) as EntityAllocationLease
    this.#scope = freeze({ ...context, server, engine: r.scripts.engine, id: actor.id, path: actor.sourcePath, lease })
    owners.add(this)
  }
  initialize(): void {
    const o = this.#scope
    check(o && !this.#ready, 'NPC damage initialization replay')
    bindAuthorityResourceOriginalNpcFatigueCoordinator(o.root.resources, this, o.actor)
    this.#ready = true
  }
  assertBinding(resources: AuthorityResources, actor: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o && resources === o.root.resources && actor === o.actor, 'foreign or expired NPC damage owner')
    const current = read(o.server, actor, this)
    check(
      current.root === o.root &&
        current.owners === o.owners &&
        current.metadata === o.metadata &&
        current.agenda === o.agenda &&
        current.calendar === o.calendar &&
        o.lease.isCurrent(),
      'NPC damage owner tuple/allocation changed',
    )
    if (draft) {
      apply(assertDraft, o.engine, [draft])
      check(
        this.#draft === draft && this.#depth > 0,
        'NPC Resource writes require their actual damage/recovery operation',
      )
    }
  }
  #current(draft: ScriptTransactionDraft, stationary = true): Scope {
    const o = this.#scope
    check(o && this.#ready, 'NPC damage owner ended or uninitialized')
    this.assertBinding(o.root.resources, o.actor, draft)
    check(
      o.actor.id === o.id && o.actor.sourcePath === o.path && o.actor.map === o.root.map,
      'NPC damage identity changed',
    )
    if (stationary) draft.stationaryObjectPose(o.path)
    // Resources also loads this coordinator when Queue is the program entry.
    // Defer the defining motion route until an operation, after module startup;
    // otherwise Queue -> Resources -> damage -> motion -> restore reads a
    // partially initialized service prototype. No world result or authority is cached.
    const readInputs = (motionInputs ??= (
      require('./AuthorityOriginalNpcMotionInputs') as typeof import('./AuthorityOriginalNpcMotionInputs')
    ).readAuthorityOriginalNpcMotionInputs)
    readInputs(o.owners.options.inputs, o.actor, draft)
    assertOriginalNpcEquipmentContent(o.metadata, {
      sources: o.root.sources,
      manager: o.root.manager,
      map: o.root.map,
      actor: o.actor,
    })
    return o
  }
  #status(draft: ScriptTransactionDraft, stationary = true): number {
    const o = this.#current(draft, stationary),
      recipe = createAuthorityRawPlanningData()
    try {
      const base = readAuthorityRawPlanningField(recipe, o.actor, 'base'),
        critter = readAuthorityRawPlanningField(recipe, o.actor, 'critter'),
        spell = readAuthorityRawPlanningField(recipe, o.actor, 'spell'),
        result = readAuthorityRawPlanningFlags(recipe, readAuthorityRawPlanningField(recipe, base, 'flags'), flags)
      readAuthorityRawPlanningMutableFlags(recipe, readAuthorityRawPlanningField(recipe, critter, 'flags'), [])
      readAuthorityRawPlanningMutableFlags(recipe, readAuthorityRawPlanningField(recipe, spell, 'flags'), [])
      this.#current(draft, stationary)
      assertAuthorityRawPlanningData(recipe)
      return result
    } finally {
      disposeAuthorityRawPlanningData(recipe)
    }
  }
  #resistance(draft: ScriptTransactionDraft, type: 0 | 1 | 2 | 3 | 4): number {
    const o = this.#current(draft),
      r = o.root,
      recipe = createAuthorityRawPlanningData(),
      leases: EntityAllocationLease[] = []
    const inventory = () => {
      apply(inventoryValidate, r.ownership, [])
      const owner = apply(ownerView, r.ownership, [o.path, draft]) as ReturnType<
        InventoryOwnership['inventoryOwnerView']
      >
      check(
        owner.entity === o.actor && owner.inventoryIndex === owner.entries.length && owner.entries.length <= 1024,
        'complete native NPC inventory required',
      )
      const seen = new Set<string>(),
        rows = owner.entries.map(entry => {
          check(!seen.has(entry.id), 'duplicate NPC inventory member')
          seen.add(entry.id)
          const view = apply(itemView, r.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>
          check(
            view && !view.destroyed && view.projectedInventory && view.parent === o.path && view.map === r.map,
            'current NPC item owner differs',
          )
          const source = readOriginalNpcEquipmentItem(o.metadata, view.entity)
          check(source, 'reached NPC item has no genuine initial source')
          return { entity: view.entity, source, slot: i32(view.invLocation), index: entry.slot }
        })
      return { rows, signature: JSON.stringify(rows.map(x => [x.entity.id, x.entity.sourcePath, x.slot, x.index])) }
    }
    try {
      const before = inventory(),
        items = new Map<string, (typeof before.rows)[number]>()
      for (const row of before.rows) {
        items.set(row.entity.sourcePath, row)
        leases.push(apply(capture, r.manager, [row.entity]) as EntityAllocationLease)
      }
      const selected = (id: string) => {
          const row = items.get(id)
          check(row, 'actual selected Source item required')
          return row
        },
        field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, object, key),
        terms = () => readAuthorityResourceSourceNpcResistanceSource(r.resources, o.actor, type, draft)
      const result = originalDamageResistance(
        {
          guard: body => draft.guard(body),
          intField: (id, fieldId) => {
            if (id === o.path) {
              this.#current(draft)
              if (fieldId === 0x14f) return 16
              check(fieldId === 0xda, 'unexpected NPC resistance scalar')
              this.#status(draft)
              return 0
            }
            const row = selected(id)
            if (fieldId === 0x14f) {
              const value = field(field(row.entity, 'base'), 'type'),
                type = typeof value === 'string' ? originalObjectTypeId(value) : null
              check(type !== null && type === row.source.typeId, 'actual item type differs')
              return type
            }
            check(fieldId === 0x60, 'unexpected item resistance scalar')
            const value = i32(field(field(row.entity, 'item'), 'magicTechComplexity'))
            check(value === row.source.fields.ITEM_MAGIC_TECH_COMPLEXITY, 'current item complexity differs from Source')
            return value
          },
          intArrayField: (id, fieldId, index) => {
            if (id === o.path) {
              check(fieldId === 0x1f && index === type, 'actual NPC resistance base required')
              return terms().base
            }
            const row = selected(id)
            check(fieldId === 0x9a || fieldId === 0x9b, 'actual Armor resistance array required')
            const part = field(
                field(row.entity, 'armor'),
                fieldId === 0x9a ? 'resistanceAdjustment' : 'magicResistanceAdjustment',
              ),
              value = i32(field(part, keys[index]!)),
              original = cell(
                row.source,
                fieldId === 0x9a ? 'ARMOR_RESISTANCE_ADJ_IDX' : 'ARMOR_MAGIC_RESISTANCE_ADJ_IDX',
                index,
              )
            check(value === original, 'current Armor resistance projection differs from Source')
            return value
          },
          worn: (id, slot) => {
            check(id === o.path, 'actual NPC wearer required')
            return before.rows.find(row => row.slot === slot)?.entity.sourcePath ?? null
          },
          armorMagicAllowed: () => fail('native unrestricted resistance cannot query the magic restriction gate'),
          adjustedMagicValue: (id, wearer, value) => {
            check(wearer === o.path, 'actual magic wearer required')
            const row = selected(id)
            return originalItemAdjustedMagicValue(
              {
                complexity: () => {
                  const value = i32(field(field(row.entity, 'item'), 'magicTechComplexity'))
                  check(value === row.source.fields.ITEM_MAGIC_TECH_COMPLEXITY, 'Armor complexity changed')
                  return value
                },
                wearerType: () => fail('nonzero Armor complexity needs actual NPC aptitude'),
                aptitude: () => fail('nonzero Armor complexity needs actual NPC aptitude'),
              },
              value,
            )
          },
          constitution: () => readAuthorityResourceSourceNpcConstitution(r.resources, o.actor, draft),
          foldResistance: (_id, index, value) => foldOriginalResourceEffects(value, index, terms().effects),
        },
        o.path,
        type,
      )
      const after = inventory()
      check(after.signature === before.signature, 'NPC inventory changed during resistance reads')
      for (const lease of leases) check(lease.isCurrent(), 'NPC selected item allocation expired')
      this.#current(draft)
      assertAuthorityRawPlanningData(recipe)
      return result
    } finally {
      disposeAuthorityRawPlanningData(recipe)
    }
  }
  #takingDamage(draft: ScriptTransactionDraft): boolean {
    const o = this.#current(draft)
    return runOriginalTakingDamageHook(o.engine, draft, () => {
      const binding = draft.attachmentBinding(o.id + '#23') ?? draft.attachmentBinding(o.path + '#23')
      return (
        !binding ||
        draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: binding.id,
          attachmentPoint: 23,
          triggererId: null,
          attacheeId: o.path,
          extraId: null,
          playerId: o.root.player.id,
        })
      )
    })
  }
  #noLeader(draft: ScriptTransactionDraft): void {
    const o = this.#current(draft, false)
    check(
      apply(leaderId, o.owners.options.social, [o.path, draft]) === null,
      'reached NPC PC-leader threshold/resting relation requires its genuine party owner',
    )
    this.#current(draft, false)
  }
  damage(
    targetId: string | null,
    amount: number,
    type: ScriptDamageType,
    draft: ScriptTransactionDraft,
    _invocation: Readonly<ScriptInvocation>,
  ): void {
    const o = this.#scope
    check(o, 'NPC damage owner ended')
    apply(assertDraft, o.engine, [draft])
    draft.guard(() => {
      check(this.#draft === null || this.#draft === draft, 'NPC damage cannot borrow another active draft')
      this.#draft = draft
      this.#depth++
      try {
        i32(amount)
        check(Number.isInteger(type) && type >= 0 && type <= 4, 'native damage type0..4 required')
        if (targetId === null) return
        check(targetId === o.path || targetId === o.id, 'only the actual admitted NPC target is allowed')
        this.#status(draft)
        if (!this.#takingDamage(draft) || (this.#status(draft) & 0x400001) !== 0) return
        const resistance = ORIGINAL_DAMAGE_RESISTANCE_ORDER.map(kind => this.#resistance(draft, kind)),
          channels = applyOriginalDamageResistance(
            originalScriptDamageChannels(amount, type),
            resistance as unknown as OriginalDamageResistanceReads,
          )
        let current = readAuthorityResourceOriginalNpcFatigueState(o.root.resources, o.actor, draft)
        if (current.life === 'dead') return
        check(channels[1] === 0, 'nonzero NPC Poison requires its physical/status effect owner')
        if (channels[3] > 0) {
          const body = readOriginalNpcRecoveryWornItem(
            { ...o.root, actor: o.actor, scripts: o.engine, metadata: o.metadata },
            draft,
            1006,
          )
          check(body === null, 'reached Fire armor durability requires its actual item damage owner')
        }
        const total = (channels[0] + channels[2] + channels[3]) | 0
        if (total > 0) {
          originalNpcHpPercentage(current.hitPoints, current.maxHitPoints)
          this.#noLeader(draft)
        }
        stageAuthorityResourceOriginalNpcHpAbsolute(
          o.root.resources,
          this,
          o.actor,
          Math.max(0, (current.healthDamage + total) | 0),
          current.healthDamage,
          draft,
        )
        current = readAuthorityResourceOriginalNpcFatigueState(o.root.resources, o.actor, draft)
        const damage = (current.fatigueDamage + channels[4]) | 0
        stageAuthorityResourceOriginalNpcFatigueAbsolute(
          o.root.resources,
          this,
          o.actor,
          Math.max(0, damage),
          current.fatigueDamage,
          draft,
        )
        stageAuthorityResourceOriginalNpcZeroPoison(o.root.resources, this, o.actor, draft)
        const react = (reaction ??= (
          require('./AuthorityOriginalNpcAgenda') as typeof import('./AuthorityOriginalNpcAgenda')
        ).stageAuthorityOriginalNpcDamageReaction)
        react(o.agenda, this, o.actor, draft)
        this.#current(draft)
      } finally {
        this.#depth--
        if (this.#depth === 0) this.#draft = null
      }
    })
  }
  healHp(targetId: string | null, amount: number, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'NPC healing owner ended')
    apply(assertDraft, o.engine, [draft])
    draft.guard(() => {
      check(this.#draft === null || this.#draft === draft, 'NPC healing cannot borrow another draft')
      this.#draft = draft
      this.#depth++
      try {
        if (targetId === null) return
        check(targetId === o.path || targetId === o.id, 'actual NPC healing target required')
        this.#status(draft)
        const current = readAuthorityResourceOriginalNpcFatigueState(o.root.resources, o.actor, draft),
          plan = planOriginalCritterHpHealing({ damage: current.healthDamage, healing: i32(amount) })
        if (plan.writeRequired)
          stageAuthorityResourceOriginalNpcHpAbsolute(
            o.root.resources,
            this,
            o.actor,
            plan.damageAfter,
            current.healthDamage,
            draft,
          )
        this.#current(draft)
      } finally {
        this.#depth--
        if (this.#depth === 0) this.#draft = null
      }
    })
  }
  recoverResting(event: Readonly<ScriptRestingEvent>, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'NPC resting owner ended')
    assertScriptHostEventDispatch(o.engine, draft, event)
    draft.guard(() => {
      check(
        event.kind === 'original-resting' && event.nativeType === 7 && event.holderId === o.path,
        'actual NPC resting event required',
      )
      check(this.#draft === null || this.#draft === draft, 'NPC resting cannot borrow another draft')
      this.#draft = draft
      this.#depth++
      try {
        this.#status(draft, false)
        this.#noLeader(draft)
        let current = readAuthorityResourceOriginalNpcFatigueState(o.root.resources, o.actor, draft)
        if (current.life === 'dead') return
        check(current.life === 'conscious', 'NPC resting GetUp/status effects are unavailable')
        const nativeSeconds = (seconds ??= (
            require('./AuthorityOriginalItemDecay') as typeof import('./AuthorityOriginalItemDecay')
          ).originalItemDecayGameSeconds),
          now = nativeSeconds(apply(dateTime, o.calendar, [draft.gameClockMs()])),
          rate = readAuthorityResourceSourceNpcHealRate(o.root.resources, o.actor, draft),
          result = originalRestingRecovery(
            current.healthDamage,
            current.fatigueDamage,
            rate,
            now,
            event.scheduledAtSeconds,
          )
        if (result.writeHp)
          stageAuthorityResourceOriginalNpcHpAbsolute(
            o.root.resources,
            this,
            o.actor,
            result.healthDamage,
            current.healthDamage,
            draft,
          )
        current = readAuthorityResourceOriginalNpcFatigueState(o.root.resources, o.actor, draft)
        if (result.writeFatigue)
          stageAuthorityResourceOriginalNpcFatigueAbsolute(
            o.root.resources,
            this,
            o.actor,
            result.fatigueDamage,
            current.fatigueDamage,
            draft,
          )
        this.#current(draft, false)
      } finally {
        this.#depth--
        if (this.#depth === 0) this.#draft = null
      }
    })
  }
  recoverFatigue(event: Readonly<ScriptFatigueEvent>, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'NPC damage owner ended')
    assertScriptHostEventDispatch(o.engine, draft, event)
    draft.guard(() => {
      check(
        event.kind === 'original-fatigue' && event.nativeType === 8 && event.holderId === o.path && event.subtype === 0,
        'actual NPC fatigue event required',
      )
      check(this.#draft === null || this.#draft === draft, 'NPC recovery cannot borrow another active draft')
      this.#draft = draft
      this.#depth++
      try {
        this.#status(draft, false)
        let current = readAuthorityResourceOriginalNpcFatigueState(o.root.resources, o.actor, draft)
        if (current.life === 'dead' || current.fatigueDamage <= 0) return
        check(current.life === 'conscious', 'NPC GetUp/status transitions are not yet implemented')
        const nativeSeconds = (seconds ??= (
            require('./AuthorityOriginalItemDecay') as typeof import('./AuthorityOriginalItemDecay')
          ).originalItemDecayGameSeconds),
          now = nativeSeconds(apply(dateTime, o.calendar, [draft.gameClockMs()])),
          rate = readAuthorityResourceSourceNpcHealRate(o.root.resources, o.actor, draft)
        current = readAuthorityResourceOriginalNpcFatigueState(o.root.resources, o.actor, draft)
        const result = originalFatigueRecovery(current.fatigueDamage, rate, now, event.scheduledAtSeconds)
        if (result.writeRequired)
          stageAuthorityResourceOriginalNpcFatigueAbsolute(
            o.root.resources,
            this,
            o.actor,
            result.damageAfter,
            current.fatigueDamage,
            draft,
          )
        this.#current(draft, false)
      } finally {
        this.#depth--
        if (this.#depth === 0) this.#draft = null
      }
    })
  }
  dispose(): void {
    if (!this.#scope) return
    check(this.#draft === null, 'finish active NPC damage before disposal')
    this.#scope = null
    this.#ready = false
    owners.delete(this)
  }
}
const assertOwner = AuthoritySourceNpcScriptDamage.prototype.assertBinding
export function assertAuthoritySourceNpcScriptDamageCoordinator(
  owner: unknown,
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): void {
  check(
    owner !== null && typeof owner === 'object' && !types.isProxy(owner) && owners.has(owner),
    'genuine live Source NPC damage coordinator required',
  )
  apply(assertOwner, owner, [resources, actor, draft])
}
