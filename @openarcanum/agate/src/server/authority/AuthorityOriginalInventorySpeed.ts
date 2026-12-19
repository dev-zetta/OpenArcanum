// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type Manager from '../../shared/entity/Manager'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type InventoryOwnership from './InventoryOwnership'
import type AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthorityOriginalSpellWorld, {
  assertAuthorityOriginalInventorySpeedBindings,
  stageAuthorityOriginalInventorySpeedChanged,
  type AuthorityOriginalInventorySpeedReading,
} from './AuthorityOriginalSpellWorld'
import type { AuthorityEntity } from './AuthorityTypes'

export interface AuthorityOriginalInventorySpeedOptions {
  readonly manager: Manager
  readonly ownership: InventoryOwnership
  readonly references: AuthorityRuntimeReferences
  readonly engine: ScriptEngine
  readonly world: AuthorityOriginalSpellWorld
}
declare const inventorySpeedGrantBrand: unique symbol
/** Actual436FA0 invocation identity. No public DTO or Equipment grant can mint it. */
export interface AuthorityOriginalInventorySpeedGrant {
  readonly [inventorySpeedGrantBrand]: true
}
interface GrantBinding {
  readonly owner: WeakRef<AuthorityOriginalInventorySpeed>
  readonly actor: WeakRef<AuthorityEntity>
  readonly draft: WeakRef<ScriptTransactionDraft>
  retainedBy: object | null
  retiredBy: object | null
  retainedOwner: AuthorityOriginalInventorySpeed | null
}
const grants = new WeakMap<AuthorityOriginalInventorySpeedGrant, GrantBinding>(),
  apply = Reflect.apply,
  freeze = Object.freeze,
  isProxy = types.isProxy,
  grantGet = WeakMap.prototype.get,
  grantSet = WeakMap.prototype.set,
  grantDeref = WeakRef.prototype.deref,
  GrantWeakRef = WeakRef,
  grantLimit = Number.MAX_SAFE_INTEGER,
  assertDraft = ScriptEngine.prototype.assertDraft,
  worldIdentity = assertAuthorityOriginalInventorySpeedBindings,
  speedChanged = stageAuthorityOriginalInventorySpeedChanged
function fail(detail: string): never {
  throw Object.assign(new Error('Original inventory speed: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_INVENTORY_SPEED',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}

/**436FA0 only. The parent466D60 owner composes this real animation operation
 * before its605D0/601F0 journal. This service grants no Ammo quantity, Source
 * ancestry, item operation or UI authority. */
export default class AuthorityOriginalInventorySpeed {
  readonly #options: AuthorityOriginalInventorySpeedOptions
  #closed = false
  #busy = false
  #held = 0
  #grant: AuthorityOriginalInventorySpeedGrant | null = null
  constructor(options: AuthorityOriginalInventorySpeedOptions) {
    check(options && typeof options === 'object' && !isProxy(options), 'actual options required')
    const o = {
      manager: options.manager,
      ownership: options.ownership,
      references: options.references,
      engine: options.engine,
      world: options.world,
    }
    apply(worldIdentity, undefined, [
      o.world,
      { manager: o.manager, ownership: o.ownership, references: o.references, engine: o.engine },
    ])
    this.#options = freeze(o)
  }
  #open(): void {
    check(!this.#closed, 'speed owner disposed')
  }
  notify(actor: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalInventorySpeedReading {
    const o = this.#options
    apply(assertDraft, o.engine, [draft])
    return draft.guard(() => {
      this.#open()
      check(actor && typeof actor === 'object' && !isProxy(actor), 'actual actor required')
      check(!this.#busy, 'speed notification is nonreentrant')
      this.#busy = true
      try {
        const grant = freeze({}) as AuthorityOriginalInventorySpeedGrant
        apply(grantSet, grants, [
          grant,
          {
            owner: new GrantWeakRef(this),
            actor: new GrantWeakRef(actor),
            draft: new GrantWeakRef(draft),
            retainedBy: null,
            retiredBy: null,
            retainedOwner: null,
          },
        ])
        this.#grant = grant
        try {
          return apply(speedChanged, undefined, [
            o.world,
            grant,
            actor,
            draft,
          ]) as AuthorityOriginalInventorySpeedReading
        } finally {
          this.#grant = null
          const binding = apply(grantGet, grants, [grant]) as GrantBinding
          if (binding.retainedBy === null) binding.retiredBy = grant
        }
      } finally {
        this.#busy = false
      }
    })
  }
  /** Callback-free metadata identity only. Execution still requires the real
   * active draft and Source/Reference/common payload owner in World/Queue. */
  static assertGrant(
    grant: AuthorityOriginalInventorySpeedGrant,
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    staging: boolean,
  ): void {
    check(grant && typeof grant === 'object' && !isProxy(grant), 'actual inventory speed grant required')
    const binding = apply(grantGet, grants, [grant]) as GrantBinding | undefined,
      owner = binding && (apply(grantDeref, binding.owner, []) as AuthorityOriginalInventorySpeed | undefined)
    check(
      binding && owner && #options in owner && binding.retiredBy === null,
      'actual current private inventory speed grant required',
    )
    owner.#open()
    check(
      (binding.retainedBy === null ? binding.retainedOwner === null : binding.retainedOwner === owner) &&
        owner.#options.world === world &&
        apply(grantDeref, binding.actor, []) === actor &&
        apply(grantDeref, binding.draft, []) === draft,
      'inventory speed grant belongs to another invocation',
    )
    check(!staging || (owner.#busy && owner.#grant === grant), 'inventory speed grant is outside its actual invocation')
  }
  /** A real pending Queue Work keeps this small operation owner live through
   * its passive checks and rewind. Persistent Run state never retains a grant. */
  static retainGrant(
    grant: AuthorityOriginalInventorySpeedGrant,
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    work: object,
  ): void {
    apply(actualGrant, undefined, [grant, world, actor, draft, true])
    const binding = apply(grantGet, grants, [grant]) as GrantBinding,
      owner = apply(grantDeref, binding.owner, []) as AuthorityOriginalInventorySpeed
    check(
      work &&
        typeof work === 'object' &&
        !isProxy(work) &&
        binding.retainedBy === null &&
        binding.retiredBy === null &&
        owner.#held < grantLimit,
      'actual new inventory Work grant required',
    )
    binding.retainedOwner = owner
    binding.retainedBy = work
    owner.#held++
  }
  static releaseGrant(
    grant: AuthorityOriginalInventorySpeedGrant,
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    work: object,
  ): void {
    apply(actualGrant, undefined, [grant, world, actor, draft, false])
    const binding = apply(grantGet, grants, [grant]) as GrantBinding,
      owner = apply(grantDeref, binding.owner, []) as AuthorityOriginalInventorySpeed
    check(binding.retainedBy === work && owner.#held > 0, 'inventory grant belongs to another pending Work')
    binding.retainedBy = null
    binding.retiredBy = work
    owner.#held--
    binding.retainedOwner = null
  }
  dispose(): void {
    check(!this.#busy && this.#held === 0, 'finish pending native speed notification before disposal')
    this.#closed = true
  }
}
const actualGrant = AuthorityOriginalInventorySpeed.assertGrant
export function assertAuthorityOriginalInventorySpeedGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  staging = false,
): void {
  apply(actualGrant, undefined, [grant, world, actor, draft, staging])
}

const retainGrant = AuthorityOriginalInventorySpeed.retainGrant,
  releaseGrant = AuthorityOriginalInventorySpeed.releaseGrant
export function retainAuthorityOriginalInventorySpeedGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  work: object,
): void {
  apply(retainGrant, undefined, [grant, world, actor, draft, work])
}
export function releaseAuthorityOriginalInventorySpeedGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  work: object,
): void {
  apply(releaseGrant, undefined, [grant, world, actor, draft, work])
}
