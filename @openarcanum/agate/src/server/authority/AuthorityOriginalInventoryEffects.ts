// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type Manager from '../../shared/entity/Manager'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import InventoryOwnership from './InventoryOwnership'
import type AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthorityAmmo, { readAuthorityAmmoOwnerIdentity } from './AuthorityAmmo'
import AuthorityOriginalSpellWorld, {
  assertAuthorityOriginalInventorySpeedBindings,
} from './AuthorityOriginalSpellWorld'
import AuthorityOriginalInventorySpeed from './AuthorityOriginalInventorySpeed'
import AuthorityOriginalInventoryPresentation, {
  assertAuthorityOriginalInventoryPresentation,
} from './AuthorityOriginalInventoryPresentation'
import type { AuthorityEntity } from './AuthorityTypes'

export interface AuthorityOriginalInventoryEffectsOptions {
  readonly manager: Manager
  readonly ownership: InventoryOwnership
  readonly references: AuthorityRuntimeReferences
  readonly engine: ScriptEngine
  readonly ammo: AuthorityAmmo
  readonly world: AuthorityOriginalSpellWorld
  readonly presentation: AuthorityOriginalInventoryPresentation
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  isProxy = types.isProxy,
  assertDraft = ScriptEngine.prototype.assertDraft,
  ownerRecord = InventoryOwnership.prototype.inventoryOwnerRecord,
  ammoIdentity = readAuthorityAmmoOwnerIdentity,
  worldIdentity = assertAuthorityOriginalInventorySpeedBindings,
  speedChanged = AuthorityOriginalInventorySpeed.prototype.notify,
  speedDispose = AuthorityOriginalInventorySpeed.prototype.dispose,
  journalIdentity = assertAuthorityOriginalInventoryPresentation,
  journalStage = AuthorityOriginalInventoryPresentation.prototype.stageAfterSpeedRecalculation
function fail(detail: string): never {
  throw Object.assign(new Error('Original inventory effects: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_INVENTORY_EFFECT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}

/** Real466D60 for common-pool not-found or the genuine generic Run payload.
 * Other matching lanes and independent motion remain unavailable. The new
 * grant is private Effects identity; Equipment authority is never borrowed. */
export default class AuthorityOriginalInventoryEffects {
  readonly #options: AuthorityOriginalInventoryEffectsOptions
  readonly #speed: AuthorityOriginalInventorySpeed
  #closed = false
  #busy = false
  #nullCalls = 0
  #queries = 0
  #completed = 0
  constructor(options: AuthorityOriginalInventoryEffectsOptions) {
    check(options && typeof options === 'object' && !isProxy(options), 'actual options required')
    const o = {
      manager: options.manager,
      ownership: options.ownership,
      references: options.references,
      engine: options.engine,
      ammo: options.ammo,
      world: options.world,
      presentation: options.presentation,
    }
    apply(ammoIdentity, undefined, [o.ammo, o.ownership])
    apply(worldIdentity, undefined, [
      o.world,
      { manager: o.manager, ownership: o.ownership, references: o.references, engine: o.engine },
    ])
    apply(journalIdentity, undefined, [o.presentation, o.ownership, o.manager, o.engine, o.references, o.ammo])
    this.#speed = new AuthorityOriginalInventorySpeed({
      manager: o.manager,
      ownership: o.ownership,
      references: o.references,
      engine: o.engine,
      world: o.world,
    })
    this.#options = freeze({
      manager: o.manager,
      ownership: o.ownership,
      references: o.references,
      engine: o.engine,
      ammo: o.ammo,
      world: o.world,
      presentation: o.presentation,
    })
  }
  #open(): void {
    check(!this.#closed, 'effects owner disposed')
  }
  /** Matches AuthorityAmmoNativeBindings.inventoryChanged exactly. Null must
   * return before Source/Reference/object/UI lookup, including the second call
   * of transfer-to-null. Never deduplicate equal nonnull IDs. */
  inventoryChanged(id: string | null, draft: ScriptTransactionDraft): void {
    this.#open()
    apply(assertDraft, this.#options.engine, [draft])
    return draft.guard(() => {
      if (id === null) {
        this.#nullCalls++
        return
      }
      check(!this.#busy, 'inventory completion is nonreentrant')
      this.#busy = true
      try {
        const o = this.#options
        apply(ammoIdentity, undefined, [o.ammo, o.ownership])
        check(
          typeof id === 'string' && id.length > 0 && id.length <= 2048,
          'bounded native recipient identity required',
        )
        const normalized = id === o.ownership.actor.id ? o.ownership.actor.sourcePath : id,
          row = apply(ownerRecord, o.ownership, [normalized, draft]) as ReturnType<
            InventoryOwnership['inventoryOwnerRecord']
          >,
          actor = row?.entity
        // The normal SDK recipient/actor profile is PC/NPC/Container. A trusted
        // explicit raw-pile invocation still requires a separate UI subject
        // adapter; it is not normalized to its physical parent here.
        check(
          actor && ['Pc', 'Npc', 'Container'].includes(actor.base.type),
          'native inventory completion reached an unsupported object/UI subject',
        )
        const reading = apply(speedChanged, this.#speed, [actor as AuthorityEntity, draft]) as ReturnType<
          AuthorityOriginalInventorySpeed['notify']
        >
        check(
          (reading.nativeReturn === 0 || reading.nativeReturn === 1) && reading.capacity === 216,
          'actual common native completion required',
        )
        this.#queries++
        // Native436FA0 completed first. The journal performs actual controlled
        // handle comparison, then605D0() and601F0(original recipient), in order.
        apply(journalStage, o.presentation, [normalized, draft])
        this.#completed++
      } finally {
        this.#busy = false
      }
    })
  }
  diagnostics() {
    this.#open()
    return freeze({
      profile: 'source-common216-inventory-notification-v2' as const,
      nullCalls: this.#nullCalls,
      speedQueries: this.#queries,
      completed: this.#completed,
    })
  }
  static assert(
    value: unknown,
    ownership: InventoryOwnership,
    engine: ScriptEngine,
    references: AuthorityRuntimeReferences,
    world: AuthorityOriginalSpellWorld,
  ): void {
    check(
      value && typeof value === 'object' && !isProxy(value) && #options in value,
      'actual private inventory effects owner required',
    )
    value.#open()
    const o = value.#options
    check(
      o.ownership === ownership && o.engine === engine && o.references === references && o.world === world,
      'inventory effects belong to another world',
    )
    apply(worldIdentity, undefined, [world, { manager: o.manager, ownership, engine, references }])
  }
  dispose(): void {
    check(!this.#busy, 'finish native inventory completion before disposal')
    apply(speedDispose, this.#speed, [])
    this.#closed = true
  }
}
const actualInventoryEffects = AuthorityOriginalInventoryEffects.assert
export function assertAuthorityOriginalInventoryEffects(
  value: unknown,
  ownership: InventoryOwnership,
  engine: ScriptEngine,
  references: AuthorityRuntimeReferences,
  world: AuthorityOriginalSpellWorld,
): asserts value is AuthorityOriginalInventoryEffects {
  apply(actualInventoryEffects, undefined, [value, ownership, engine, references, world])
}
