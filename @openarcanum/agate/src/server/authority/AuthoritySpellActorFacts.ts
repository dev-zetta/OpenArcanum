// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Flags from '../../shared/Flags'
import Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import Spell from '../../shared/entity/components/Spell'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityCombat, { readAuthorityCombatSpellActor, type AuthorityCombatSpellActor } from './AuthorityCombat'
import AuthorityResources, { readAuthorityResourceActor, type AuthorityResourceReading } from './AuthorityResources'
import { readOriginalSpellActorState } from './OriginalSpellActorState'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'

/** An authored world has no native spell-effect or follower ledger. The policy
 * names that absence; it does not opt an actor into a retail source profile. */
export const OWNED_SPELL_FACTS_POLICY = 'owned-combat-spell-facts-v1' as const
export type OwnedSpellStorage = 'absent' | 'empty-current-component'
export interface AuthoritySpellActorFactsReading {
  readonly profile: AuthorityResourceReading['profile']
  readonly type: 15 | 16
  readonly objectFlags: number
  readonly spellFlags: number
  readonly critterFlags: number
  readonly critterFlags2: number
  readonly hitPointDamage: number
  readonly sleeping: boolean
  readonly dead: boolean
  readonly location: Readonly<{ low: number; high: number }>
}
export interface AuthoritySpellActorFactsOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly engine: ScriptEngine
  readonly resources: AuthorityResources
  readonly combat?: AuthorityCombat
  readonly ownedPolicy?: typeof OWNED_SPELL_FACTS_POLICY
  readonly spellStorage?: OwnedSpellStorage
  /** Required to mint the explicit empty-component policy at construction. */
  readonly player?: AuthorityEntity
}
export interface AuthorityOwnedSpellUseState {
  readonly facts: AuthoritySpellActorFactsReading
  readonly life: AuthorityResourceReading['life']
  readonly status: AuthorityCombatSpellActor
}
interface Reader {
  assert(resources?: AuthorityResources, spellStorage?: OwnedSpellStorage): void
  read(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthoritySpellActorFactsReading
  status(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityCombatSpellActor
  use(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOwnedSpellUseState
}
const readers = new WeakMap<AuthoritySpellActorFacts, Reader>()
const assertDraft = ScriptEngine.prototype.assertDraft,
  allocation = Manager.prototype.captureEntityAllocation
const objectBits = table('FLAGS', 0x7fffffff),
  critterBits = table('CRITTER_FLAGS', 0xffffffff),
  critter2Bits = table('CRITTER_FLAGS2', 0x07ffffff)
function table(field: string, mask: number): ReadonlyMap<string, number> {
  return new Map(projectOriginalFlags(field, mask).map((name, index) => [name, 2 ** index]))
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Spell actor facts: ${detail}`), { code: 'UNSUPPORTED_SPELL_ACTOR_FACTS' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function names(value: unknown): readonly string[] {
  check(
    value instanceof Flags && types.isSet(value._set) && !types.isProxy(value._set),
    'genuine current flag storage required',
  )
  return [...Set.prototype.values.call(value._set)]
}
function mask(values: readonly string[], bits: ReadonlyMap<string, number>): number {
  let result = 0
  for (const name of values) {
    const bit = bits.get(name)
    check(bit !== undefined, 'unmapped current object flag')
    result = (result | bit) >>> 0
  }
  return result
}
export function assertAuthoritySpellActorFacts(
  owner: AuthoritySpellActorFacts,
  resources?: AuthorityResources,
  spellStorage?: OwnedSpellStorage,
): void {
  const reader = readers.get(owner)
  check(reader, 'genuine actor-facts owner required')
  reader.assert(resources, spellStorage)
}
export function readAuthoritySpellActorFacts(
  owner: AuthoritySpellActorFacts,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthoritySpellActorFactsReading {
  const reader = readers.get(owner)
  check(reader, 'genuine actor-facts owner required')
  return reader.read(actor, draft)
}
export function readAuthorityOwnedSpellActorStatus(
  owner: AuthoritySpellActorFacts,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityCombatSpellActor {
  const reader = readers.get(owner)
  check(reader, 'genuine actor-facts owner required')
  return reader.status(actor, draft)
}
export function readAuthorityOwnedSpellUseState(
  owner: AuthoritySpellActorFacts,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOwnedSpellUseState {
  const reader = readers.get(owner)
  check(reader, 'genuine actor-facts owner required')
  return reader.use(actor, draft)
}

/** Resource identity supplies actor admission. Owned flags come from the actual
 * components and authored combat timer owner, never animation names or retail
 * constants. The source-only path keeps its existing exact catalog checks. */
export default class AuthoritySpellActorFacts {
  #options: AuthoritySpellActorFactsOptions | null
  #actors = new WeakMap<AuthorityEntity, () => void>()
  constructor(options: AuthoritySpellActorFactsOptions) {
    this.#options = Object.freeze({ ...options })
    this.#live()
    check(
      options.spellStorage === undefined ||
        options.spellStorage === 'absent' ||
        options.spellStorage === 'empty-current-component',
      'explicit owned Spell storage required',
    )
    if (options.spellStorage === 'empty-current-component') {
      check(
        options.player?.id === '0' &&
          readAuthorityResourceActor(options.resources, options.player).profile === 'owned-combat',
        'actual owned controlled allocation required for the empty-component policy',
      )
      this.#review(options.player)
    }
    readers.set(this, {
      assert: (resources, storage) => {
        this.#live()
        check(!resources || resources === this.#scope().resources, 'resource owner differs')
        check(
          storage === undefined || storage === (this.#scope().spellStorage ?? 'absent'),
          'owned Spell storage policy differs',
        )
      },
      read: (actor, draft) => this.#read(actor, draft),
      status: (actor, draft) => this.#status(actor, draft),
      use: (actor, draft) => this.#use(actor, draft),
    })
  }
  #scope(): AuthoritySpellActorFactsOptions {
    check(this.#options, 'world owner disposed')
    return this.#options
  }
  #live(): void {
    const o = this.#scope()
    check(
      o.manager instanceof Manager &&
        o.engine instanceof ScriptEngine &&
        o.map.entityManager === (o.manager as unknown),
      'actual Manager/engine world required',
    )
  }
  #review(actor: AuthorityEntity): void {
    this.#live()
    const o = this.#scope()
    let review = this.#actors.get(actor)
    if (!review) {
      const entity = actor as unknown as Entity,
        lease = allocation.call(o.manager, entity),
        spell = actor.spell,
        flags = actor.critter?.flags,
        storage = o.spellStorage ?? 'absent',
        canonical = o.manager.prototypes.get(String(actor.base.prototype)),
        canonicalSpell = canonical?.spell,
        spellFlags = spell && Reflect.get(spell, 'flags'),
        spellSet = spellFlags instanceof Flags ? spellFlags._set : null,
        spellPrototype = spell && Reflect.get(spell, '_prototype')
      check(lease.isCurrent() && sameAuthorityWorld(o.map, actor.map), 'current same-world actor allocation required')
      // Neither storage mode infers an effect ledger. An explicit empty real
      // component permits the neutral shop/social owner to retain its ABI.
      if (storage === 'absent')
        check(spell === undefined, 'owned policy has no spell-effect ledger; a Spell component is unsupported')
      else
        check(
          spell instanceof Spell && canonicalSpell instanceof Spell && names(spellFlags).length === 0,
          'explicit empty current Spell component required',
        )
      review = () => {
        check(
          lease.isCurrent() &&
            sameAuthorityWorld(o.map, actor.map) &&
            actor.spell === spell &&
            actor.critter?.flags === flags,
          'owned actor allocation or policy components changed',
        )
        if (storage === 'empty-current-component')
          check(
            spell &&
              Reflect.get(spell, 'flags') === spellFlags &&
              spellFlags instanceof Flags &&
              spellFlags._set === spellSet &&
              Reflect.get(spell, '_prototype') === spellPrototype &&
              o.manager.prototypes.get(String(actor.base.prototype)) === canonical &&
              canonical?.spell === canonicalSpell &&
              names(spellFlags).length === 0,
            'empty current Spell component, flags or canonical prototype changed',
          )
      }
      this.#actors.set(actor, review)
    }
    review()
  }
  #status(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityCombatSpellActor {
    this.#live()
    const o = this.#scope()
    if (draft) assertDraft.call(o.engine, draft)
    check(
      o.ownedPolicy === OWNED_SPELL_FACTS_POLICY && o.combat && o.combat.resources === o.resources,
      'explicit authored combat policy and matching resource owner required',
    )
    readAuthorityResourceActor(o.resources, actor, draft)
    this.#review(actor)
    return readAuthorityCombatSpellActor(o.combat, actor, draft)
  }
  #read(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthoritySpellActorFactsReading {
    this.#live()
    const o = this.#scope()
    if (draft) assertDraft.call(o.engine, draft)
    const reading = readAuthorityResourceActor(o.resources, actor, draft)
    if (reading.profile !== 'owned-combat')
      return Object.freeze({ ...readOriginalSpellActorState(o.resources, actor, draft), profile: reading.profile })
    const status = this.#status(actor, draft),
      current = names(actor.critter?.flags)
    let critterFlags = 0,
      critterFlags2 = 0
    for (const name of current) {
      const first = critterBits.get(name),
        second = critter2Bits.get(name)
      check(first !== undefined || second !== undefined, 'unmapped current critter flag')
      if (first !== undefined) critterFlags = (critterFlags | first) >>> 0
      if (second !== undefined) critterFlags2 = (critterFlags2 | second) >>> 0
    }
    check((critterFlags & 0x1000) === 0, 'owned sleeping system is not implemented')
    if (status.stunned) critterFlags = (critterFlags | 0x20) >>> 0
    let objectFlags = mask(names(actor.base.flags), objectBits)
    const id = actor.id === '0' ? '0' : actor.sourcePath,
      off = draft ? draft.objectIsOff(id) : actor.scriptOff
    if (off !== undefined) objectFlags = off ? (objectFlags | 2) >>> 0 : (objectFlags & ~2) >>> 0
    const pose = draft?.stationaryObjectPose(id),
      x = pose?.location[0] ?? actor.base.location.x,
      y = pose?.location[1] ?? actor.base.location.y
    check(
      (!pose || pose.mapId === actor.map.id) &&
        [x, y].every(value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff),
      'exact current LOCATION required',
    )
    check(actor.base.type === 'Pc' || actor.base.type === 'Npc', 'current critter type required')
    return Object.freeze({
      profile: reading.profile,
      type: actor.base.type === 'Pc' ? 15 : 16,
      objectFlags,
      spellFlags: 0,
      critterFlags,
      critterFlags2,
      hitPointDamage: (reading.maxHitPoints - reading.hitPoints) | 0,
      sleeping: false,
      dead: reading.life === 'dead',
      location: Object.freeze({ low: y, high: x }),
    })
  }
  #use(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOwnedSpellUseState {
    const facts = this.#read(actor, draft),
      status = this.#status(actor, draft),
      reading = readAuthorityResourceActor(this.#scope().resources, actor, draft)
    check(facts.profile === 'owned-combat' && reading.profile === 'owned-combat', 'authored use policy required')
    return Object.freeze({ facts, life: reading.life, status })
  }
  read(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthoritySpellActorFactsReading {
    return this.#read(actor, draft)
  }
  isProne(actor: AuthorityEntity, draft?: ScriptTransactionDraft): boolean {
    return this.#status(actor, draft).prone
  }
  dispose(): void {
    this.#options = null
    this.#actors = new WeakMap()
    readers.delete(this)
  }
}
