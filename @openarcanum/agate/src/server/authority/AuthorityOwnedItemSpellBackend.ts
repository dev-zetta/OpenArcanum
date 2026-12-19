// SPDX-License-Identifier: GPL-3.0-or-later
import type Manager from '../../shared/entity/Manager'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import type AuthorityResources from './AuthorityResources'
import AuthorityCombat, { readAuthorityCombatSpellActor } from './AuthorityCombat'
import type CharacterProgression from './CharacterProgression'
import type InventoryOwnership from './InventoryOwnership'
import type AuthorityOriginalSpellAdmissionWorld from './AuthorityOriginalSpellAdmissionWorld'
import type AuthoritySpellEyeCandy from './AuthoritySpellEyeCandy'
import type AuthorityEyeCandyPool from './AuthorityEyeCandyPool'
import type AuthorityObjectLights from './AuthorityObjectLights'
import type {
  AuthorityOriginalSpellCastingBackend,
  AuthorityOriginalSpellCastingFacts,
} from './AuthorityOriginalSpellCasting'
import type { OriginalSpell150Invocation } from './OriginalSpell150Runtime'
import AuthoritySpellActorFacts, {
  OWNED_SPELL_FACTS_POLICY,
  readAuthoritySpellActorFacts,
  type OwnedSpellStorage,
} from './AuthoritySpellActorFacts'
import AuthoritySpellHealModifiers from './AuthoritySpellHealModifiers'
import AuthorityOwnedSpellHealContext, {
  type AuthorityOwnedSpellUseEligibility,
} from './AuthorityOwnedSpellHealContext'

export interface AuthorityOwnedItemSpellBackendOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly combat: AuthorityCombat
  readonly progression: CharacterProgression
  readonly ownership: InventoryOwnership
  readonly admission: Pick<AuthorityOriginalSpellAdmissionWorld, 'rangeAllows' | 'rayAllows'>
  readonly eyeCandy: AuthoritySpellEyeCandy
  readonly overlayPool?: AuthorityEyeCandyPool
  readonly overlayLights?: AuthorityObjectLights
  /** Root selects this only from its explicit ItemSpellExecution declaration. */
  readonly spellStorage?: OwnedSpellStorage
  /** Modern world notification after the complete transaction commits. This
   * owns session invalidation; it does not guess the native registered ABI. */
  retired(parent: AuthorityEntity, target: AuthorityEntity, runId: number): void
}
const fail = (detail: string): never => {
  throw Object.assign(new Error(`Owned item spell backend: ${detail}`), { code: 'UNSUPPORTED_OWNED_ITEM_SPELL' })
}
/** Actual native150/49/1B components in an explicit authored real-time world.
 * The authored policy has no native TB, sleep, follower or spell-effect ledger.
 * Source actors keep their stricter, independent resource profiles. */
export default class AuthorityOwnedItemSpellBackend implements AuthorityOriginalSpellCastingBackend {
  #options: AuthorityOwnedItemSpellBackendOptions | null
  readonly #facts: AuthoritySpellActorFacts
  readonly #modifiers: AuthoritySpellHealModifiers
  readonly #context: AuthorityOwnedSpellHealContext
  readonly policyIdentity: string
  constructor(options: AuthorityOwnedItemSpellBackendOptions) {
    if (typeof options.retired !== 'function') fail('explicit synchronous retirement notification required')
    if (
      options.spellStorage !== undefined &&
      options.spellStorage !== 'absent' &&
      options.spellStorage !== 'empty-current-component'
    )
      fail('explicit owned Spell storage policy required')
    this.policyIdentity =
      options.spellStorage === 'empty-current-component'
        ? 'owned-combat-spell-facts-v2:empty-current-component'
        : 'owned-combat-spell-facts-v1:absent'
    this.#options = Object.freeze({ ...options })
    const common = { ...options, engine: options.scripts.engine }
    this.#facts = new AuthoritySpellActorFacts({ ...common, ownedPolicy: OWNED_SPELL_FACTS_POLICY })
    this.#modifiers = new AuthoritySpellHealModifiers({ ...common, actorFacts: this.#facts })
    this.#context = new AuthorityOwnedSpellHealContext({
      ...common,
      actorFacts: this.#facts,
      modifiers: this.#modifiers,
      policy: OWNED_SPELL_FACTS_POLICY,
    })
    this.validate()
  }
  #scope(): AuthorityOwnedItemSpellBackendOptions {
    if (!this.#options) fail('world disposed')
    return this.#options!
  }
  #read(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    const row = readAuthoritySpellActorFacts(this.#facts, actor, draft)
    if (row.profile !== 'owned-combat') fail('authored actor policy required')
    return row
  }
  validate(): void {
    const o = this.#scope()
    o.scripts.assertBindings(o.map, o.player)
    if (o.combat.resources !== o.resources || !o.combat.supported) fail('matching authored combat world required')
    o.combat.validateCurrent()
  }
  /** Only the controller's privately empty Goal lane may select this guard.
   * The genuine binding reader rechecks engine/map, current player allocation
   * lease and Base/world binding without reading any actor effect ledger. */
  validateEmptyClock(): void {
    const o = this.#scope()
    if (readAuthorityScriptsBindingMap(o.scripts, o.player) !== o.map || o.map.entityManager !== (o.manager as unknown))
      fail('empty clock world binding changed')
  }
  readUseEligibility(target: AuthorityEntity): AuthorityOwnedSpellUseEligibility {
    this.validate()
    return this.#context.readUseEligibility(target)
  }
  assertUseReady(target: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.validate()
    this.#scope().scripts.engine.assertDraft(draft)
    this.#context.assertUseReady(target, draft)
  }
  facts(draft: ScriptTransactionDraft): AuthorityOriginalSpellCastingFacts {
    const read = (actor: AuthorityEntity) => this.#read(actor, draft)
    return {
      objectType: actor => read(actor).type,
      objectFlags: actor => read(actor).objectFlags,
      objectLocation: actor => read(actor).location,
      spellFlags: actor => read(actor).spellFlags,
      critterFlags: actor => read(actor).critterFlags,
      critterFlags2: actor => read(actor).critterFlags2,
      hitPointDamage: actor => read(actor).hitPointDamage,
      isSleeping: actor => read(actor).sleeping,
      isDead: actor => read(actor).dead,
    }
  }
  initialTurnAllows(input: OriginalSpell150Invocation<AuthorityEntity>, draft: ScriptTransactionDraft): boolean {
    this.#scope().scripts.engine.assertDraft(draft)
    if (input.parent) this.#read(input.parent, draft)
    return true // actual4564E0 with this explicit real-time host policy
  }
  initialRangeAllows(
    input: OriginalSpell150Invocation<AuthorityEntity>,
    range: number,
    draft: ScriptTransactionDraft,
  ): boolean {
    if (!input.parent || !input.target) return false
    return this.#scope().admission.rangeAllows(
      {
        from: this.#read(input.parent, draft).location,
        target: input.target,
        targetLocation: this.#read(input.target, draft).location,
        range,
      },
      draft,
    )
  }
  initialRayAllows(input: OriginalSpell150Invocation<AuthorityEntity>, draft: ScriptTransactionDraft): boolean {
    if (!input.parent || !input.target) return false
    return this.#scope().admission.rayAllows(
      { parent: input.parent, target: input.target, targetLocation: this.#read(input.target, draft).location },
      draft,
    )
  }
  bypassesInitialTargetPredicate(actor: AuthorityEntity, draft: ScriptTransactionDraft): boolean {
    return this.#read(actor, draft).type === 15
  }
  isProne(actor: AuthorityEntity, draft: ScriptTransactionDraft): boolean {
    return readAuthorityCombatSpellActor(this.#scope().combat, actor, draft).prone
  }
  isConcealed(actor: AuthorityEntity, draft: ScriptTransactionDraft): boolean {
    if (this.#read(actor, draft).type !== 15) fail('non-PC concealment requires current native AID animation')
    return false // explicit owned policy has no concealment; native426E80 reads current AID for PCs and NPCs
  }
  spendActionPoints(actor: AuthorityEntity, amount: 4, draft: ScriptTransactionDraft): boolean {
    this.#read(actor, draft)
    if (amount !== 4) fail('selected AP4 required')
    return true // actual4B7CD0 returns1 before reads/writes when TB is disabled
  }
  heal(target: AuthorityEntity, amount: number, parent: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#context.prepare(parent, target, draft)
    this.#scope().combat.healHp(target.id === '0' ? '0' : target.sourcePath, amount, draft)
    this.#context.assertLivingTargetTail(target, draft)
  }
  playSpellEyeCandy(target: AuthorityEntity, spell: 150, component: 2, draft: ScriptTransactionDraft): void {
    this.#read(target, draft)
    this.#scope().eyeCandy.playComponent(target.id === '0' ? '0' : target.sourcePath, spell, component, draft)
  }
  removeOverlay(actor: AuthorityEntity, kind: 6 | 7 | 8, index: number, draft: ScriptTransactionDraft): void {
    this.#read(actor, draft)
    const pool = this.#scope().overlayPool
    if (!pool) return fail('genuine overlay slot owner required for cleanup')
    pool.stageRemoveOverlay(actor.id === '0' ? '0' : actor.sourcePath, kind, index, draft)
  }
  removeLight(actor: AuthorityEntity, index: number, draft: ScriptTransactionDraft): void {
    this.#read(actor, draft)
    const lights = this.#scope().overlayLights
    if (!lights) return fail('genuine mutable overlay-light owner required for cleanup')
    if (index !== 0 && index !== 1 && index !== 2 && index !== 3)
      return fail('overlay light index must select one of four slots')
    lights.stageOverlayLightRemoval(actor, index, draft)
  }
  notifyRetired(parent: AuthorityEntity, target: AuthorityEntity, runId: number, draft: ScriptTransactionDraft): void {
    const o = this.#scope()
    this.#read(parent, draft)
    this.#read(target, draft)
    let published = false
    draft.enlist({
      apply() {},
      rollback() {},
      publish: () => {
        if (!published) {
          published = true
          const result = this.#scope().retired(parent, target, runId)
          if (result !== undefined) {
            void Promise.resolve(result).catch(() => {})
            fail('retirement notification must return synchronously without a result')
          }
        }
      },
    })
    o.scripts.engine.assertDraft(draft)
  }
  turnBased(): boolean {
    this.#scope()
    return false
  }
  dispose(): void {
    this.#context.dispose()
    this.#modifiers.dispose()
    this.#facts.dispose()
    this.#options = null
  }
}
