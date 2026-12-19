// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import {
  originalTechnicalExpertise,
  type OriginalTechnicalDiscipline,
} from '../../shared/character/OriginalTechnicalExpertise'
import { refreshOriginalTechnicalEquipment } from '../../shared/character/OriginalTechnicalLearning'
import type { TechnicalDisciplineId } from '../../shared/character/CharacterDisciplines'
import { CHARACTER_SKILLS, type CharacterSkillId } from '../../shared/character/CharacterSkills'
import AuthorityScripts from './AuthorityScripts'
import InventoryOwnership from './InventoryOwnership'
import AuthorityResources, {
  readAuthorityResourceActor,
  bindAuthorityResourceExpertiseEffects,
  unbindAuthorityResourceExpertiseEffects,
  type PreparedAuthorityResources,
} from './AuthorityResources'
import AuthorityOriginalSpellWorld, {
  assertAuthorityOriginalInventorySpeedBindings,
  type AuthorityOriginalPcExpertiseSource,
} from './AuthorityOriginalSpellWorld'
import AuthorityOriginalInventorySpeed from './AuthorityOriginalInventorySpeed'
import type AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import { OriginalExpertiseContent, assertOriginalExpertiseContent } from './OriginalExpertiseContent'
import type { AuthorityEntity, ActorEntity, ItemEntity } from './AuthorityTypes'

export interface OriginalExpertiseEffect {
  readonly id: number
  readonly cause: number
}
export interface OriginalExpertiseEffectsSnapshot {
  readonly profile: 'original-manual-expertise-v1'
  readonly version: 1
  readonly sourceIdentity: string
  readonly contentIdentity: string
  readonly effects: readonly OriginalExpertiseEffect[]
}
interface Options {
  readonly world: AuthorityOriginalSpellWorld
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly ownership: InventoryOwnership
  readonly references: AuthorityRuntimeReferences
  readonly content: OriginalExpertiseContent
}
export interface PreparedOriginalExpertiseEffects extends PreparedScriptParticipant {
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
}
const sourceCapture = AuthorityOriginalSpellWorld.prototype.capturePcExpertiseSource,
  statRead = AuthorityOriginalSpellWorld.prototype.readPcExpertiseStat,
  worldOwners = AuthorityOriginalSpellWorld.prototype.sourceAttackInputOwners,
  carryRead = AuthorityOriginalSpellWorld.prototype.readCritterEffectCarryState,
  speedNotify = AuthorityOriginalInventorySpeed.prototype.notify,
  assertDraft = ScriptEngine.prototype.assertDraft,
  ruleRead = OriginalExpertiseContent.prototype.rule,
  ownerRecord = InventoryOwnership.prototype.inventoryOwnerRecord,
  containerTarget = InventoryOwnership.prototype.assertNativeScriptContainer,
  itemView = InventoryOwnership.prototype.itemView,
  nativeItem = InventoryOwnership.prototype.isNativeItem
const technicalRead = AuthorityOriginalSpellWorld.prototype.readPcTechnicalState,
  technicalPurchase = AuthorityOriginalSpellWorld.prototype.stagePcTechnicalPurchase,
  inventoryView = InventoryOwnership.prototype.inventoryOwnerView,
  itemFlags = InventoryOwnership.prototype.itemFlagsForIdentity
const resourceEffects = AuthorityResources.prototype.readOriginalEffects,
  mutateEffect = AuthorityResources.prototype.stageOriginalCritterEffect,
  npcStrength = AuthorityResources.prototype.readSourceNpcStrength
const LIMIT = 4096
function check(ok: unknown, detail: string): asserts ok {
  if (!ok) throw Object.assign(new Error('Original expertise effects: ' + detail), { code: 'UNSUPPORTED_OPERATION' })
}
function word(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain saved DATA required',
  )
  check(Reflect.ownKeys(value).length === keys.length, 'exact saved shape required')
  const out: Record<string, unknown> = {}
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    check(d && Object.hasOwn(d, 'value'), 'own DATA ' + key + ' required')
    out[key] = d.value
  }
  return out
}
export function readOriginalExpertiseEffects(value: unknown): OriginalExpertiseEffectsSnapshot {
  const d = data(value, ['profile', 'version', 'sourceIdentity', 'contentIdentity', 'effects'])
  check(
    d.profile === 'original-manual-expertise-v1' &&
      d.version === 1 &&
      [d.sourceIdentity, d.contentIdentity].every(v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)),
    'saved profile/source identities differ',
  )
  check(
    Array.isArray(d.effects) && !types.isProxy(d.effects) && Object.getPrototypeOf(d.effects) === Array.prototype,
    'dense effects required',
  )
  const count = Object.getOwnPropertyDescriptor(d.effects, 'length')!.value
  check(
    Number.isInteger(count) && count >= 0 && count <= LIMIT && Reflect.ownKeys(d.effects).length === count + 1,
    'bounded effects required',
  )
  const effects: OriginalExpertiseEffect[] = []
  for (let i = 0; i < count; i++) {
    const descriptor = Object.getOwnPropertyDescriptor(d.effects, String(i))
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'effect DATA required')
    const row = data(descriptor.value, ['id', 'cause'])
    check(
      word(row.id) && row.id >= 168 && row.id <= 175 && word(row.cause),
      'admitted effect ID and signed cause required',
    )
    effects.push(Object.freeze({ id: row.id, cause: row.cause }))
  }
  return Object.freeze({
    profile: 'original-manual-expertise-v1',
    version: 1,
    sourceIdentity: d.sourceIdentity as string,
    contentIdentity: d.contentIdentity as string,
    effects: Object.freeze(effects),
  })
}
/** Script SDK and native side-effect coordinator for admitted manual effects.
 * AuthorityResources owns the complete current E4/E5 list and its transaction;
 * this facade has no independent mutable effect journal. */
export default class AuthorityOriginalExpertiseEffects {
  readonly #o: Options
  readonly #engine: ScriptEngine
  readonly #manager: Manager
  readonly #player: ActorEntity
  readonly #source: AuthorityOriginalPcExpertiseSource
  readonly #speed: AuthorityOriginalInventorySpeed
  #reservation: object | null = null
  #closed = false
  #refreshing = false
  constructor(options: Options) {
    const fields = data(options, ['world', 'scripts', 'resources', 'ownership', 'references', 'content']),
      o = Object.freeze(fields) as unknown as Options
    check(
      o.world instanceof AuthorityOriginalSpellWorld &&
        !types.isProxy(o.world) &&
        o.scripts instanceof AuthorityScripts &&
        o.resources instanceof AuthorityResources &&
        o.ownership instanceof InventoryOwnership,
      'actual world/script/resource/inventory owners required',
    )
    const actual = worldOwners.call(o.world)
    check(
      actual.scripts === o.scripts &&
        actual.resources === o.resources &&
        actual.ownership === o.ownership &&
        actual.references === o.references,
      'expertise owners belong to another World/Input tuple',
    )
    assertOriginalExpertiseContent(o.content)
    this.#o = o
    this.#engine = actual.scripts.engine
    this.#manager = actual.manager
    this.#player = actual.player as ActorEntity
    assertAuthorityOriginalInventorySpeedBindings(o.world, {
      manager: this.#manager,
      ownership: o.ownership,
      references: o.references,
      engine: this.#engine,
    })
    this.#source = sourceCapture.call(o.world, this.#player, o.resources)
    this.#speed = new AuthorityOriginalInventorySpeed({
      world: o.world,
      manager: this.#manager,
      ownership: o.ownership,
      references: o.references,
      engine: this.#engine,
    })
    try {
      this.#live()
      bindAuthorityResourceExpertiseEffects(o.resources, this)
    } catch (error) {
      this.#speed.dispose()
      throw error
    }
  }
  #live() {
    check(!this.#closed, 'owner disposed')
    const o = this.#o,
      actual = worldOwners.call(o.world)
    check(
      actual.scripts === o.scripts &&
        actual.resources === o.resources &&
        actual.ownership === o.ownership &&
        actual.references === o.references &&
        actual.manager === this.#manager &&
        actual.player === this.#player &&
        o.scripts.engine === this.#engine,
      'world owners changed',
    )
    o.scripts.assertBindings(this.#player.map, this.#player)
    assertOriginalExpertiseContent(o.content)
    this.#source.validate()
  }
  static assertResources(
    owner: unknown,
    resources: AuthorityResources,
    actor: AuthorityEntity,
  ): asserts owner is AuthorityOriginalExpertiseEffects {
    check(
      owner &&
        typeof owner === 'object' &&
        !types.isProxy(owner) &&
        #o in owner &&
        owner.#o.resources === resources &&
        owner.#player === actor,
      'actual matching private effect owner required',
    )
    owner.#live()
  }
  static resourceContent(
    owner: unknown,
    resources: AuthorityResources,
    actor: AuthorityEntity,
  ): OriginalExpertiseContent {
    this.assertResources(owner, resources, actor)
    return owner.#o.content
  }
  /** Private-branded World services; Resource creates and retains all mutable
   * kernel ports itself. A caller DTO cannot supply stat/carry/speed callbacks. */
  static resourceMutationServices(
    owner: unknown,
    resources: AuthorityResources,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): Readonly<{ strength(): number; carryState(): number; notifyInventorySpeed(): void }> {
    check(
      owner && typeof owner === 'object' && !types.isProxy(owner) && #o in owner && owner.#o.resources === resources,
      'actual private effect coordinator required',
    )
    owner.#live()
    assertDraft.call(owner.#engine, draft)
    check(
      actor instanceof Entity &&
        actor.manager === owner.#manager &&
        owner.#manager.entities.get(actor.id) === (actor as unknown),
      'actual effect actor allocation required',
    )
    return Object.freeze({
      strength: () =>
        actor === owner.#player
          ? statRead.call(owner.#o.world, actor, 0, draft)
          : npcStrength.call(resources, actor, draft),
      carryState: () => carryRead.call(owner.#o.world, actor, draft),
      notifyInventorySpeed: () => {
        const r = speedNotify.call(owner.#speed, actor, draft)
        check(
          r.capacity === 216 && (r.nativeReturn === 0 || r.nativeReturn === 1),
          'actual native inventory speed completion required',
        )
      },
    })
  }
  #target(id: string | null, draft: ScriptTransactionDraft): AuthorityEntity {
    this.#live()
    assertDraft.call(this.#engine, draft)
    check(id !== null, 'NULL effect handle semantics require a separate native adapter')
    const candidates = [...this.#manager.entities.values()].filter(e => e.id === id || e.sourcePath === id)
    check(candidates.length <= 1, 'unique native target required')
    let actor = candidates[0]
    if (!actor) {
      const owner = ownerRecord.call(this.#o.ownership, id, draft)
      if (owner) {
        containerTarget.call(this.#o.ownership, owner.entity as AuthorityEntity, draft)
        actor = owner.entity as unknown as Entity
      } else {
        const item = itemView.call(this.#o.ownership, id, draft)
        check(item && nativeItem.call(this.#o.ownership, id, draft), 'actual pending native item required')
        actor = item.entity as unknown as Entity
      }
    }
    check(actor instanceof Entity && actor.manager === this.#manager, 'target belongs to another Manager')
    return actor as unknown as AuthorityEntity
  }
  #rows(draft?: ScriptTransactionDraft, prepared?: PreparedAuthorityResources): readonly OriginalExpertiseEffect[] {
    return resourceEffects.call(this.#o.resources, this.#player, draft, prepared)
  }
  #manuals(rows: readonly OriginalExpertiseEffect[]): readonly OriginalExpertiseEffect[] {
    return rows.filter(row => row.id >= 168 && row.id <= 175)
  }
  add(id: string | null, effect: number, cause: number, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const actor = this.#target(id, draft)
      if (actor.base.type !== 'Pc' && actor.base.type !== 'Npc') return
      check(word(effect) && word(cause), 'signed effect operands required')
      mutateEffect.call(this.#o.resources, this, actor, effect, cause, draft)
    })
  }
  remove(id: string | null, effect: number, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const actor = this.#target(id, draft)
      if (actor.base.type !== 'Pc' && actor.base.type !== 'Npc') return
      check(word(effect), 'signed effect ID required')
      mutateEffect.call(this.#o.resources, this, actor, effect, null, draft)
    })
  }
  stat(id: string | null, stat: 0 | 4, draft: ScriptTransactionDraft): number {
    const actor = this.#target(id, draft)
    if (actor.base.type !== 'Pc' && actor.base.type !== 'Npc') return 0
    check(actor === this.#player, 'Source PC stat required')
    return statRead.call(this.#o.world, actor, stat, draft)
  }
  #degrees(draft?: ScriptTransactionDraft): readonly number[] {
    return technicalRead.call(this.#o.world, this.#player, draft)?.degrees ?? this.#source.degrees
  }
  technologyPoints(actor: AuthorityEntity, draft: ScriptTransactionDraft): number | null {
    this.#live()
    assertDraft.call(this.#engine, draft)
    check(actor === this.#player, 'actual Source technology actor required')
    return technicalRead.call(this.#o.world, actor, draft)?.technologyPoints ?? null
  }
  #refreshEquipment(draft: ScriptTransactionDraft): void {
    const o = this.#o,
      select = (id: string) => {
        this.#live()
        const view = itemView.call(o.ownership, id, draft)
        check(
          view &&
            !view.destroyed &&
            view.parent === this.#player.sourcePath &&
            nativeItem.call(o.ownership, id, draft) &&
            view.entity instanceof Entity &&
            view.entity.manager === this.#manager,
          'actual current native worn item required',
        )
        return view
      }
    refreshOriginalTechnicalEquipment({
      worn: slot => {
        this.#live()
        const owner = inventoryView.call(o.ownership, this.#player.sourcePath, draft),
          matches = owner.entries.filter(row => itemView.call(o.ownership, row.id, draft)?.invLocation === slot)
        check(owner.entity === this.#player && matches.length <= 1, 'unique actual worn slot required')
        if (!matches.length) return null
        select(matches[0]!.id)
        return matches[0]!.id
      },
      withRefresh: body => {
        check(!this.#refreshing, 'technical equipment refresh is nonreentrant')
        this.#refreshing = true
        try {
          return body()
        } finally {
          this.#refreshing = false
        }
      },
      refreshLight: id => {
        const view = select(id),
          flags = itemFlags.call(o.ownership, view.entity as ItemEntity)
        //467E80 returns before every other read/write for a real nonnull item
        // with no native1E00 worn-light bits. Other branches need a light owner.
        check(
          !flags.some(flag => ['LightSmall', 'LightMedium', 'LightLarge', 'LightExtraLarge'].includes(flag)),
          'technical refresh reached unsupported worn-light recalculation',
        )
      },
      wield: (id, point) => {
        select(id)
        const attachment = id + '#' + point
        draft.initializeSourceAttachment(attachment)
        const binding = draft.attachmentBinding(attachment)
        // This first profile admits only attested empty hooks. Do not execute
        // scripts that could observe unimplemented native equipment-mode effects.
        check(
          binding === null,
          'technical refresh requires native equipment-mode Wield dispatch: ' +
            (binding?.scriptId ?? '') +
            ' at ' +
            point,
        )
        select(id)
      },
    })
    this.#live()
  }
  learn(disciplineId: TechnicalDisciplineId, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      this.#live()
      assertDraft.call(this.#engine, draft)
      technicalPurchase.call(this.#o.world, this.#player, 'discipline', disciplineId, draft)
      this.#refreshEquipment(draft)
    })
  }
  purchaseSkill(skillId: CharacterSkillId, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      this.#live()
      assertDraft.call(this.#engine, draft)
      technicalPurchase.call(this.#o.world, this.#player, 'skill', skillId, draft)
      check(
        CHARACTER_SKILLS.some(row => row.id === skillId),
        'known purchased skill required',
      )
      if (CHARACTER_SKILLS.find(row => row.id === skillId)!.group === 'tech') this.#refreshEquipment(draft)
    })
  }
  expertise(id: string | null, discipline: number, draft: ScriptTransactionDraft): number {
    return draft.guard(() => {
      const actor = this.#target(id, draft)
      check(
        actor === this.#player && Number.isInteger(discipline) && discipline >= 0 && discipline < 8,
        'Source PC and discipline0..7 required',
      )
      const degrees = this.#degrees(draft)
      return originalTechnicalExpertise(
        discipline as OriginalTechnicalDiscipline,
        index => degrees[index]!,
        () => statRead.call(this.#o.world, actor, 4, draft),
        () =>
          this.#manuals(this.#rows(draft)).map(row => ({
            cause: row.cause,
            changes: ruleRead.call(this.#o.content, row.id).expertise,
          })),
      )
    })
  }
  projection(): Readonly<{ profile: 'original-expertise-v1'; values: readonly number[] }> {
    this.#live()
    const degrees = this.#degrees(),
      rows = this.#manuals(this.#rows()),
      values = Array.from({ length: 8 }, (_, id) =>
        originalTechnicalExpertise(
          id as OriginalTechnicalDiscipline,
          index => degrees[index]!,
          () => statRead.call(this.#o.world, this.#player, 4),
          () => rows.map(row => ({ cause: row.cause, changes: ruleRead.call(this.#o.content, row.id).expertise })),
        ),
      )
    return Object.freeze({ profile: 'original-expertise-v1', values: Object.freeze(values) })
  }
  snapshot(): OriginalExpertiseEffectsSnapshot {
    this.#live()
    check(!this.#reservation, 'effect operation outstanding')
    return readOriginalExpertiseEffects({
      profile: 'original-manual-expertise-v1',
      version: 1,
      sourceIdentity: this.#source.identity,
      contentIdentity: this.#o.content.identity,
      effects: this.#manuals(this.#rows()),
    })
  }
  /** Saved manual section is a checked projection, never another state writer. */
  prepareRestore(value: unknown, resources: PreparedAuthorityResources): PreparedOriginalExpertiseEffects {
    this.#live()
    check(!this.#reservation, 'effect operation outstanding')
    const image = readOriginalExpertiseEffects(value)
    check(
      image.sourceIdentity === this.#source.identity && image.contentIdentity === this.#o.content.identity,
      'saved Source or effect rules differ',
    )
    for (const row of image.effects) ruleRead.call(this.#o.content, row.id)
    const projection = () =>
      check(
        JSON.stringify(image.effects) === JSON.stringify(this.#manuals(this.#rows(undefined, resources))),
        'saved manual projection differs from canonical resource effects',
      )
    projection()
    const token = {}
    this.#reservation = token
    let phase: 'preparing' | 'applied' | 'undone' | 'published' | 'discarded' = 'preparing'
    const current = () => {
        this.#live()
        check(this.#reservation === token, 'effect restore superseded')
      },
      release = () => {
        this.#reservation = null
      }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => {
        current()
        check(phase === 'preparing', 'effect projection restore baseline changed')
        projection()
      },
      apply: () => {
        current()
        check(phase === 'preparing', 'effect projection restore replay')
        phase = 'applied'
      },
      preflightRollback: () => {
        current()
        check(phase === 'preparing' || phase === 'applied', 'effect projection restore expired')
      },
      rollback: () => {
        current()
        phase = 'undone'
      },
      publish: () => {
        current()
        check(phase === 'applied', 'effect projection restore not applied')
        phase = 'published'
        release()
      },
      discard: () => {
        if (phase === 'published' || phase === 'discarded') return
        check(phase !== 'applied', 'rewind effect restore before discard')
        phase = 'discarded'
        release()
      },
    })
  }
  dispose() {
    check(!this.#reservation, 'finish effect operation before disposal')
    unbindAuthorityResourceExpertiseEffects(this.#o.resources, this)
    this.#speed.dispose()
    this.#closed = true
  }
}
