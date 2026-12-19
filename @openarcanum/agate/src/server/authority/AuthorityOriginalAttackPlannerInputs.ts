// SPDX-License-Identifier: GPL-3.0-or-later
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type { AuthorityOriginalAttackPlanningCapture } from './AuthorityOriginalAttackNative'
import { readInventoryNativePlanningHeld, type InventoryNativePlanningHeld } from './InventoryOwnership'
import {
  createAuthorityRawPlanningData,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import {
  captureAuthorityResourcePlanningLife,
  assertAuthorityResourcePlanningLife,
  discardAuthorityResourcePlanningLife,
  type AuthorityResourcePlanningLifeCapture,
} from './AuthorityResources'
import {
  assertOriginalSocialCatalog,
  originalSocialActor,
  originalSocialIntCell,
} from '../dialogue/OriginalSocialCatalog'
import {
  reviewOriginalSourceNpcPlanningProfile,
  type OriginalSourceNpcPlanningProfile,
} from './OriginalSourceNpcCombatProfiles'
import { assertOriginalGroundSources } from './OriginalGroundSources'
import { readAuthorityOriginalSourceAttackInputPlanningContent } from './AuthorityOriginalSourceAttackInputs'

export interface AuthorityOriginalAttackPlannerReading {
  readonly profile: OriginalSourceNpcPlanningProfile['plannerProfile']
  readonly actorId: string
  readonly sourcePath: string
  readonly strength: number
  readonly fireResistance: number
  readonly avoidFire: boolean
  readonly heldCount: number
  readonly equipment: readonly Readonly<{ slot: number; itemId: string | null; type: string | null }>[]
}
export interface AuthorityOriginalAttackPlannerReservation {
  readonly reading: AuthorityOriginalAttackPlannerReading
  assertPreMotion(): void
  /** Actual inner world undo, before Engine.state is restored; execution
   * metadata only here is not a full Script-state or operation verdict. */
  assertBeforeEngineUndo(): void
  dispose(): void
}
type NativeRoutes = Pick<
  typeof import('./AuthorityOriginalAttackNative'),
  | 'readAuthorityOriginalAttackNativeBindings'
  | 'readAuthorityOriginalAttackNativeActivePlanning'
  | 'readAuthorityOriginalAttackNativePlanningActorState'
  | 'assertAuthorityOriginalAttackNativePlanningActorState'
  | 'readAuthorityOriginalAttackNativePlanningMovementTerms'
>
let nativeRoutes: Readonly<NativeRoutes> | undefined
const freeze = Object.freeze,
  apply = Reflect.apply,
  deref = WeakRef.prototype.deref,
  own = Object.getOwnPropertyDescriptor,
  captureScript = ScriptEngine.prototype.captureNativePlanningState,
  assertScript = ScriptEngine.prototype.assertNativePlanningState,
  scriptMetadata = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
  releaseScript = ScriptEngine.prototype.releaseNativePlanningState
function methods(): Readonly<NativeRoutes> {
  if (!nativeRoutes) {
    const m = require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative')
    nativeRoutes = freeze({
      readAuthorityOriginalAttackNativeBindings: m.readAuthorityOriginalAttackNativeBindings,
      readAuthorityOriginalAttackNativeActivePlanning: m.readAuthorityOriginalAttackNativeActivePlanning,
      readAuthorityOriginalAttackNativePlanningActorState: m.readAuthorityOriginalAttackNativePlanningActorState,
      assertAuthorityOriginalAttackNativePlanningActorState: m.assertAuthorityOriginalAttackNativePlanningActorState,
      readAuthorityOriginalAttackNativePlanningMovementTerms: m.readAuthorityOriginalAttackNativePlanningMovementTerms,
    })
  }
  return nativeRoutes
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original Source attack planner inputs: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_PLANNER_INPUTS',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function i32(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'signed32 planner operand required',
  )
  return value
}
function sameHeld(a: InventoryNativePlanningHeld, b: InventoryNativePlanningHeld): void {
  check(
    a.actor === b.actor &&
      a.ownerId === b.ownerId &&
      a.inventoryIndex === b.inventoryIndex &&
      a.items.length === b.items.length,
    'canonical planning holder changed',
  )
  for (let i = 0; i < a.items.length; i++) {
    const x = a.items[i]!,
      y = b.items[i]!
    check(
      x.id === y.id && x.slot === y.slot && x.invLocation === y.invLocation && x.entity === y.entity,
      'canonical dense inventory membership/order/location changed',
    )
  }
}
/** A cleared cell prevents retained terminal receipts from retaining world
 * graphs. Reading is immutable scalar data; no function-string serialization. */
function facade(implementation: AuthorityOriginalAttackPlannerReservation): AuthorityOriginalAttackPlannerReservation {
  const cell: { current: AuthorityOriginalAttackPlannerReservation | null } = { current: implementation },
    reading = implementation.reading,
    current = () => {
      check(cell.current, 'planner input reservation disposed')
      return cell.current
    }
  return freeze({
    reading,
    assertPreMotion: () => current().assertPreMotion(),
    assertBeforeEngineUndo: () => current().assertBeforeEngineUndo(),
    dispose() {
      const value = cell.current
      cell.current = null
      value?.dispose()
    },
  })
}
/** Called only from the real Native body at its reached planning leaf. The
 * owner/capture bind comes before all input suppliers. This is a read set;
 * Route, complete PlanningImage and common search budget remain independent. */
export function captureAuthorityOriginalAttackPlannerInputs(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackPlannerReservation {
  const n = methods(),
    o = n.readAuthorityOriginalAttackNativeBindings(native)
  check(
    n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual current Native planning capture required',
  )
  const state = n.readAuthorityOriginalAttackNativePlanningActorState(native, capture, draft),
    content = readAuthorityOriginalSourceAttackInputPlanningContent(o.inputs, o.world, native),
    raw = createAuthorityRawPlanningData(),
    allocations: EntityPlanningAllocationStamp[] = [],
    registry = o.manager.entities
  let life: AuthorityResourcePlanningLifeCapture | undefined,
    script: ReturnType<ScriptEngine['captureNativePlanningState']> | undefined,
    disposed = false
  const dispose = () => {
    if (disposed) return
    disposed = true
    const errors: unknown[] = []
    if (script)
      try {
        apply(releaseScript, o.engine, [script.proof])
      } catch (error) {
        errors.push(error)
      }
    if (life)
      try {
        discardAuthorityResourcePlanningLife(life.proof, o.resources)
      } catch (error) {
        errors.push(error)
      }
    for (let i = 0; i < allocations.length; i++)
      try {
        disposeManagerPlanningAllocation(o.manager, allocations[i]!)
      } catch (error) {
        errors.push(error)
      }
    allocations.length = 0
    disposeAuthorityRawPlanningData(raw)
    if (errors.length) throw new AggregateError(errors, 'Native planner input disposal failed')
  }
  try {
    assertOriginalSocialCatalog(o.catalog)
    assertOriginalGroundSources(content.sources)
    const source = originalSocialActor(o.catalog, o.actor.sourcePath),
      profile = reviewOriginalSourceNpcPlanningProfile(o.catalog, o.actor.sourcePath)
    check(source.mapId === o.map.id, 'actual selected Source map required')
    const original = content.sources.maps
      .find(row => row.mapId === o.map.id)
      ?.proof.objects.find(row => row.census.relativePath === source.sourcePath)
    check(
      original &&
        original.census.prototypeId === profile.prototypeId &&
        JSON.stringify(original.effectiveFields.RESISTANCE_IDX) === JSON.stringify(source.fields.RESISTANCE_IDX),
      'Ground/Social resistance provenance differs',
    )
    script = apply(captureScript, o.engine, [draft]) as ReturnType<ScriptEngine['captureNativePlanningState']>
    check(
      !script.values.pendingTravel && !script.values.pendingRegistration,
      'planner inputs cannot mix travel or registration',
    )
    const held = readInventoryNativePlanningHeld(o.ownership, raw, o.actor, draft)
    allocations.push(captureManagerPlanningAllocation(o.manager, o.actor as unknown as Entity, registry))
    for (let i = 0; i < held.items.length; i++)
      allocations.push(
        captureManagerPlanningAllocation(o.manager, held.items[i]!.entity as unknown as Entity, registry),
      )
    life = captureAuthorityResourcePlanningLife(o.resources, draft, [o.actor])
    check(
      life.rows.length === 1 &&
        life.rows[0]!.status === 'available' &&
        life.rows[0]!.profile === profile.resourceProfile,
      'genuine canonical Source Resource state required',
    )
    const terms = n.readAuthorityOriginalAttackNativePlanningMovementTerms(native, capture, draft),
      actor = terms.actor,
      cell = originalSocialIntCell(source, 'RESISTANCE_IDX', 1),
      base = cell.kind === 'value' ? i32(cell.value) : 0
    check(
      actor.actorId === o.actor.id &&
        actor.sourcePath === o.actor.sourcePath &&
        actor.prototypeId === profile.prototypeId &&
        actor.resourceProfile === profile.resourceProfile,
      'Native actor/source term tuple differs',
    )
    check(i32(actor.baseFire) === base, 'actual actor fire cell differs from complete Source')
    const strength = i32(actor.strength),
      equipment: AuthorityOriginalAttackPlannerReading['equipment'][number][] = [],
      equipmentTerms = terms.equipment
    let fire = base
    check(equipmentTerms.length === 9, 'complete native equipment slot reading required')
    for (let i = 0; i < 9; i++) {
      const slot = (1000 + i) as 1000 | 1001 | 1002 | 1003 | 1004 | 1005 | 1006 | 1007 | 1008,
        row = equipmentTerms[i]!,
        first = held.items.find(item => item.invLocation === slot)
      check(
        row.slot === slot && row.itemId === (first?.id ?? null),
        'Native first worn result differs from canonical dense inventory',
      )
      equipment.push(freeze({ slot, itemId: row.itemId, type: row.type }))
      if (row.type !== 'Armor') continue
      check(
        'magicTechComplexity' in row && i32(row.magicTechComplexity) === 0,
        'Armor complexity requires the complete native aptitude owner',
      )
      check('fire' in row && 'magicFire' in row, 'actual native7 Armor fire cells required')
      fire = (fire + i32(row.fire)) | 0
      fire = (fire + i32(row.magicFire)) | 0
    }
    fire = Math.max(0, Math.min(95, fire))
    const reading: AuthorityOriginalAttackPlannerReading = freeze({
      profile: profile.plannerProfile,
      actorId: actor.actorId,
      sourcePath: actor.sourcePath,
      strength,
      fireResistance: fire,
      avoidFire: fire < 45 && strength !== 0,
      heldCount: held.inventoryIndex,
      equipment: freeze(equipment),
    })
    const assert = (innerUndo: boolean) => {
      check(!disposed && life && script, 'planner input reservation retired')
      n.assertAuthorityOriginalAttackNativePlanningActorState(
        native,
        capture,
        state,
        draft,
        innerUndo ? 'outer-undo' : 'pre-motion',
      )
      assertAuthorityRawPlanningData(raw)
      const current = createAuthorityRawPlanningData()
      try {
        sameHeld(held, readInventoryNativePlanningHeld(o.ownership, current, o.actor, draft))
        assertAuthorityRawPlanningData(current)
      } finally {
        disposeAuthorityRawPlanningData(current)
      }
      assertManagerPlanningAllocation(o.manager, allocations[0]!, o.actor as unknown as Entity, registry)
      for (let i = 0; i < held.items.length; i++)
        assertManagerPlanningAllocation(
          o.manager,
          allocations[i + 1]!,
          held.items[i]!.entity as unknown as Entity,
          registry,
        )
      assertAuthorityResourcePlanningLife(life.proof, o.resources, draft)
      if (innerUndo) apply(scriptMetadata, o.engine, [script.proof, draft])
      else apply(assertScript, o.engine, [script.proof, draft])
      assertAuthorityRawPlanningData(raw)
    }
    assert(false)
    return facade({
      reading,
      assertPreMotion: () => assert(false),
      assertBeforeEngineUndo: () => assert(true),
      dispose,
    })
  } catch (error) {
    try {
      dispose()
    } catch (cleanup) {
      throw new AggregateError([error, cleanup], 'Native planner input capture/disposal failed')
    }
    throw error
  }
}
