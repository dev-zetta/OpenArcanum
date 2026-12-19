// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
import Entity from '../../shared/entity/Entity'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  readAuthorityOriginalSpeechFacingOwners,
  type AuthorityServer,
  type AuthorityOriginalSpeechFacingOwners,
} from './AuthorityServer'
import { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import { captureAuthorityAiActivity, readAuthorityAiActivity, type AuthorityAiActivity } from './AuthorityAi'
import AuthorityResources, { readAuthorityResourceActor, type AuthorityResourceReading } from './AuthorityResources'
import { readAuthorityOriginalEditorSpeechFacing } from './AuthorityEditorSpellAdmissionWorld'
import AuthorityOriginalSpellWorld, { assertAuthorityOriginalSpeechFacingWriters } from './AuthorityOriginalSpellWorld'
import { originalSpellRotationBetween } from './OriginalSpellGeometry'
import { stageOriginalSpeechFacing } from './OriginalSpeechFacing'
import { originalCritterIsDead } from '../../shared/scripting/OriginalCritterConditions'
import type { AuthorityEntity } from './AuthorityTypes'

export type AuthorityOriginalSpeechFacingBindings = Pick<
  AuthorityOriginalSpeechFacingOwners,
  'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references' | 'social'
> &
  Partial<Pick<AuthorityOriginalSpeechFacingOwners, 'content' | 'nearby' | 'ground'>>
type Owners = ReturnType<typeof readAuthorityOriginalSpeechFacingOwners>
type Facts = ReturnType<typeof readAuthorityOriginalEditorSpeechFacing>
interface Work {
  readonly owners: Owners
  readonly speaker: AuthorityEntity
  readonly listener: AuthorityEntity
  readonly draft: ScriptTransactionDraft
  readonly activity: AuthorityAiActivity
  readonly resources: AuthorityResourceReading
  readonly facts: Facts
}
const facingOwnedRegistry = readOwnedRegistryGenerationMetadata,
  facingOwnedGet = registryMapGet,
  facingOwnedValues = registryMapValues
const assertDraft = ScriptEngine.prototype.assertDraft,
  readingForDraft = AuthorityResources.prototype.readingForDraft,
  mapValues = Map.prototype.values,
  mapGet = Map.prototype.get,
  hasHeader8Zero = AuthorityOriginalSpellWorld.prototype.actorAnimationHasHeader8ZeroGoal,
  interruptAnimation = AuthorityOriginalSpellWorld.prototype.interruptActorAnimation,
  requestTurn = AuthorityOriginalSpellWorld.prototype.requestActorAnimationTurn
function fail(detail: string): never {
  throw Object.assign(new Error('Original speech facing: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_SPEECH_FACING' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const sameResources = (a: AuthorityResourceReading, b: AuthorityResourceReading) =>
  a.hitPoints === b.hitPoints &&
  a.maxHitPoints === b.maxHitPoints &&
  a.fatiguePoints === b.fatiguePoints &&
  a.maxFatigue === b.maxFatigue &&
  a.life === b.life &&
  a.profile === b.profile &&
  a.healthSequence === b.healthSequence &&
  a.fatigueSequence === b.fatigueSequence
const sameFacts = (a: Facts, b: Facts) =>
  a.speakerType === b.speakerType &&
  a.speakerWord === b.speakerWord &&
  a.speakerLocation.low === b.speakerLocation.low &&
  a.speakerLocation.high === b.speakerLocation.high &&
  a.listenerLocation.low === b.listenerLocation.low &&
  a.listenerLocation.high === b.listenerLocation.high
/** Genuine 568540 facing admission for the declared Source Lukan world.
 * Speech does not wait for facing: native 433440's result is ignored. A turn
 * owns a priority-2 goal 53 in the world's animation registry; later callbacks
 * rotate one octant at a time without changing LOCATION or replaying speech. */
export default class AuthorityOriginalSpeechFacing {
  #server: WeakRef<AuthorityServer> | null
  #engine: WeakRef<ScriptEngine> | null
  #reading = false
  readonly #open = new Set<Work>()
  constructor(server: AuthorityServer) {
    const o = readAuthorityOriginalSpeechFacingOwners(server)
    check(readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map, 'genuine paired Script world required')
    this.#server = new WeakRef(server)
    this.#engine = new WeakRef(o.scripts.engine)
  }
  #owners(): Owners {
    const server = this.#server?.deref()
    check(server, 'disposed speech facing owner')
    const o = readAuthorityOriginalSpeechFacingOwners(server)
    check(
      o.scripts.engine === this.#engine?.deref() && readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map,
      'speech Script owner changed',
    )
    return o
  }
  assertBindings(expected: AuthorityOriginalSpeechFacingBindings): void {
    const o = this.#owners()
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'social'] as const)
      check(expected[key] === o[key], 'foreign speech supplier: ' + key)
    for (const key of ['content', 'nearby', 'ground'] as const) {
      const field = Object.getOwnPropertyDescriptor(expected, key)
      if (field)
        check(Object.hasOwn(field, 'value') && field.value === o[key], 'foreign speech factory supplier: ' + key)
    }
  }
  #resolve(o: Owners, id: string): AuthorityEntity {
    check(typeof id === 'string' && id.length > 0, 'non-NULL speech actor identity required')
    let found: AuthorityEntity | undefined
    for (const entity of (facingOwnedRegistry(o.manager.entities)
      ? facingOwnedValues(o.manager.entities)
      : mapValues.call(o.manager.entities)) as MapIterator<Entity>)
      if (entity.id === id || entity.sourcePath === id) {
        check(!found, 'ambiguous speech actor identity')
        found = entity as unknown as AuthorityEntity
      }
    check(
      found &&
        found.map === o.map &&
        (found as unknown as Entity).manager === o.manager &&
        (facingOwnedRegistry(o.manager.entities)
          ? facingOwnedGet(o.manager.entities, found.id)
          : mapGet.call(o.manager.entities, found.id)) === found,
      'current speech actor allocation required',
    )
    return found
  }
  #stationary(
    o: Owners,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    location: Facts['speakerLocation'],
  ): void {
    const id = actor === o.player ? o.player.id : actor.sourcePath,
      pose = draft.stationaryObjectPose(id)
    check(
      pose.mapId === o.map.id && pose.location[0] === location.high && pose.location[1] === location.low,
      'speech draft pose differs from current Source pose',
    )
    if (actor === o.player && actor.sourcePath !== id) {
      const alias = draft.stationaryObjectPose(actor.sourcePath)
      check(
        alias.mapId === pose.mapId &&
          alias.location[0] === pose.location[0] &&
          alias.location[1] === pose.location[1] &&
          draft.objectIsOff(id) === draft.objectIsOff(actor.sourcePath),
        'PC source alias draft prefix differs',
      )
    }
  }
  #review(work: Work): void {
    check(this.#open.has(work), 'released speech facing receipt')
    const o = this.#owners()
    for (const key of [
      'world',
      'manager',
      'maps',
      'map',
      'player',
      'scripts',
      'resources',
      'references',
      'social',
      'admission',
      'casting',
      'pool',
      'ai',
    ] as const)
      check(o[key] === work.owners[key], 'speech owner tuple changed')
    check(
      this.#resolve(o, work.speaker.sourcePath) === work.speaker &&
        this.#resolve(o, work.listener.id) === work.listener,
      'speech actor allocation changed',
    )
    assertAuthorityOriginalSpeechFacingWriters(o.world, o, work.speaker)
    const activity = readAuthorityAiActivity(work.activity, o.ai)
    check(
      !activity.managed &&
        !activity.originalFollowActive &&
        !activity.movement &&
        !activity.pendingDoor &&
        !activity.selection &&
        !activity.combatTargetId &&
        !activity.fault,
      'speech actor acquired an AI goal writer',
    )
    check(
      sameResources(readAuthorityResourceActor(o.resources, work.speaker), work.resources) &&
        sameResources(readingForDraft.call(o.resources, work.speaker.sourcePath, work.draft), work.resources),
      'speech canonical resources changed',
    )
    check(
      sameFacts(readAuthorityOriginalEditorSpeechFacing(o.admission, work.speaker, work.listener), work.facts),
      'speech word or pose changed before installation',
    )
    readAuthorityAiActivity(work.activity, o.ai)
  }
  prepare(speakerId: string, listenerId: string, draft: ScriptTransactionDraft): void {
    const engine = this.#engine?.deref()
    check(engine, 'disposed speech facing owner')
    assertDraft.call(engine, draft)
    draft.guard(() => {
      check(!this.#reading, 'speech facing preparation is nonreentrant')
      this.#reading = true
      let work: Work | undefined
      try {
        const o = this.#owners(),
          speaker = this.#resolve(o, speakerId),
          listener = this.#resolve(o, listenerId)
        check(
          speaker !== listener &&
            speaker.base.type === 'Npc' &&
            speaker.base.prototype === 17106 &&
            listener === o.player,
          'selected Lukan and actual first PC required',
        )
        assertAuthorityOriginalSpeechFacingWriters(o.world, o, speaker)
        const activity = captureAuthorityAiActivity(o.ai, speaker),
          state = readAuthorityAiActivity(activity, o.ai)
        check(
          !state.managed &&
            !state.originalFollowActive &&
            !state.movement &&
            !state.pendingDoor &&
            !state.selection &&
            !state.combatTargetId &&
            !state.fault,
          'speech actor has an AI goal writer',
        )
        const resources = readAuthorityResourceActor(o.resources, speaker)
        check(resources.profile === 'original-npc84-64', 'canonical Source Lukan required')
        check(
          sameResources(resources, readingForDraft.call(o.resources, speaker.sourcePath, draft)),
          'staged resource changes are outside the initial speech facing profile',
        )
        const facts = readAuthorityOriginalEditorSpeechFacing(o.admission, speaker, listener)
        check(facts.speakerType === 16 && facts.speakerWord >>> 28 === 2, 'native NPC current word required')
        this.#stationary(o, speaker, draft, facts.speakerLocation)
        this.#stationary(o, listener, draft, facts.listenerLocation)
        stageOriginalSpeechFacing(
          {
            guard: body => draft.guard(body),
            isDead: () => originalCritterIsDead(resources.hitPoints),
            hasMainGoal: () => hasHeader8Zero.call(o.world, speaker.sourcePath, draft),
            interrupt: (_actor, priority, secondary, forced) =>
              interruptAnimation.call(o.world, speaker.sourcePath, priority, secondary, forced, draft),
            rotationBetween: () => originalSpellRotationBetween(facts.speakerLocation, facts.listenerLocation),
            requestTurn: (_actor, requested) => requestTurn.call(o.world, speaker.sourcePath, requested, draft),
          },
          speaker,
          listener,
        )
        work = { owners: o, speaker, listener, draft, activity, resources, facts }
        this.#open.add(work)
        this.#review(work)
        const retained = work,
          release = () => {
            this.#open.delete(retained)
          }
        draft.enlist({
          preflightApply: () => this.#review(retained),
          apply: () => this.#review(retained),
          rollback() {},
          discard: release,
          publish: release,
        })
      } catch (error) {
        if (work) this.#open.delete(work)
        throw error
      } finally {
        this.#reading = false
      }
    })
  }
  dispose(): void {
    check(!this.#reading && this.#open.size === 0, 'release speech drafts before disposal')
    this.#server = null
    this.#engine = null
  }
}
const facingPrepare = AuthorityOriginalSpeechFacing.prototype.prepare,
  facingAssert = AuthorityOriginalSpeechFacing.prototype.assertBindings,
  facingApply = Reflect.apply
export function prepareAuthorityOriginalSpeechFacing(
  owner: AuthorityOriginalSpeechFacing,
  speakerId: string,
  listenerId: string,
  draft: ScriptTransactionDraft,
): void {
  facingApply(facingPrepare, owner, [speakerId, listenerId, draft])
}
export function assertAuthorityOriginalSpeechFacing(
  owner: AuthorityOriginalSpeechFacing,
  expected: AuthorityOriginalSpeechFacingBindings,
): void {
  facingApply(facingAssert, owner, [expected])
}
