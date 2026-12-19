// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
import Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import ScriptEngine, {
  assertScriptFloatingSpeechRequest,
  type ScriptNativePlanningState,
} from '../../shared/scripting/ScriptEngine'
import type {
  ScriptFloatingSpeechHost,
  ScriptFloatingSpeechRequest,
  ScriptTransactionDraft,
} from '../../shared/scripting/ScriptApi'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder from './AuthoritySourceGroundOrder'
import AuthorityOriginalNearbyActors, {
  assertAuthorityOriginalNearbyActorsBindings,
} from './AuthorityOriginalNearbyActors'
import OriginalConversationState from './OriginalConversationState'
import type AuthorityResources from './AuthorityResources'
import type AuthorityOriginalSpeechFacing from './AuthorityOriginalSpeechFacing'
import {
  assertAuthorityOriginalSpeechFacing,
  prepareAuthorityOriginalSpeechFacing,
} from './AuthorityOriginalSpeechFacing'
import {
  assertOriginalConversationContent,
  type OriginalConversationContent,
} from '../dialogue/OriginalConversationContent'
import type { OriginalDialogueTextProvenance } from '../dialogue/OriginalDialogueText'
import type { ResolvedOriginalDialogueText } from '../dialogue/OriginalDialogueText'
import { resolveOriginalFollowerSpeech } from '../dialogue/OriginalFollowerSpeech'
import AuthorityOriginalFollowerAi from './AuthorityOriginalFollowerAi'
import {
  assertAuthorityOriginalFollowerSpeechClaim,
  readAuthorityOriginalFollowerTurnActor,
} from './AuthorityOriginalFollowerAi'
import { readAuthorityOriginalFollowerSpeechOwners, type AuthorityServer } from './AuthorityServer'
import { readConvertedDescriptionField, readConvertedPlayerName } from './ConvertedObjectDescription'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import type { AuthorityEntity, AuthorityMap, Position } from './AuthorityTypes'

const speechOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  speechOwnedRegistryGet = registryMapGet,
  speechOwnedRegistryValues = registryMapValues
function speechRegistryGet<K, V>(registry: ReadonlyMap<K, V>, key: K): V | undefined {
  return speechOwnedRegistryMetadata(registry) ? speechOwnedRegistryGet(registry, key) : apply(mapGet, registry, [key])
}
function speechRegistryValues<K, V>(registry: ReadonlyMap<K, V>): MapIterator<V> {
  return speechOwnedRegistryMetadata(registry) ? speechOwnedRegistryValues(registry) : apply(mapValues, registry, [])
}
const apply = Reflect.apply,
  firstPc = AuthorityOriginalNearbyActors.prototype.firstPcAround,
  assertNearby = assertAuthorityOriginalNearbyActorsBindings,
  assertQueryWorld = AuthorityScripts.prototype.assertCurrentQueryWorld,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  allocationRow = AuthorityRuntimeReferences.prototype.allocationRow,
  readGround = AuthoritySourceGroundOrder.prototype.read,
  assertGround = AuthoritySourceGroundOrder.prototype.assertWorld,
  socialBindings = OriginalConversationState.prototype.assertStockRefreshBindings,
  socialDraft = OriginalConversationState.prototype.draft,
  captureAllocation = Manager.prototype.captureEntityAllocation,
  mapGet = Map.prototype.get,
  mapValues = Map.prototype.values,
  capturePrefix = ScriptEngine.prototype.captureNativePlanningState,
  assertPrefix = ScriptEngine.prototype.assertNativePlanningState,
  releasePrefix = ScriptEngine.prototype.releaseNativePlanningState,
  followerFacing = AuthorityOriginalFollowerAi.prototype.prepareSpeechFacing,
  followerFacts = OriginalConversationState.prototype.readFollowerSpeechTextFacts,
  followerInterlocutor = OriginalConversationState.prototype.readNativeCurrentInterlocutor,
  followerMet = OriginalConversationState.prototype.readNativeMetBefore,
  resourceReading = (require('./AuthorityResources') as typeof import('./AuthorityResources')).default.prototype
    .readingForDraft
export const ORIGINAL_FLOATING_SPEECH_LIMITS = Object.freeze({
  draftLines: 100,
  publishedLines: 256,
  speakers: 128,
  textCharacters: 999,
})
export interface AuthorityOriginalFloatingSpeechOptions {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly references: AuthorityRuntimeReferences
  readonly ground: AuthoritySourceGroundOrder
  readonly nearby: AuthorityOriginalNearbyActors
  readonly social: OriginalConversationState
  readonly resources: AuthorityResources
  readonly content: OriginalConversationContent
  readonly facing: AuthorityOriginalSpeechFacing
  readonly follower?: Readonly<{ owner: AuthorityOriginalFollowerAi; server: AuthorityServer }>
}
export interface AuthorityOriginalFloatingSpeechActor {
  readonly id: string
  readonly allocationId: string
  readonly type: 'Npc'
  readonly prototypeId: number
  readonly mapId: string
  /** Authority coordinates are [native high,native low]. */
  readonly location: readonly [number, number]
  readonly screenOffset: readonly [number, number]
  readonly currentArtId: number
}
export interface AuthorityOriginalFloatingSpeechStamp {
  readonly revision: number
  readonly scriptEpoch: number
  readonly mapEpoch: number
  readonly mapId: string
}
export interface AuthorityOriginalFloatingSpeechLine extends AuthorityOriginalFloatingSpeechStamp {
  readonly version: 1
  readonly kind: 'native-text-bubble'
  readonly sequence: number
  readonly actor: AuthorityOriginalFloatingSpeechActor
  readonly text: string
  readonly style: 0
  readonly durationSeconds: -1
  readonly speechId: -1
}
interface Binding {
  readonly actor: WeakRef<AuthorityEntity>
  readonly id: string
  readonly runtimeId: string
  readonly sourcePath: string
  readonly handle: OriginalObjectHandle
  readonly key: string
  readonly incarnation: number
  readonly typeId: number
  readonly prototypeId: number
  readonly lease: ReturnType<Manager['captureEntityAllocation']>
  readonly allocationId: string
}
interface PendingLine {
  readonly sequence: number
  readonly speaker: Binding
  readonly listener: Binding
  readonly text: string
  readonly provenance: OriginalDialogueTextProvenance | null
}
interface State {
  readonly sequence: number
  readonly actors: ReadonlyMap<string, Binding>
}
interface Work {
  readonly draft: ScriptTransactionDraft
  readonly before: State
  after: State
  readonly lines: PendingLine[]
  phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
  prefix: ScriptNativePlanningState | null
}
function unsupported(detail: string): never {
  throw Object.assign(new Error('Original floating speech: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_FLOATING_SPEECH',
  })
}
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) unsupported(detail)
}
const integer = (value: unknown, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum
const samePoint = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1]

/** Real Source owner for literal Lukan lines and genuine silent Sogg follower
 * callbacks. Both use the same ephemeral queue and allocation-bound channel.
 * It does not install a Script host, transport, renderer, clock or audience.
 * Unadmitted content is an error, never a native missing-resource no-op. */
export default class AuthorityOriginalFloatingSpeech implements ScriptFloatingSpeechHost {
  #options: Readonly<AuthorityOriginalFloatingSpeechOptions> | null
  #engine: ScriptEngine | null
  #state: State = Object.freeze({ sequence: 0, actors: new Map<string, Binding>() })
  #pending: Work | null = null
  #published: PendingLine[] = []
  #reading = false
  constructor(options: AuthorityOriginalFloatingSpeechOptions) {
    check(
      options.manager instanceof Manager &&
        options.scripts instanceof AuthorityScripts &&
        options.references instanceof AuthorityRuntimeReferences &&
        options.ground instanceof AuthoritySourceGroundOrder &&
        options.nearby instanceof AuthorityOriginalNearbyActors &&
        options.social instanceof OriginalConversationState,
      'genuine Source services required',
    )
    this.#options = Object.freeze({ ...options })
    this.#engine = null
    assertOriginalConversationContent(options.content)
    check(readAuthorityScriptsBindingMap(options.scripts, options.player) === options.map, 'foreign script map')
    this.#engine = options.scripts.engine
    this.#bindings()
  }
  #bindings(): Readonly<AuthorityOriginalFloatingSpeechOptions> {
    const o = this.#options
    check(o && this.#engine && o.scripts.engine === this.#engine, 'disposed or superseded script engine')
    check(
      readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map &&
        apply(mapGet, o.maps, [o.map.id]) === o.map &&
        o.map.entityManager === o.manager,
      'Source map or manager changed',
    )
    assertOriginalConversationContent(o.content)
    assertNearby(o.nearby, o.manager, o.maps, o.player, o.references, o.scripts, o.ground)
    apply(assertGround, o.ground, [o.manager, o.maps, o.references])
    assertAuthorityOriginalSpeechFacing(o.facing, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      scripts: o.scripts,
      resources: o.resources,
      references: o.references,
      social: o.social,
      content: o.content,
      nearby: o.nearby,
      ground: o.ground,
    })
    if (o.follower) {
      const actual = readAuthorityOriginalFollowerSpeechOwners(o.follower.server, o.follower.owner)
      for (const key of [
        'manager',
        'maps',
        'map',
        'player',
        'scripts',
        'references',
        'ground',
        'nearby',
        'social',
        'resources',
        'content',
      ] as const)
        check(actual[key] === o[key], 'foreign follower speech supplier: ' + key)
    }
    apply(socialBindings, o.social, [o.content.catalog, o.map, o.player])
    return o
  }
  #capture(id: string, draft: ScriptTransactionDraft, typeId: 15 | 16): Binding {
    const o = this.#bindings(),
      matches = [...(speechRegistryValues(o.manager.entities) as MapIterator<Entity>)].filter(
        actor => actor.id === id || actor.sourcePath === id,
      )
    check(matches.length === 1, 'target has no unique current Source allocation')
    const actor = matches[0]! as unknown as AuthorityEntity,
      handle = apply(handleFor, o.references, [actor]) as OriginalObjectHandle | null
    check(handle, 'target has no native allocation')
    const execution = apply(resolve, o.references, [handle]) as ReturnType<AuthorityRuntimeReferences['resolve']>
    check(
      execution?.entity === actor && execution.typeId === typeId && actor.map === o.map,
      'target type, allocation or map is unadmitted',
    )
    const publicId = actor === o.player ? o.player.id : actor.sourcePath
    check(id === publicId || (actor === o.player && id === actor.sourcePath), 'target is not a canonical public actor')
    const pose = draft.stationaryObjectPose(publicId),
      off = draft.objectIsOff(publicId),
      row = apply(readGround, o.ground, [handle]) as ReturnType<AuthoritySourceGroundOrder['read']>
    check(
      row.key === execution.key &&
        row.incarnation === execution.incarnation &&
        row.facts.type === typeId &&
        pose.mapId === row.pose.mapId &&
        samePoint(pose.location, row.pose.location) &&
        !off &&
        !(row.facts.baseFlags & 0x1003),
      'Source target is Off, held, retired or has pending movement',
    )
    if (actor === o.player && o.player.sourcePath !== publicId) {
      const alias = draft.stationaryObjectPose(o.player.sourcePath)
      check(
        alias.mapId === pose.mapId &&
          samePoint(alias.location, pose.location) &&
          draft.objectIsOff(o.player.sourcePath) === off,
        'PC alias candidate differs',
      )
    }
    const binding: Binding = Object.freeze({
      actor: new WeakRef(actor),
      id: publicId,
      runtimeId: actor.id,
      sourcePath: actor.sourcePath,
      handle: Object.freeze({ ...handle }),
      key: execution.key,
      incarnation: execution.incarnation,
      typeId,
      prototypeId: execution.prototypeId,
      lease: apply(captureAllocation, o.manager, [actor as unknown as Entity]) as ReturnType<
        Manager['captureEntityAllocation']
      >,
      allocationId: `r1:${execution.incarnation}:${handle.low.toString(16).padStart(8, '0')}:${handle.high.toString(16).padStart(8, '0')}`,
    })
    this.#review(binding)
    return binding
  }
  #review(binding: Binding): ReturnType<AuthoritySourceGroundOrder['read']> {
    const o = this.#bindings(),
      actor = binding.actor.deref(),
      execution = apply(resolve, o.references, [binding.handle]) as ReturnType<AuthorityRuntimeReferences['resolve']>
    check(
      actor &&
        binding.lease.isCurrent() &&
        execution?.entity === actor &&
        execution.key === binding.key &&
        execution.incarnation === binding.incarnation &&
        execution.typeId === binding.typeId &&
        execution.prototypeId === binding.prototypeId &&
        actor.id === binding.runtimeId &&
        actor.sourcePath === binding.sourcePath &&
        actor.map === o.map &&
        speechRegistryGet(o.manager.entities, binding.runtimeId) === actor,
      'actor lineage was retired or replaced',
    )
    const row = apply(readGround, o.ground, [binding.handle]) as ReturnType<AuthoritySourceGroundOrder['read']>,
      closed = apply(resolve, o.references, [binding.handle]) as ReturnType<AuthorityRuntimeReferences['resolve']>
    check(
      closed?.entity === actor &&
        closed.key === binding.key &&
        closed.incarnation === binding.incarnation &&
        row.key === binding.key &&
        row.incarnation === binding.incarnation &&
        row.pose.mapId === o.map.id &&
        row.facts.type === binding.typeId &&
        !(row.facts.baseFlags & 0x1003),
      'actor Ground projection changed or became Off/held',
    )
    return row
  }
  /** Publication may outlive an actor. Only genuine allocation retirement and
   * actual visibility/map state hide it; Source/owner/structural faults propagate. */
  #presentationRow(binding: Binding): ReturnType<AuthoritySourceGroundOrder['read']> | null {
    const o = this.#bindings(),
      admission = apply(allocationRow, o.references, [binding.handle]) as ReturnType<
        AuthorityRuntimeReferences['allocationRow']
      >
    if (
      !admission ||
      !admission.row.active ||
      admission.row.key !== binding.key ||
      admission.row.incarnation !== binding.incarnation
    )
      return null
    const actor = binding.actor.deref()
    check(
      actor &&
        admission.actor === actor &&
        binding.lease.isCurrent() &&
        admission.row.typeId === binding.typeId &&
        admission.row.prototypeId === binding.prototypeId &&
        actor.id === binding.runtimeId &&
        actor.sourcePath === binding.sourcePath &&
        speechRegistryGet(o.manager.entities, binding.runtimeId) === actor,
      'live actor lineage or Source structure changed',
    )
    const row = apply(readGround, o.ground, [binding.handle]) as ReturnType<AuthoritySourceGroundOrder['read']>,
      closed = apply(allocationRow, o.references, [binding.handle]) as ReturnType<
        AuthorityRuntimeReferences['allocationRow']
      >
    check(
      closed?.actor === actor &&
        closed.row.active &&
        closed.row.key === binding.key &&
        closed.row.incarnation === binding.incarnation &&
        row.key === binding.key &&
        row.incarnation === binding.incarnation &&
        row.facts.type === binding.typeId,
      'live actor Ground lineage changed during publication',
    )
    if (actor.map !== o.map || row.pose.mapId !== o.map.id || (row.facts.baseFlags & 0x1003) !== 0) return null
    return row
  }
  #projection(
    binding: Binding,
    row: ReturnType<AuthoritySourceGroundOrder['read']>,
  ): AuthorityOriginalFloatingSpeechActor {
    check(binding.typeId === 16, 'only admitted NPC speaker lineages are public')
    check(integer(row.facts.currentArtId, 0, 0xffffffff), 'Source current AID unavailable')
    return Object.freeze({
      id: binding.id,
      allocationId: binding.allocationId,
      type: 'Npc',
      prototypeId: binding.prototypeId,
      mapId: row.pose.mapId,
      location: Object.freeze([...row.pose.location]) as Readonly<Position>,
      screenOffset: Object.freeze([...row.facts.screenOffset]) as readonly [number, number],
      currentArtId: row.facts.currentArtId,
    })
  }
  #release(work: Work): void {
    if (work.prefix && this.#engine) {
      const proof = work.prefix
      work.prefix = null
      apply(releasePrefix, this.#engine, [proof])
    }
    if (this.#pending === work) this.#pending = null
  }
  #work(draft: ScriptTransactionDraft): Work {
    if (this.#pending) {
      check(
        this.#pending.draft === draft && this.#pending.phase === 'prepared',
        'another speech transaction is reserved',
      )
      return this.#pending
    }
    const work: Work = { draft, before: this.#state, after: this.#state, lines: [], phase: 'prepared', prefix: null }
    this.#pending = work
    try {
      draft.enlist({
        apply: () => {
          check(
            this.#pending === work && work.phase === 'prepared' && this.#state === work.before && work.prefix,
            'speech candidate changed',
          )
          this.#bindings()
          apply(assertPrefix, this.#engine!, [work.prefix, work.draft])
          for (const line of work.lines) {
            this.#review(line.speaker)
            this.#review(line.listener)
          }
          apply(assertPrefix, this.#engine!, [work.prefix, work.draft])
          this.#state = work.after
          work.phase = 'applied'
        },
        // A participant may have been marked started before apply threw. Undo
        // identity admission must not re-read drifted Source projections.
        preflightRollback: () => {
          check(
            this.#pending === work && (work.phase === 'prepared' || work.phase === 'applied'),
            'foreign speech undo',
          )
        },
        rollback: () => {
          check(this.#pending === work, 'foreign speech rollback')
          if (work.phase === 'applied') {
            check(this.#state === work.after, 'speech undo baseline')
            this.#state = work.before
          }
          check(work.phase === 'prepared' || work.phase === 'applied', 'replayed speech rollback')
          work.phase = 'undone'
        },
        discard: () => {
          if (work.phase === 'published' || work.phase === 'discarded') return
          check(work.phase === 'prepared' || work.phase === 'undone', 'cannot discard applied speech')
          work.phase = 'discarded'
          this.#release(work)
        },
        publish: () => {
          check(
            this.#pending === work && work.phase === 'applied' && this.#state === work.after,
            'unapplied speech publication',
          )
          try {
            this.#bindings()
            for (const line of work.lines) {
              this.#review(line.speaker)
              this.#review(line.listener)
            }
            check(
              this.#published.length + work.lines.length <= ORIGINAL_FLOATING_SPEECH_LIMITS.publishedLines,
              'publication queue bound exceeded',
            )
            this.#published.push(...work.lines)
            work.phase = 'published'
          } finally {
            this.#release(work)
          }
        },
      })
    } catch (error) {
      this.#pending = null
      throw error
    }
    return work
  }
  floatLine(request: ScriptFloatingSpeechRequest): void {
    const engine = this.#engine
    check(engine, 'disposed speech owner')
    assertScriptFloatingSpeechRequest(engine, request)
    request.draft.guard(() => {
      check(!this.#reading, 'reentrant floating speech')
      this.#reading = true
      try {
        const o = this.#bindings()
        check(!o.follower, 'SCR Float requires its separately declared literal-speaker profile')
        apply(assertQueryWorld, o.scripts, [o.player, request.draft])
        const program = o.content.programs.get(request.scriptId)
        check(program && program.id === Number(request.scriptId.slice(8)), 'current code has no admitted DLG resource')
        // Resource admission precedes query; no PC leaves both operands lazy.
        const listener = apply(firstPc, o.nearby, [request.invocation.triggererId, request.draft]) as ReturnType<
          AuthorityOriginalNearbyActors['firstPcAround']
        >
        if (listener === null) return
        const line = request.resolveLine()
        check(integer(line, -0x80000000, 0x7fffffff), 'native signed32 line required')
        const targets = request.resolveTargets()
        if (!targets.length) return
        //413A30 is in the target loop: no text/row admission for an empty list.
        const row = program.records.find(row => row.id === line)
        check(
          row?.kind === 'npc' &&
            row.text.kind === 'literal' &&
            row.effects.length === 0 &&
            !row.text.text.includes('@') &&
            !row.femaleText.includes('@') &&
            /^[ \t\r\n\f\v]*$/.test(row.speechIdText),
          'only literal NPC rows without effects, macros or audio are admitted',
        )
        const pc = this.#capture(listener.id, request.draft, 15)
        check(pc.actor.deref() === o.player, 'text facts for another first-PC are not admitted')
        const social = apply(socialDraft, o.social, [o.player, request.draft]) as ReturnType<
          OriginalConversationState['draft']
        >
        for (const target of targets) {
          check(target && target.type === 'Npc', 'NULL and non-NPC speakers need another native profile')
          const speaker = this.#capture(target.id, request.draft, 16)
          check(target.prototype === speaker.prototypeId, 'selected speaker prototype differs')
          const resolved = o.content.text.npc(row, social.greeting(speaker.id), program, (minimum, maximum) =>
            request.draft.random(minimum, maximum),
          )
          check(
            resolved.speechId === -1 &&
              !resolved.closed &&
              resolved.text.length > 0 &&
              resolved.text.length <= ORIGINAL_FLOATING_SPEECH_LIMITS.textCharacters &&
              /^[\x20-\x7e\n]+$/.test(resolved.text),
            'unadmitted ASCII speech result',
          )
          prepareAuthorityOriginalSpeechFacing(o.facing, speaker.id, pc.id, request.draft)
          this.#enqueue(speaker, pc, resolved, request.draft)
        }
        this.#bindings()
        apply(assertQueryWorld, o.scripts, [o.player, request.draft])
      } finally {
        this.#reading = false
      }
    })
  }
  #enqueue(
    speaker: Binding,
    listener: Binding,
    resolved: ResolvedOriginalDialogueText | null,
    draft: ScriptTransactionDraft,
  ): void {
    const text = resolved?.text ?? ''
    check((resolved?.speechId ?? -1) === -1, 'voiced follower text requires its actual audio owner')
    check(
      text.length <= ORIGINAL_FLOATING_SPEECH_LIMITS.textCharacters && /^[\x20-\x7e\n]*$/.test(text),
      'unadmitted ASCII speech result',
    )
    const work = this.#work(draft)
    check(
      work.lines.length < ORIGINAL_FLOATING_SPEECH_LIMITS.draftLines &&
        this.#published.length + work.lines.length < ORIGINAL_FLOATING_SPEECH_LIMITS.publishedLines &&
        work.after.sequence < Number.MAX_SAFE_INTEGER,
      'speech bounds exceeded',
    )
    const actors = new Map(work.after.actors)
    actors.set(speaker.allocationId, speaker)
    check(actors.size <= ORIGINAL_FLOATING_SPEECH_LIMITS.speakers, 'speaker bound exceeded')
    const sequence = work.after.sequence + 1
    work.after = Object.freeze({ sequence, actors })
    work.lines.push(Object.freeze({ sequence, speaker, listener, text, provenance: resolved?.provenance ?? null }))
    if (work.prefix) {
      const proof = work.prefix
      work.prefix = null
      apply(releasePrefix, this.#engine!, [proof])
    }
    work.prefix = apply(capturePrefix, this.#engine!, [draft]).proof
  }
  /** Only the actual noncombat callback may select and float this line. Its
   * physical prelude runs even for a native empty result, which clears an
   * existing bubble instead of silently retaining stale speech. */
  followerSpeech(
    owner: AuthorityOriginalFollowerAi,
    id: string,
    kind: 'warning' | 'departure',
    reason: number,
    draft: ScriptTransactionDraft,
  ): void {
    assertAuthorityOriginalFollowerSpeechClaim(owner, this, id, kind, reason, draft)
    draft.guard(() => {
      check(!this.#reading, 'reentrant follower speech')
      this.#reading = true
      try {
        const o = this.#bindings(),
          f = o.follower
        check(f?.owner === owner, 'actual follower speech owner required')
        const actual = readAuthorityOriginalFollowerSpeechOwners(f.server, owner, this),
          reading = readAuthorityOriginalFollowerTurnActor(owner, actual.world, id, draft),
          speaker = reading.actor,
          listener = o.player,
          same = (actor: AuthorityEntity) => check(actor === speaker, 'actual follower speech actor required')
        let captured: Readonly<{ speaker: Binding; listener: Binding }> | null = null
        const context = () =>
          (captured ??= Object.freeze({
            speaker: this.#capture(id, draft, 16),
            listener: this.#capture(listener.id, draft, 15),
          }))
        const resolved = resolveOriginalFollowerSpeech(
          {
            guard: body => draft.guard(body),
            objectFlags: actor => {
              same(actor)
              return reading.facts.objectFlags
            },
            objectType: actor => {
              same(actor)
              return 16
            },
            critterFlags: actor => {
              same(actor)
              return reading.facts.critterFlags
            },
            spellFlags: actor => {
              same(actor)
              return reading.facts.spellFlags
            },
            hasActiveSpell: (actor, definition) => {
              same(actor)
              actual.world.assertFollowerSpeechSpellAbsent(owner, id, definition, draft)
              return false
            },
            currentHitPoints: actor => {
              same(actor)
              return apply(resourceReading, o.resources, [id, draft]).hitPoints
            },
            currentFatigue: actor => {
              same(actor)
              return apply(resourceReading, o.resources, [id, draft]).fatiguePoints
            },
            aiMode: () => {
              throw Error('Follower speech bypasses the AI-mode gate')
            },
            interrupt: () => {
              throw Error('Follower text selection cannot interrupt')
            },
            currentInterlocutor: actor => {
              same(actor)
              const current = apply(followerInterlocutor, o.social, [id, draft]) as string | null
              if (current === null) return null
              check(
                current === listener.id || current === listener.sourcePath,
                'unadmitted follower speech interlocutor',
              )
              return listener
            },
            sameObject: (left, right) => left === right,
            initializeContext: () => {
              context()
              return {
                override: () => {
                  const binding = draft.attachmentBinding(id + '#31')
                  if (!binding) return null
                  const program = o.content.programs.get(binding.scriptId)
                  check(program, 'current follower override has no admitted DLG resource')
                  return program
                },
                facts: () =>
                  Object.freeze({
                    ...apply(followerFacts, o.social, [id, draft]),
                    resolveName: (which: 'pcname' | 'npcname') => {
                      context()
                      if (which === 'pcname') {
                        const value = readConvertedPlayerName(listener)
                        check(value, 'current examined PC name required')
                        return value
                      }
                      const known = apply(followerMet, o.social, [id, listener.id, draft]) as boolean,
                        field = known ? 'DESCRIPTION' : 'CRITTER_DESCRIPTION_UNKNOWN',
                        number = readConvertedDescriptionField(speaker, known ? 23 : 240),
                        row = o.content.names.document.rows.find(row => row.field === field && row.id === number)
                      check(row, 'current examined NPC name has no admitted source row')
                      return row.text
                    },
                  }),
              }
            },
            text: o.content.text,
            random: (min, max) => draft.random(min, max),
          },
          speaker,
          listener,
          kind,
          reason,
        )
        check(!resolved?.closed, 'follower float cannot close a private conversation')
        check((resolved?.speechId ?? -1) === -1, 'voiced follower text requires its actual audio owner')
        apply(followerFacing, owner, [id, listener.id, draft])
        const bindings = context()
        this.#enqueue(bindings.speaker, bindings.listener, resolved, draft)
        this.#bindings()
      } finally {
        this.#reading = false
      }
    })
  }
  /** Current admitted speakers only; no held-item/hidden actor census. Retired
   * identities are removed permanently until a later genuine float admits one. */
  currentActors(): readonly AuthorityOriginalFloatingSpeechActor[] {
    check(!this.#pending && !this.#reading, 'speech transaction is reserved')
    this.#reading = true
    try {
      this.#bindings()
      const actors = new Map<string, Binding>(),
        result: AuthorityOriginalFloatingSpeechActor[] = []
      for (const [id, binding] of this.#state.actors) {
        const row = this.#presentationRow(binding)
        if (row) {
          actors.set(id, binding)
          result.push(this.#projection(binding, row))
        }
      }
      this.#bindings()
      if (actors.size !== this.#state.actors.size) {
        this.#state = Object.freeze({ sequence: this.#state.sequence, actors })
        this.#published = this.#published.filter(line => actors.has(line.speaker.allocationId))
      }
      return Object.freeze(result)
    } finally {
      this.#reading = false
    }
  }
  drain(context: AuthorityOriginalFloatingSpeechStamp): readonly AuthorityOriginalFloatingSpeechLine[] {
    check(!this.#pending && !this.#reading, 'speech transaction is reserved')
    this.#reading = true
    try {
      const o = this.#bindings()
      check(
        integer(context.revision) &&
          integer(context.scriptEpoch, 1) &&
          integer(context.mapEpoch, 1) &&
          context.mapId === o.map.id,
        'invalid current publication stamp',
      )
      const stamp = Object.freeze({
          revision: context.revision,
          scriptEpoch: context.scriptEpoch,
          mapEpoch: context.mapEpoch,
          mapId: context.mapId,
        }),
        result: AuthorityOriginalFloatingSpeechLine[] = []
      for (const line of this.#published) {
        const speaker = this.#presentationRow(line.speaker),
          listener = this.#presentationRow(line.listener)
        if (!speaker || !listener) continue
        result.push(
          Object.freeze({
            version: 1,
            kind: 'native-text-bubble',
            sequence: line.sequence,
            actor: this.#projection(line.speaker, speaker),
            text: line.text,
            style: 0,
            durationSeconds: -1,
            speechId: -1,
            ...stamp,
          }),
        )
      }
      this.#bindings()
      this.#published = []
      return Object.freeze(result)
    } finally {
      this.#reading = false
    }
  }
  dispose(): void {
    check(!this.#pending && !this.#reading, 'cannot dispose reserved speech owner')
    this.#published = []
    this.#state = Object.freeze({ sequence: 0, actors: new Map() })
    this.#options = null
    this.#engine = null
  }
}
const followerPresent = AuthorityOriginalFloatingSpeech.prototype.followerSpeech
export function prepareAuthorityOriginalFollowerSpeech(
  host: AuthorityOriginalFloatingSpeech,
  ...args: Parameters<AuthorityOriginalFloatingSpeech['followerSpeech']>
): void {
  apply(followerPresent, host, args)
}
