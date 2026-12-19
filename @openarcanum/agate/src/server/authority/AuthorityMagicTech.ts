// SPDX-License-Identifier: GPL-3.0-or-later
import Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import { creationMagicTechPoints } from '../../shared/character/CharacterCreation'
import { readCharacterSkillsState } from '../../shared/character/CharacterSkills'
import { originalItemEffectiveness, originalMagicTechAptitude } from '../../shared/character/MagicTech'
import { assertMagicTechRules, type MagicTechRules } from '../../shared/character/MagicTechRules'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import CharacterProgression from './CharacterProgression'
import { authorityEntities, authorityMapId, authorityMaps, sameAuthorityWorld } from './AuthorityWorldScope'
import type { ActorEntity, AuthorityEntity, AuthorityMap } from './AuthorityTypes'

export interface ItemComplexityProof {
  readonly value: number
  validate(): void
}
interface Options {
  readonly map: AuthorityMap
  readonly player: ActorEntity
  readonly progression: CharacterProgression
  readonly rules: MagicTechRules
  assertDraft(draft: ScriptTransactionDraft): void
  itemComplexity(id: string, draft: ScriptTransactionDraft): ItemComplexityProof | null
}
interface BoundActor {
  readonly entity: AuthorityEntity
  readonly validate: () => void
  readonly points: readonly [number, number] | null
}
interface PendingRead {
  readonly checks: (() => void)[]
  readonly liveBuild: string
  readonly draft: WeakRef<ScriptTransactionDraft>
  sealed?: { readonly stagedBuild: string }
  applied: boolean
}
const failure = (detail: string) =>
  Object.assign(new Error(`Original magick/technology unavailable: ${detail}`), { code: 'MAGIC_TECH_UNAVAILABLE' })
const signed = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const sync = <T>(value: T): T => {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    throw failure('host operation must finish synchronously')
  }
  return value
}

/** World-owned original formula over explicitly declared owned inputs. Actual
 * retail stat effects/sector suppliers need their own reviewed profile. This
 * service never treats an unknown critter or missing sector as aptitude zero. */
export default class AuthorityMagicTech {
  private readonly actors = new Map<string, BoundActor>()
  private readonly sectors = new Map<string, number>()
  private readonly tokens = new WeakMap<ScriptTransactionDraft, object>()
  private readonly pending = new Map<object, PendingRead>()
  private disposed = false
  constructor(private readonly options: Options) {
    assertMagicTechRules(options.rules)
    const { map, player, progression, rules } = options
    const manager = map.entityManager as unknown
    if (
      !(manager instanceof Manager) ||
      !(progression instanceof CharacterProgression) ||
      progression.actor !== player ||
      !progression.supported ||
      !progression.skillRules ||
      player.id !== rules.player.id ||
      player.sourcePath !== rules.player.sourcePath ||
      player.base.type !== 'Pc'
    )
      throw failure('explicit canonical character skills and genuine world are required')
    const entities = authorityEntities(map)
    const bind = (id: string, entity: AuthorityEntity, points: readonly [number, number] | null) => {
      if (
        !(entity instanceof Entity) ||
        entity.manager !== manager ||
        !entity.critter ||
        !sameAuthorityWorld(map, entity.map)
      )
        throw failure('genuine critter allocation is required')
      const lease = manager.captureEntityAllocation(entity),
        base = entity.base,
        critter = entity.critter,
        prototype = entity.prototype,
        source = entity.sourcePath,
        runtimeId = entity.id,
        sourceType = base.type,
        storedPrototype = manager.prototypes.get(String(base.prototype)),
        baseProto = Reflect.get(base, '_prototype'),
        critterProto = Reflect.get(critter, '_prototype')
      // This authored profile admits no hidden stat array or Spell component.
      // Racial effects are supplied by the canonical creation ledger above.
      if (Reflect.get(critter, 'stats') !== undefined || entity.spell !== undefined || !storedPrototype)
        throw failure('unreviewed source stats or spell effects')
      const validate = () => {
        if (
          this.disposed ||
          !lease.isCurrent() ||
          !sameAuthorityWorld(map, entity.map) ||
          entity.id !== runtimeId ||
          entity.sourcePath !== source ||
          entity.base !== base ||
          entity.critter !== critter ||
          entity.prototype !== prototype ||
          base.type !== sourceType ||
          manager.prototypes.get(String(base.prototype)) !== storedPrototype ||
          Reflect.get(base, '_prototype') !== baseProto ||
          Reflect.get(critter, '_prototype') !== critterProto ||
          Reflect.get(critter, 'stats') !== undefined ||
          entity.spell !== undefined
        )
          throw failure('actor allocation, component or effects changed')
      }
      validate()
      this.actors.set(id, { entity, points, validate })
    }
    bind(player.id, player, null)
    for (const row of rules.npcs) {
      const matches = entities.filter(entity => entity.sourcePath === row.id)
      if (matches.length !== 1 || matches[0]!.base.type !== 'Npc') throw failure('declared NPC is absent or duplicated')
      bind(row.id, matches[0]!, Object.freeze([row.effectiveMagicPoints, row.effectiveTechnologyPoints]))
    }
    for (const row of rules.sectors) {
      const owner = authorityMaps(map).find(value => authorityMapId(value) === row.mapId)
      if (!owner || row.x >= owner.width || row.y >= owner.height) throw failure('declared sector is outside the world')
      this.sectors.set(JSON.stringify([row.mapId, row.x, row.y]), row.adjustment)
    }
    this.buildSignature()
  }
  private playerPoints(draft?: ScriptTransactionDraft): readonly [number, number] {
    this.options.progression.validateCurrent()
    const state = this.options.progression.stateForDraft(draft)
    if (!state?.skills) throw failure('canonical character point ledger is unavailable')
    const technology = readCharacterSkillsState(state.skills).technologyPoints
    const race = state.creation
      ? creationMagicTechPoints(state.creation.race, state.creation.gender)
      : { magicPoints: 0, technologyPoints: 0 }
    return Object.freeze([Math.min(210, race.magicPoints), Math.min(210, technology + race.technologyPoints)])
  }
  private buildSignature(draft?: ScriptTransactionDraft): string {
    return JSON.stringify(this.playerPoints(draft))
  }
  private operation<T>(draft: ScriptTransactionDraft, action: () => T): T {
    if (this.disposed) throw failure('world has ended')
    if (sync(this.options.assertDraft(draft)) !== undefined) throw failure('draft admission returned a result')
    return draft.guard(action)
  }
  private candidate(draft: ScriptTransactionDraft): PendingRead {
    const prior = this.tokens.get(draft)
    if (prior) {
      const result = this.pending.get(prior)
      if (!result || result.sealed) throw failure('read transaction was sealed or expired')
      return result
    }
    const token = Object.freeze({}),
      read: PendingRead = { checks: [], liveBuild: this.buildSignature(), draft: new WeakRef(draft), applied: false }
    this.tokens.set(draft, token)
    this.pending.set(token, read)
    const owner = new WeakRef(this)
    const perform = (phase: 'check' | 'apply' | 'undo' | 'release') => {
      const service = owner.deref()
      if (!service) {
        if (phase === 'release') return
        throw failure('read owner has ended')
      }
      service.participant(token, phase)
    }
    const participant: PreparedScriptParticipant = Object.freeze({
      preflightApply: () => perform('check'),
      apply: () => perform('apply'),
      rollback: () => perform('undo'),
      publish: () => perform('release'),
      discard: () => perform('release'),
    })
    try {
      draft.enlist(participant)
    } catch (error) {
      this.pending.delete(token)
      this.tokens.delete(draft)
      throw error
    }
    return read
  }
  private participant(token: object, phase: 'check' | 'apply' | 'undo' | 'release'): void {
    const read = this.pending.get(token)
    if (!read) {
      if (phase === 'release') return
      throw failure('read transaction expired')
    }
    const release = () => {
      this.pending.delete(token)
      const draft = read.draft.deref()
      if (draft) this.tokens.delete(draft)
    }
    // A read owns no physical writes to undo. Later participants may correctly
    // have changed its old inputs (for example a subsequent teleport); read
    // cleanup must never block their rollback or try to restore those inputs.
    if (phase === 'release' || phase === 'undo') {
      release()
      return
    }
    if (!read.sealed || this.disposed) throw failure('read transaction is not finalized')
    for (const validate of read.checks) validate()
    const current = this.buildSignature()
    if (current !== read.liveBuild && current !== read.sealed.stagedBuild)
      throw failure('canonical aptitude input changed')
    if (phase === 'apply') {
      if (read.applied) throw failure('read transaction already applied')
      read.applied = true
    }
  }
  private aptitude(id: string | null, draft: ScriptTransactionDraft, read: PendingRead): number {
    const actor = id === null ? undefined : this.actors.get(id)
    if (!actor) throw failure('target critter has no declared effective-point profile')
    actor.validate()
    read.checks.push(actor.validate)
    const pose = draft.stationaryObjectPose(id!),
      entity = actor.entity,
      map = entity.map,
      location = entity.base.location,
      x = location.x,
      y = location.y,
      sector = JSON.stringify([pose.mapId, Math.floor(pose.location[0] / 64), Math.floor(pose.location[1] / 64)])
    const adjustment = this.sectors.get(sector)
    if (
      adjustment === undefined ||
      pose.mapId !== authorityMapId(map) ||
      pose.location[0] !== x ||
      pose.location[1] !== y
    )
      throw failure('current sector aptitude is unavailable')
    read.checks.push(() => {
      actor.validate()
      if (entity.map !== map || entity.base.location !== location || location.x !== x || location.y !== y)
        throw failure('target pose changed after its sector read')
    })
    const points = actor.points ?? this.playerPoints(draft)
    return originalMagicTechAptitude(points[0], points[1], adjustment)
  }
  readStat(id: string | null, statId: number, draft: ScriptTransactionDraft): number | null {
    return this.operation(draft, () => {
      if (statId !== 16) return null
      return this.aptitude(id, draft, this.candidate(draft))
    })
  }
  effectiveness(itemId: string | null, targetId: string | null, draft: ScriptTransactionDraft): number {
    return this.operation(draft, () => {
      if (itemId === null) throw failure('null item has no complexity')
      const proof = sync(this.options.itemComplexity(itemId, draft))
      if (
        !proof ||
        !signed(proof.value) ||
        typeof proof.validate !== 'function' ||
        sync(proof.validate()) !== undefined
      )
        throw failure('item has no retained verified complexity')
      const value = proof.value,
        validate = () => {
          if (proof.value !== value || sync(proof.validate()) !== undefined) throw failure('item complexity changed')
        }
      const read = this.candidate(draft)
      read.checks.push(validate)
      if (value === 0) return 100 // Native ratio does not dereference TARGET.
      return originalItemEffectiveness(value, this.aptitude(targetId, draft, read))
    })
  }
  finalizeDraft(draft: ScriptTransactionDraft): void {
    const token = this.tokens.get(draft),
      read = token && this.pending.get(token)
    if (!read) return
    if (read.sealed || this.disposed || this.buildSignature() !== read.liveBuild)
      throw failure('read state changed before finalization')
    for (const validate of read.checks) validate()
    read.sealed = Object.freeze({ stagedBuild: this.buildSignature(draft) })
  }
  clear(): void {
    this.disposed = true
    this.pending.clear()
    this.actors.clear()
    this.sectors.clear()
  }
}
