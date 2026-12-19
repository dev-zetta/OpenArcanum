// SPDX-License-Identifier: GPL-3.0-or-later
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { AuthorityEntity, ActorEntity, AuthorityMap, ItemEntity } from './AuthorityTypes'
import {
  assertOriginalNpcEquipmentContent,
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentItem,
} from './OriginalNpcEquipmentContent'
import type { OriginalGroundSources } from './OriginalGroundSources'
import { readAuthorityResourceSourceAptitudeTerms, type default as AuthorityResources } from './AuthorityResources'
import {
  readInventoryNativePlanningHeld,
  assertInventoryOwnershipBindings,
  type default as InventoryOwnership,
} from './InventoryOwnership'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import { originalItemSpellHasNoAiCategories, type OriginalItemSpellContent } from './OriginalItemSpellContent'

export interface OriginalNpcRecoveryQueryBindings {
  readonly sources: OriginalGroundSources
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly actor: AuthorityEntity
  readonly player: ActorEntity
  readonly scripts: ScriptEngine
  readonly ownership: InventoryOwnership
  readonly resources: AuthorityResources
  readonly metadata: OriginalNpcEquipmentContent
}
const apply = Reflect.apply,
  capture = Manager.prototype.captureEntityAllocation,
  assertDraft = ScriptEngine.prototype.assertDraft,
  itemNames = Object.freeze(projectOriginalFlags('ITEM_FLAGS', 0x7fffff)),
  genericNames = Object.freeze(projectOriginalFlags('GENERIC_FLAGS', 0x1f))
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC recovery query: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_RECOVERY_QUERY',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function integer(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'native signed32 required',
  )
  return value
}
/** Canonical held list and Source allocation proof, not a detached kit DTO.
 * Native selection uses dense order; Off, quantity and used-up kits do not
 * filter462760's first Generic8 match. This read grants no item/action write. */
function query<T>(
  b: OriginalNpcRecoveryQueryBindings,
  draft: ScriptTransactionDraft,
  body: (
    items: readonly Readonly<{
      entity: ItemEntity
      source: OriginalNpcEquipmentItem
      slot: number
      flags: () => number
      field: (key: string) => number
      generic: () => number
    }>[],
    substitute: () => void,
    magic: () => void,
    poison: () => 0,
  ) => T,
): T {
  return draft.guard(() => {
    apply(assertDraft, b.scripts, [draft])
    assertInventoryOwnershipBindings(b.ownership, b.map, b.player)
    const raw = createAuthorityRawPlanningData(),
      leases: EntityAllocationLease[] = [],
      field = (o: unknown, k: PropertyKey) => readAuthorityRawPlanningField(raw, o, k),
      close = () => {
        assertAuthorityRawPlanningData(raw)
        for (const lease of leases) check(lease.isCurrent(), 'selected allocation expired')
        assertAuthorityRawPlanningData(raw)
      },
      source = () =>
        assertOriginalNpcEquipmentContent(b.metadata, {
          sources: b.sources,
          manager: b.manager,
          map: b.map,
          actor: b.actor,
        }),
      provider = <V>(read: () => V): V => {
        close()
        let value: V | undefined,
          error: unknown,
          failed = false
        try {
          value = read()
        } catch (e) {
          failed = true
          error = e
        }
        try {
          close()
        } catch (e) {
          if (failed) throw new AggregateError([error, e], 'Recovery provider and physical close failed')
          throw e
        }
        if (failed) throw error
        return value as V
      }
    try {
      source()
      leases.push(apply(capture, b.manager, [b.actor]) as EntityAllocationLease)
      const held = readInventoryNativePlanningHeld(b.ownership, raw, b.actor, draft),
        items = held.items.map((row, index) => {
          check(row.slot === index, 'native dense held order differs')
          const item = provider(() => readOriginalNpcEquipmentItem(b.metadata, row.entity))
          check(item, 'current item lacks captured Source')
          leases.push(provider(() => apply(capture, b.manager, [row.entity])) as EntityAllocationLease)
          check(field(field(row.entity, 'base'), 'type') === item.type, 'actual item type differs')
          return {
            entity: row.entity,
            source: item,
            slot: row.invLocation,
            flags: () => {
              const value = readAuthorityRawPlanningFlags(raw, field(field(row.entity, 'item'), 'flags'), itemNames)
              check(value === integer(item.fields.ITEM_FLAGS) >>> 0, 'item flags changed from admitted Source')
              return value
            },
            field: (key: string) => {
              const name = key === 'spellManaStore' ? 'ITEM_SPELL_MANA_STORE' : 'ITEM_AI_ACTION',
                value = integer(field(field(row.entity, 'item'), key))
              check(value === integer(item.fields[name]), 'item spell/action projection changed')
              return value
            },
            generic: () => {
              const value = readAuthorityRawPlanningFlags(
                raw,
                field(field(row.entity, 'generic'), 'flags'),
                genericNames,
              )
              check(value === integer(item.fields.GENERIC_FLAGS) >>> 0, 'Generic flags changed')
              return value
            },
          }
        }),
        substitute = () => {
          const value = b.metadata.actorSource.fields.NPC_SUBSTITUTE_INVENTORY
          check(
            value === null && field(field(b.actor, 'npc'), 'substituteInventoryId') === null,
            'reached substitute inventory requires its actual Container query',
          )
        },
        magic = () => {
          const terms = provider(() => readAuthorityResourceSourceAptitudeTerms(b.resources, b.actor, draft))
          check(
            terms.magicPoints === 0 &&
              terms.effects.every(e => e.changes.every(c => c.id !== 22)) &&
              integer(field(field(field(b.actor, 'critter'), 'stats'), 'magicPoints')) === 0,
            'reached positive/effected MagicPoints needs actual known-spell candidate selection',
          )
        },
        poison = (): 0 => {
          const terms = provider(() => readAuthorityResourceSourceAptitudeTerms(b.resources, b.actor, draft))
          check(
            integer(field(field(field(b.actor, 'critter'), 'stats'), 'poisonLevel')) === 0 &&
              terms.effects.every(e => e.changes.every(c => c.id !== 24)),
            'reached positive/effected Poison needs its actual effective status owner',
          )
          return 0
        }
      const result = body(items, substitute, magic, poison)
      provider(source)
      close()
      return result
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  })
}
/** The admitted Resource source profiles authenticate zero base Poison and
 * ordered effects. No effect may modify stat24 for this complete zero branch.
 * Positive or effected Poison is explicitly outside this read adapter. */
export function readOriginalNpcRecoveryZeroPoison(
  b: OriginalNpcRecoveryQueryBindings,
  draft: ScriptTransactionDraft,
): 0 {
  return query(b, draft, (_items, _substitute, _magic, poison) => poison())
}
export function findOriginalNpcRecoveryHealingItem(
  b: OriginalNpcRecoveryQueryBindings,
  draft: ScriptTransactionDraft,
): ItemEntity | null {
  return query(b, draft, (items, substitute) => {
    for (const row of items) if (row.source.typeId === 14 && (row.generic() & 8) !== 0) return row.entity
    substitute()
    return null
  })
}
export function readOriginalNpcRecoveryWornItem(
  b: OriginalNpcRecoveryQueryBindings,
  draft: ScriptTransactionDraft,
  slot: number,
): ItemEntity | null {
  return query(b, draft, items => items.find(row => row.slot === slot)?.entity ?? null)
}
/** Complete empty-candidate branch of CC580/CC810/CC8A0/CC930. Positive
 * candidates keep their explicit real spell/item action requirement. Empty
 * results are recomputed from current world state; no process-global cache. */
export function tryOriginalNpcRecoveryEmptySpellPool(
  b: OriginalNpcRecoveryQueryBindings,
  draft: ScriptTransactionDraft,
  category: number,
  exclusions?: Readonly<{ content: OriginalItemSpellContent; pcLeaderId: string | null }>,
): false {
  return query(b, draft, (items, _substitute, magic) => {
    check(Number.isInteger(category) && category >= 0 && category < 10, 'native recovery category0..9 required')
    const wielded = items.find(r => r.slot === 1004),
      selected = wielded && (wielded.flags() & 0x40) !== 0 ? [wielded] : items
    for (const row of selected) {
      if (row.field('spellManaStore') !== 0) {
        check(exclusions, 'reached item spell pool requires its actual candidates')
        // 4CCA30 accepts identified items or an actor with no actual PC leader.
        // Other items need the real current-AID type4/5 query before slot reads.
        check(
          (row.flags() & 1) !== 0 || exclusions.pcLeaderId === null,
          'item spell eligibility requires its actual current-AID type',
        )
        for (let slot = 1; slot <= 5; slot++) {
          // These immutable source slots have no mutable runtime writer yet.
          const id = integer(row.source.fields['ITEM_SPELL_' + slot])
          if (id !== 10000)
            check(
              originalItemSpellHasNoAiCategories(exclusions.content, id),
              'reached item spell pool requires its actual candidates',
            )
        }
      }
      if ((row.flags() & 0x200000) !== 0)
        check(
          row.field('aiAction') !== category,
          'reached native category item action requires its actual effect owner',
        )
    }
    magic()
    return false
  })
}
