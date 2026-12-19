// SPDX-License-Identifier: GPL-3.0-or-later
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import CharacterProgression from './CharacterProgression'
import AuthorityResources, { readAuthorityResourceActor } from './AuthorityResources'
import AuthoritySpellActorFacts, {
  assertAuthoritySpellActorFacts,
  readAuthoritySpellActorFacts,
} from './AuthoritySpellActorFacts'
import type { AuthorityEntity } from './AuthorityTypes'

export interface AuthoritySpellHealModifiersOptions {
  readonly engine: ScriptEngine
  readonly player: AuthorityEntity
  readonly resources: AuthorityResources
  readonly progression: CharacterProgression
  readonly actorFacts: AuthoritySpellActorFacts
}
export interface AuthoritySpellHealModifiersReading {
  readonly flags: 0
}
const assertDraft = ScriptEngine.prototype.assertDraft,
  validate = CharacterProgression.prototype.validateCurrent,
  stateForDraft = CharacterProgression.prototype.stateForDraft,
  effective = CharacterProgression.prototype.effectiveSkill
const readers = new WeakMap<
  AuthoritySpellHealModifiers,
  {
    assert(resources?: AuthorityResources): void
    read(
      parent: AuthorityEntity,
      target: AuthorityEntity,
      draft: ScriptTransactionDraft,
    ): AuthoritySpellHealModifiersReading
    current(parent: AuthorityEntity, target: AuthorityEntity): AuthoritySpellHealModifiersReading
  }
>()
function fail(detail: string): never {
  throw Object.assign(new Error(`Spell Heal modifiers: ${detail}`), { code: 'UNSUPPORTED_SPELL_HEAL_MODIFIERS' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export function assertAuthoritySpellHealModifiers(
  owner: AuthoritySpellHealModifiers,
  resources?: AuthorityResources,
): void {
  const reader = readers.get(owner)
  check(reader, 'genuine modifier owner required')
  reader.assert(resources)
}
export function readAuthoritySpellHealModifiers(
  owner: AuthoritySpellHealModifiers,
  parent: AuthorityEntity,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthoritySpellHealModifiersReading {
  const reader = readers.get(owner)
  check(reader, 'genuine modifier owner required')
  return reader.read(parent, target, draft)
}
/** Owner-private capability projection only. It performs actual current reads
 * but grants no transaction, run, source item or deferred guard. */
export function readAuthoritySpellHealModifiersCurrent(
  owner: AuthoritySpellHealModifiers,
  parent: AuthorityEntity,
  target: AuthorityEntity,
): AuthoritySpellHealModifiersReading {
  const reader = readers.get(owner)
  check(reader, 'genuine modifier owner required')
  return reader.current(parent, target)
}
/** Actual45F9D0 first reads effective Backstab4. Exactly zero returns before
 * facing, weapon training, see or hear. Higher levels require those delegates;
 * absent skill rules or raw training zero do not establish this branch. */
export default class AuthoritySpellHealModifiers {
  #options: AuthoritySpellHealModifiersOptions | null
  constructor(options: AuthoritySpellHealModifiersOptions) {
    this.#options = Object.freeze({ ...options })
    this.#live()
    readers.set(this, {
      assert: resources => {
        this.#live()
        check(!resources || resources === this.#scope().resources, 'resource owner differs')
      },
      read: (parent, target, draft) => this.#read(parent, target, draft),
      current: (parent, target) => {
        this.#zero(parent, target)
        return Object.freeze({ flags: 0 as const })
      },
    })
  }
  #scope(): AuthoritySpellHealModifiersOptions {
    check(this.#options, 'world owner disposed')
    return this.#options
  }
  #live(): void {
    const o = this.#scope()
    check(
      o.engine instanceof ScriptEngine &&
        o.progression instanceof CharacterProgression &&
        o.progression.actor === o.player,
      'actual player progression/engine required',
    )
    assertAuthoritySpellActorFacts(o.actorFacts, o.resources)
    readAuthorityResourceActor(o.resources, o.player)
    validate.call(o.progression)
  }
  #zero(parent: AuthorityEntity, target: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    this.#live()
    const o = this.#scope()
    check(parent === o.player && parent.id === '0' && parent.base.type === 'Pc', 'controlled player parent required')
    readAuthoritySpellActorFacts(o.actorFacts, parent, draft)
    readAuthoritySpellActorFacts(o.actorFacts, target, draft)
    const state = stateForDraft.call(o.progression, draft),
      value = effective.call(o.progression, 'backstab', state)
    check(value !== null, 'canonical effective Backstab provider unavailable')
    check(value === 0, 'nonzero effective Backstab requires native facing and perception delegates')
  }
  #read(
    parent: AuthorityEntity,
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): AuthoritySpellHealModifiersReading {
    this.#live()
    const o = this.#scope()
    assertDraft.call(o.engine, draft)
    return draft.guard(() => {
      this.#zero(parent, target, draft)
      // Review only the reached branch condition. Resource damage may change
      // later in this draft; it is read through its own canonical owner.
      let applied = false,
        closed = false
      const review = () => {
        check(!closed, 'modifier receipt expired')
        this.#zero(parent, target)
      }
      draft.enlist(
        Object.freeze({
          rollbackBarrier: true,
          preflightApply: review,
          apply: () => {
            review()
            applied = true
          },
          preflightRollback: () => {
            if (applied) review()
          },
          rollback: () => {
            if (applied) review()
            closed = true
          },
          publish: () => {
            check(applied, 'unapplied modifier publication')
            review()
            closed = true
          },
          discard: () => {
            check(!applied, 'applied modifier cannot discard')
            closed = true
          },
        }),
      )
      return Object.freeze({ flags: 0 as const })
    })
  }
  read(
    parent: AuthorityEntity,
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): AuthoritySpellHealModifiersReading {
    return this.#read(parent, target, draft)
  }
  dispose(): void {
    this.#options = null
    readers.delete(this)
  }
}
