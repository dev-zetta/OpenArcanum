import { authorityProfile } from '../../shared/profiler/runtime'
import type AuthorityOriginalNpcAgenda from './AuthorityOriginalNpcAgenda'
import type { AuthorityOriginalNpcAgendaExpected } from './AuthorityOriginalNpcAgenda'
import type { AuthorityOriginalNpcScriptMovementRoot } from './AuthorityOriginalNpcScriptMovement'
import type { OriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { AuthorityOriginalAttackCallback } from './AuthorityOriginalAttackPayload'
import { types } from 'node:util'
import { readOwnedRegistryGenerationMetadata, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
const scriptsOwnedRegistry = readOwnedRegistryGenerationMetadata,
  scriptsOwnedGet = registryMapGet
import { createHash, randomInt } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import ScriptEngine, {
  validateJson,
  validateDefinition,
  type PreparedScriptTransaction,
  type ScriptSnapshot,
  type ScriptAttachmentRegistration,
  type ScriptStationaryObjectState,
} from '../../shared/scripting/ScriptEngine'
import NodeScriptLoader from '../../shared/scripting/NodeScriptLoader'
import type {
  ScriptHost,
  ScriptObject,
  ScriptPresentation,
  ScriptResolver,
  ScriptInvocation,
  ScriptTravelWrite,
  ScriptObjectWrite,
  PreparedHostWrites,
  PreparedScriptParticipant,
  ScriptTransactionDraft,
} from '../../shared/scripting/ScriptApi'
import {
  record,
  integer,
  exactKeys,
  type AuthorityMap,
  type AuthorityEntity,
  type OwnWrite,
  type Transaction,
} from './AuthorityTypes'
import { prepareOwnWrites, prepareExactWrites } from './InventoryOwnership'
import { sameAuthorityWorld, activeAuthorityMap } from './AuthorityWorldScope'
import {
  runOriginalPortalOpenGoal,
  runOriginalPortalCloseGoal,
  type OriginalPortalGoalHost,
  type OriginalPortalGoalResult,
} from './OriginalPortalGoals'
import Manager, { readManagerNativeRegistration, type StagedEntityRegistration } from '../../shared/entity/Manager'
import type AuthorityOriginalPcCorpse from './AuthorityOriginalPcCorpse'
import type AuthorityItemTransactions from './AuthorityItemTransactions'
import type { AuthorityItemFinalCandidate } from './AuthorityItemTransactions'
import Entity from '../../shared/entity/Entity'
import Flags from '../../shared/Flags'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'

interface Binding {
  scriptId: string | null
  flags: number
  counters: number[]
}
export interface GeneratedScriptObjects {
  /** Complete active copied graphs, in NPC + seven immediate children order. */
  readonly objects: readonly AuthorityEntity[]
  readonly attachments: readonly {
    readonly objectId: string
    readonly slots: Readonly<
      Record<string, { readonly scriptId: string | null; readonly flags: number; readonly counters: readonly number[] }>
    >
  }[]
  readonly entityRegistry: ReadonlyMap<string, AuthorityEntity>
}
export interface PreparedGeneratedScripts extends PreparedScriptParticipant {
  preflightRollback(): void
  publish(): void
  discard(): void
}
interface AiPermission {
  scriptId: string
  allowed: boolean
}
interface Heartbeat {
  objectId: string
  attachmentId: string
  remainingMs: number
}
export interface AuthorityScriptSnapshot {
  version: 2
  engine: ScriptSnapshot
  heartbeats: Heartbeat[]
  rng: number
  aiPermissions: Record<string, AiPermission>
}
export interface PreparedAuthorityMetadata extends Transaction {
  preflight(after: boolean): void
}
export interface PreparedAuthorityRestore {
  transaction: PreparedScriptTransaction
  heartbeats: Heartbeat[]
  rng: number
  aiPermissions: Record<string, AiPermission>
  metadata: PreparedAuthorityMetadata
}
const attachmentId = (objectId: string, slot: number) => `${objectId}#${slot}`
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const emptyResolver: ScriptResolver = { contentIdentity: hash('openarcanum-no-scripts-v1'), resolve: () => undefined }
const originalSpellFlags = new Set(projectOriginalFlags('SPELL_FLAGS', 0xffffffff))
const retainedScriptEngineAlive = (ScriptEngine.prototype as unknown as { assertAlive(): void }).assertAlive
const stationaryObjectStates = ScriptEngine.prototype.assertStationaryObjectStates,
  queryAssertDraft = ScriptEngine.prototype.assertDraft,
  requireUnboundAttachment = ScriptEngine.prototype.requireUnboundAttachment,
  peekScriptBinding = ScriptEngine.prototype.peekBinding
const scriptSlotAllocationCapture = Manager.prototype.captureEntityAllocation
const scriptWorldReaders = new WeakMap<object, (player: AuthorityEntity) => AuthorityMap>()
/** Genuine constructor-owned binding map, which may differ from the active
 * geometry after travel. This grants no script attachment or target access. */
export function readAuthorityScriptsBindingMap(service: unknown, player: AuthorityEntity): AuthorityMap {
  const read = service && typeof service === 'object' ? scriptWorldReaders.get(service) : undefined
  if (!read) throw new Error('Genuine script world owner required')
  return read(player)
}

interface SourceNpcAgendaRow {
  readonly actor: AuthorityEntity
  readonly metadata: OriginalNpcEquipmentContent
}
interface SourceNpcAgendaBinding {
  readonly owner: WeakRef<AuthorityOriginalNpcAgenda>
  readonly root: WeakRef<AuthorityOriginalNpcScriptMovementRoot>
}
const AgendaScriptMap = Map,
  AgendaScriptWeakRef = WeakRef,
  agendaScriptApply = Reflect.apply,
  agendaScriptDeref = WeakRef.prototype.deref,
  agendaScriptMapGet = Map.prototype.get,
  agendaScriptMapSet = Map.prototype.set,
  agendaScriptMapEach = Map.prototype.forEach,
  agendaScriptMapClear = Map.prototype.clear,
  agendaScriptMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  agendaScriptOwn = Object.getOwnPropertyDescriptor,
  agendaScriptHasOwn = Object.hasOwn,
  agendaScriptKeys = Reflect.ownKeys,
  agendaScriptArray = Array.isArray,
  agendaScriptFreeze = Object.freeze
let sourceAgendaBootstrapReader:
    | typeof import('./AuthorityServer').readAuthorityOriginalNpcAgendaScriptsBootstrap
    | undefined,
  sourceAgendaEnrollmentReader:
    | typeof import('./AuthorityOriginalNpcAgenda').readAuthorityOriginalNpcAgendaEnrollment
    | undefined,
  sourceAgendaInvocationReader:
    | typeof import('./AuthorityOriginalNpcAgenda').readAuthorityOriginalNpcAgendaInvocation
    | undefined,
  sourceAgendaCanRun: typeof import('./AuthorityOriginalNpcAgenda').canAuthorityOriginalNpcAgendaRunAi | undefined
function agendaScriptCheck(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Source NPC agenda Scripts: ' + detail)
}
function agendaScriptData(value: unknown, key: PropertyKey): unknown {
  agendaScriptCheck(value && typeof value === 'object' && !types.isProxy(value), 'own DATA record required')
  const d = agendaScriptOwn(value, key)
  agendaScriptCheck(d && agendaScriptHasOwn(d, 'value'), 'own DATA field required: ' + String(key))
  return d.value
}
function sourceAgendaEnrollment(owner: AuthorityOriginalNpcAgenda, expected: AuthorityOriginalNpcAgendaExpected) {
  const read = (sourceAgendaEnrollmentReader ??= (
    require('./AuthorityOriginalNpcAgenda') as typeof import('./AuthorityOriginalNpcAgenda')
  ).readAuthorityOriginalNpcAgendaEnrollment)
  return read(owner, expected)
}
function sourceAgendaInvocation(
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
  draft: ScriptTransactionDraft,
) {
  const read = (sourceAgendaInvocationReader ??= (
    require('./AuthorityOriginalNpcAgenda') as typeof import('./AuthorityOriginalNpcAgenda')
  ).readAuthorityOriginalNpcAgendaInvocation)
  return read(owner, expected, draft)
}

/** Original bindings and heartbeat policy are data; the renderer never dispatches them. */
export default class AuthorityScripts {
  readonly engine: ScriptEngine
  readonly contentIdentity: string
  private readonly bindingMap: AuthorityMap
  readonly bindings = new Map<string, Map<number, Binding>>()
  readonly inactiveHeartbeats: { objectId: string; scriptId: string }[] = []
  private heartbeats: Heartbeat[] = []
  private readonly enabledHeartbeatScripts = new Set<string>()
  private aiPermissions: Record<string, AiPermission> = {}
  private rng = randomInt(1, 0x100000000)
  private readonly objects = new Map<string, AuthorityEntity>()
  private readonly fixedObjects = new Map<string, AuthorityEntity>()
  private generatedObjects = new Map<string, string>()
  private preparingObjects: ReadonlyMap<string, AuthorityEntity> | null = null
  private preparingBindings: ReadonlyMap<string, Map<number, Binding>> | null = null
  private preparingRegistry: ReadonlyMap<string, AuthorityEntity> | null = null
  #pcCorpseSlotRegistry: Readonly<{
    manager: WeakRef<Manager>
    player: WeakRef<AuthorityEntity>
    before: WeakRef<ReadonlyMap<string, Entity>>
    after: WeakRef<ReadonlyMap<string, Entity>>
    registration: WeakRef<StagedEntityRegistration>
    lifecycle: Readonly<{ actor: AuthorityEntity; destroyed(): boolean }>
  }> | null = null
  #npcDestruction: import('./AuthorityOriginalNpcDestruction').default | null = null
  bindNpcDestruction(owner: import('./AuthorityOriginalNpcDestruction').default): void {
    if (this.disposed || this.#npcDestruction) throw Error('Script NPC lifetime is already bound or disposed')
    ;(
      require('./AuthorityOriginalNpcDestruction') as typeof import('./AuthorityOriginalNpcDestruction')
    ).assertAuthorityNpcDestructionScripts(owner, this)
    this.#npcDestruction = owner
  }
  #scriptNpcLifetime(entity: AuthorityEntity): boolean {
    if (!this.#npcDestruction) return false
    return (
      require('./AuthorityOriginalNpcDestruction') as typeof import('./AuthorityOriginalNpcDestruction')
    ).readAuthorityNpcDestructionScriptObject(this.#npcDestruction, this, entity)
  }
  #nativeTileObject: {
    readonly actor: AuthorityEntity
    readonly draft: ScriptTransactionDraft
    readonly location: readonly [number, number]
  } | null = null
  #sourceNpcAgendaRows = new AgendaScriptMap<string, SourceNpcAgendaRow>()
  #sourceNpcAgendaBinding: SourceNpcAgendaBinding | null = null
  private disposed = false
  private tickFailure: Error | null = null
  private readonly restores = new WeakMap<
    PreparedAuthorityRestore,
    {
      status: 'prepared' | 'restored' | 'rolled-back'
      metadata: PreparedAuthorityMetadata
      transaction: PreparedScriptTransaction
      dialogScripts: ReadonlyMap<string, string>
      preflight: () => void
      metadataPreflight: (after: boolean) => void
    }
  >()
  assertBindings(map: AuthorityMap, player: AuthorityEntity): void {
    if (this.disposed || this.bindingMap !== map || this.fixedObjects.get(player.id) !== player)
      throw new Error('Script service belongs to another authority world')
  }
  /** A real43E770 crossing has staged LOCATION before444270 invokes its tile
   * SCR. Expose that exact candidate to this invocation without projecting or
   * fabricating an Entity. The same parent draft owns every script effect. */
  withNativeTileUse<T>(
    native: AuthorityOriginalAttackNative,
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
    body: () => T,
  ): T {
    if (this.#nativeTileObject) throw new Error('Native tile script object view is nonreentrant')
    const routes = require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative'),
      owners = routes.readAuthorityOriginalAttackNativeBindings(native),
      claim = routes.readAuthorityOriginalAttackNativeCrossingClaim(native, world, token, draft, 'refresh')
    if (owners.world !== world || owners.scripts !== this || owners.engine !== this.engine)
      throw new Error('Actual Native tile script owners required')
    this.engine.assertDraft(draft)
    this.assertBindings(owners.map, owners.player)
    const actor = owners.actor,
      id = actor.sourcePath,
      base = actor.base,
      lease = owners.manager.captureEntityAllocation(actor as unknown as Entity),
      view = {
        actor,
        draft,
        location: Object.freeze([claim.location.high, claim.location.low]) as readonly [number, number],
      }
    const close = () => {
      this.assertBindings(owners.map, owners.player)
      if (
        !lease.isCurrent() ||
        this.objects.get(id) !== actor ||
        actor.base !== base ||
        actor.map !== owners.map ||
        actor.sourcePath !== id ||
        routes.readAuthorityOriginalAttackNativeCrossingClaim(native, world, token, draft, 'refresh') !== claim
      )
        throw new Error('Native tile script object view changed')
    }
    close()
    this.#nativeTileObject = view
    let value: T | undefined,
      failed = false,
      fault: unknown
    try {
      const projected = this.engine.host.getObject(id, draft)
      if (
        !projected ||
        projected.type !== base.type ||
        projected.location?.[0] !== view.location[0] ||
        projected.location?.[1] !== view.location[1]
      )
        throw new Error('Native tile triggerer location projection unavailable')
      value = body()
      if (types.isPromise(value)) {
        void value.catch(() => {})
        throw new Error('Native tile script object view must finish synchronously')
      }
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      close()
      if (this.#nativeTileObject !== view) throw new Error('Native tile script object scope changed')
    } catch (error) {
      if (failed) fault = new AggregateError([fault, error], 'Native tile script and object view close failed')
      else {
        failed = true
        fault = error
      }
    } finally {
      this.#nativeTileObject = null
    }
    if (failed) throw fault
    return value as T
  }
  withPcNativeTileUse<T>(
    motion: import('./AuthorityOriginalPcMotion').default,
    world: AuthorityOriginalSpellWorld,
    token: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
    body: () => T,
  ): T {
    const routes = require('./AuthorityOriginalPcMotion') as typeof import('./AuthorityOriginalPcMotion'),
      claim = routes.readAuthorityOriginalPcActionCrossingClaim(motion, world, token, draft, 'refresh'),
      b = claim.bindings
    if (this.#nativeTileObject || b.scripts !== this) throw new Error('Actual exclusive PC tile script view required')
    this.engine.assertDraft(draft)
    this.assertBindings(b.map, b.player)
    const actor = b.player,
      id = actor.id,
      sourcePath = actor.sourcePath,
      base = actor.base,
      lease = b.manager.captureEntityAllocation(actor as unknown as Entity),
      view = {
        actor,
        draft,
        location: Object.freeze([claim.location.high, claim.location.low]) as readonly [number, number],
      }
    const close = () => {
      this.assertBindings(b.map, actor)
      if (
        !lease.isCurrent() ||
        this.objects.get(id) !== actor ||
        actor.base !== base ||
        actor.map !== b.map ||
        actor.sourcePath !== sourcePath ||
        routes.readAuthorityOriginalPcActionCrossingClaim(motion, world, token, draft, 'refresh') !== claim
      )
        throw new Error('PC tile script view changed')
    }
    close()
    this.#nativeTileObject = view
    let value: T | undefined,
      failed = false,
      fault: unknown
    try {
      const projected = this.engine.host.getObject(id, draft)
      if (
        !projected ||
        projected.type !== 'Pc' ||
        projected.location?.[0] !== view.location[0] ||
        projected.location?.[1] !== view.location[1]
      )
        throw new Error('Actual PC candidate tile location unavailable')
      value = body()
      if (types.isPromise(value)) {
        void value.catch(() => {})
        throw new Error('PC tile script view must finish synchronously')
      }
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      close()
      if (this.#nativeTileObject !== view) throw new Error('PC tile script view changed')
    } catch (error) {
      if (failed) fault = new AggregateError([fault, error], 'PC tile script and scope close failed')
      else {
        failed = true
        fault = error
      }
    } finally {
      this.#nativeTileObject = null
    }
    if (failed) throw fault
    return value as T
  }
  private constructor(
    map: AuthorityMap,
    player: AuthorityEntity,
    resolver: ScriptResolver,
    symbols: ConstructorParameters<typeof ScriptEngine>[0]['symbols'],
    effects: (effect: ScriptPresentation) => void,
    initialFlags?: ConstructorParameters<typeof ScriptEngine>[0]['initialFlags'],
    prepareTeleports?: ScriptHost['prepareTeleports'],
    dialogueServices: Pick<
      ScriptHost,
      | 'party'
      | 'prepareDialogues'
      | 'dialogueState'
      | 'stageObjectOff'
      | 'prepareObjectConsequences'
      | 'finalizeDraft'
      | 'prepareFinalizedWorld'
      | 'items'
      | 'newspapers'
      | 'written'
      | 'containers'
      | 'itemTransfers'
      | 'currency'
      | 'campaign'
      | 'dispatchHostEvent'
      | 'discardHostEvent'
      | 'critterConditions'
      | 'actorMetadata'
      | 'queuedMovement'
      | 'queuedItemUse'
      | 'objectRotation'
      | 'portalFrames'
      | 'select'
      | 'metBefore'
      | 'resources'
      | 'stats'
      | 'soundSchemes'
      | 'itemPower'
      | 'eyeCandy'
      | 'floatingSpeech'
      | 'scrollDistance'
    > & {
      randomProfile?: ConstructorParameters<typeof ScriptEngine>[0]['randomProfile']
      itemAttachmentSlot?: ScriptHost['attachmentSlot']
      itemObject?: (
        id: string,
        draft?: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft,
      ) => ScriptObject | null
    } = {},
  ) {
    for (const entity of map.entityManager.entities.values())
      if (entity.sourcePath) this.objects.set(entity.sourcePath, entity)
    this.objects.set(player.id, player)
    for (const entry of this.objects) this.fixedObjects.set(...entry)
    this.bindingMap = map
    const host: ScriptHost = {
      // Forward the engine's sealed candidate-clock context unchanged. These
      // hooks run after draft revocation and must not read the live clock as a
      // substitute for a scheduled invocation's candidate time.
      ...(prepareTeleports ? { prepareTeleports } : {}),
      ...dialogueServices,
      ...(dialogueServices.prepareFinalizedWorld
        ? {
            prepareFinalizedWorld: (
              draft: ScriptTransactionDraft,
              context: import('../../shared/scripting/ScriptApi').ScriptObjectConsequenceContext,
            ) => {
              // Generated attachment registration is one participant in an outer
              // NPC/checkpoint transaction. Its owner installs the complete roster.
              if (this.preparingRegistry) return
              return dialogueServices.prepareFinalizedWorld!(draft, context)
            },
          }
        : {}),
      getObject: (id, draft) => {
        const item = dialogueServices.itemObject?.(id, draft)
        if (item) return item
        const entity = (this.preparingObjects ?? this.objects).get(id)
        if (!entity || !sameAuthorityWorld(map, entity.map)) return null
        const value: ScriptObject = {
          id,
          ...(entity.map.id ? { mapId: entity.map.id } : {}),
          type: entity.base.type,
          prototype: entity.base.prototype,
          location:
            this.#nativeTileObject?.actor === entity && this.#nativeTileObject.draft === draft
              ? this.#nativeTileObject.location
              : [entity.base.location.x, entity.base.location.y],
        }
        return value
      },
      isOff: id => {
        const entity = (this.preparingObjects ?? this.objects).get(id)
        return !!entity && (entity.scriptOff ?? entity.base.flags.has('Off'))
      },
      // Original004451B0 opcode20 reads SPELL_FLAGS before NAME. A current
      // MindControlled object cannot match, even if its NAME is unavailable.
      // Names are numeric metadata; localized labels and PC_PLAYER_NAME are
      // unrelated. Match the same physical/preparing allocation as getObject.
      isNamed: (id, nameId) => {
        const registry = this.preparingRegistry ?? map.entityManager.entities,
          entity = (this.preparingObjects ?? this.objects).get(id) ?? registry.get(id)
        if (this.disposed || !entity || !sameAuthorityWorld(map, entity.map) || registry.get(entity.id) !== entity) {
          throw new Error('Script object NAME allocation is unavailable')
        }
        let mindControlled = false
        // Existing optional Spell-component convention represents native zero.
        // A present malformed component or unknown flag is never zero/default.
        if (entity.spell !== undefined) {
          const flags = entity.spell?.flags
          if (!(flags instanceof Flags)) throw new Error('Script object SPELL_FLAGS are unavailable')
          for (const flag of flags) {
            if (!originalSpellFlags.has(flag)) throw new Error('Script object SPELL_FLAGS contain an unknown flag')
            if (flag === 'MindControlled') mindControlled = true
          }
        }
        if (mindControlled) return false
        const name = entity.base.nameIndex
        if (!integer(name) || name < -0x80000000 || name > 0x7fffffff)
          throw new Error('Script object NAME is unavailable')
        return name === nameId
      },
      attachmentSlot: (object, point, draft) => {
        const born = dialogueServices.itemAttachmentSlot?.(object, point, draft)
        if (born) return born
        const objects = this.preparingObjects ?? this.objects,
          bindings = this.preparingBindings ?? this.bindings
        const entity = objects.get(object.id),
          source = entity?.sourcePath
        // Only recovered object metadata attests an absent slot's zero header.
        // In particular, an arbitrary newly born item is not such evidence.
        if (
          this.disposed ||
          !integer(point) ||
          point < 0 ||
          point > 35 ||
          !entity ||
          !source ||
          objects.get(source) !== entity ||
          !bindings.has(source) ||
          entity.base.type === 'Trap' ||
          !sameAuthorityWorld(map, entity.map) ||
          object.type !== entity.base.type ||
          object.prototype !== entity.base.prototype
        )
          return null
        const entries = bindings.get(source)!,
          binding = entries.get(point)
        const initial = binding ? structuredClone(binding) : { scriptId: null, flags: 0, counters: [0, 0, 0, 0] }
        const contents = JSON.stringify(initial),
          base = entity.base,
          ownerMap = entity.map,
          id = entity.id,
          type = base.type,
          prototype = base.prototype
        const priorObjects = this.objects,
          priorBindings = this.bindings,
          priorRegistry = map.entityManager.entities
        const registry = this.preparingRegistry ?? priorRegistry
        const priorEntry = priorRegistry.get(id),
          movableCritter = type === 'Pc' || type === 'Npc'
        // A projectile/item birth may replace the registry while retaining
        // this exact actor allocation. The Manager's private lifetime token,
        // not an unrelated population's Map identity, owns that source slot.
        const manager = map.entityManager,
          allocation =
            manager instanceof Manager && entity instanceof Entity && scriptsOwnedGet(manager.entities, id) === entity
              ? scriptSlotAllocationCapture.call(manager, entity)
              : null
        const retainedAllocation = () => !!allocation && map.entityManager === manager && allocation.isCurrent()
        const validate = () => {
          if (
            this.disposed ||
            (this.objects !== objects && this.objects !== priorObjects) ||
            (this.bindings !== bindings && this.bindings !== priorBindings) ||
            (map.entityManager.entities !== registry &&
              map.entityManager.entities !== priorRegistry &&
              !this.#corpseSlotRegistryCurrent(priorRegistry, entity, point) &&
              !retainedAllocation()) ||
            registry.get(id) !== entity ||
            priorRegistry.get(id) !== priorEntry ||
            objects.get(source) !== entity ||
            objects.get(object.id) !== entity ||
            bindings.get(source) !== entries ||
            entries.get(point) !== binding ||
            JSON.stringify(binding ?? { scriptId: null, flags: 0, counters: [0, 0, 0, 0] }) !== contents ||
            entity.sourcePath !== source ||
            entity.id !== id ||
            (!movableCritter && entity.map !== ownerMap) ||
            entity.base !== base ||
            base.type !== type ||
            base.prototype !== prototype ||
            !sameAuthorityWorld(map, entity.map) ||
            (allocation && !retainedAllocation())
          )
            throw new Error('Physical script slot source was superseded')
        }
        validate()
        return { id: attachmentId(source, point), initial, validate }
      },
      prepareObjectWrites: writes => {
        const identities: (() => boolean)[] = []
        const values: OwnWrite[] = writes.map(write => {
          const entity = (this.preparingObjects ?? this.objects).get(write.targetId)
          // Off stays independent of lifetime. A genuine direct-destruction
          // owner attests its enrolled allocation across apply/undo/restore.
          if (
            !entity ||
            !sameAuthorityWorld(map, entity.map) ||
            entity.base.type !== 'Npc' ||
            (entity.base.flags.has('Destroyed') && !this.#scriptNpcLifetime(entity))
          )
            throw new Error(`Unsupported script Off target: ${write.targetId}`)
          const base = entity.base,
            id = entity.id,
            source = entity.sourcePath,
            ownerMap = entity.map
          identities.push(
            () =>
              entity.base === base &&
              entity.id === id &&
              entity.sourcePath === source &&
              entity.map === ownerMap &&
              sameAuthorityWorld(map, ownerMap) &&
              base.type === 'Npc' &&
              (!base.flags.has('Destroyed') || this.#scriptNpcLifetime(entity)),
          )
          return [entity, 'scriptOff', write.off]
        })
        const guard = () => {
          if (identities.some(check => !check())) throw new Error('Script Off target was superseded')
        }
        const prepared = prepareExactWrites(values, guard, guard)
        return {
          apply: () => prepared.apply(),
          rollback: () => prepared.rollback(),
          preflightRollback: () => prepared.preflight(true),
        }
      },
      emitPresentation: (effect, recipientId) => {
        if (recipientId === undefined || recipientId === null || recipientId === player.id) effects(effect)
      },
    }
    this.engine = new ScriptEngine({
      host,
      resolver,
      symbols,
      initialFlags,
      randomProfile: dialogueServices.randomProfile,
      seed: randomInt(dialogueServices.randomProfile === 'original-lcg15-v1' ? 0 : 1, 0x100000000),
    })
    this.contentIdentity = resolver.contentIdentity
    const manager = map.entityManager,
      engine = this.engine,
      fixed = this.fixedObjects,
      id = player.id,
      base = player.base,
      lease =
        manager instanceof Manager && player instanceof Entity
          ? Manager.prototype.captureEntityAllocation.call(manager, player)
          : null
    scriptWorldReaders.set(this, expectedPlayer => {
      if (
        this.disposed ||
        expectedPlayer !== player ||
        this.bindingMap !== map ||
        this.engine !== engine ||
        this.fixedObjects !== fixed ||
        Map.prototype.get.call(fixed, id) !== player ||
        map.entityManager !== manager ||
        !lease?.isCurrent() ||
        player.id !== id ||
        player.base !== base ||
        base.type !== 'Pc' ||
        !sameAuthorityWorld(map, player.map)
      )
        throw new Error('Script world player binding was superseded')
      return map
    })
  }
  joinPcCorpseSlots(
    owner: AuthorityOriginalPcCorpse,
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    transactions: AuthorityItemTransactions,
    value: AuthorityItemFinalCandidate,
  ): void {
    const s = (
        require('./AuthorityOriginalPcCorpse') as typeof import('./AuthorityOriginalPcCorpse')
      ).readAuthorityPcCorpseScriptSlotRegistration(owner, this, world, draft),
      items = require('./AuthorityItemTransactions') as typeof import('./AuthorityItemTransactions'),
      candidate = items.readAuthorityItemFinalCandidate(value, transactions),
      manager = s.manager
    items.readAuthorityItemFinalCandidateOwnershipFlags(value, transactions, {
      draft,
      engine: this.engine,
      ownership: s.ownership,
    })
    if (
      this.disposed ||
      this.bindingMap.entityManager !== (manager as unknown) ||
      !candidate.registration ||
      candidate.registration.entityRegistry !== candidate.entityRegistry
    )
      throw Error('Actual corpse slot registration required')
    const before = manager.entities,
      after = candidate.entityRegistry,
      reading = readManagerNativeRegistration(manager, candidate.registration, after)
    if (
      reading.phase !== 'prepared' ||
      reading.beforeRegistry !== before ||
      reading.entityRegistry !== after ||
      before.get(s.player.id) !== (s.player as unknown) ||
      after.get(s.player.id) !== (s.player as unknown)
    )
      throw Error('Corpse slot registration changed its actual PC allocation')
    this.#pcCorpseSlotRegistry = Object.freeze({
      manager: new WeakRef(manager),
      player: new WeakRef(s.player),
      before: new WeakRef(before),
      after: new WeakRef(after),
      registration: new WeakRef(candidate.registration),
      lifecycle: s.lifecycle,
    })
  }
  joinNpcCorpseSlots(
    owner: import('./AuthorityOriginalNpcCorpse').default,
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    transactions: AuthorityItemTransactions,
    value: AuthorityItemFinalCandidate,
  ): void {
    const s = (
        require('./AuthorityOriginalNpcCorpse') as typeof import('./AuthorityOriginalNpcCorpse')
      ).readAuthorityNpcCorpseScriptSlotRegistration(owner, this, world, draft),
      items = require('./AuthorityItemTransactions') as typeof import('./AuthorityItemTransactions'),
      candidate = items.readAuthorityItemFinalCandidate(value, transactions),
      manager = s.manager
    items.readAuthorityItemFinalCandidateOwnershipFlags(value, transactions, {
      draft,
      engine: this.engine,
      ownership: s.ownership,
    })
    if (
      this.disposed ||
      this.bindingMap.entityManager !== (manager as unknown) ||
      !candidate.registration ||
      candidate.registration.entityRegistry !== candidate.entityRegistry
    )
      throw Error('Actual NPC corpse slot registration required')
    const before = manager.entities,
      after = candidate.entityRegistry,
      reading = readManagerNativeRegistration(manager, candidate.registration, after)
    if (
      reading.phase !== 'prepared' ||
      reading.beforeRegistry !== before ||
      reading.entityRegistry !== after ||
      before.get(s.actor.id) !== (s.actor as unknown) ||
      after.get(s.actor.id) !== (s.actor as unknown)
    )
      throw Error('Corpse slot registration changed its actual NPC allocation')
    this.#pcCorpseSlotRegistry = Object.freeze({
      manager: new WeakRef(manager),
      player: new WeakRef(s.actor),
      before: new WeakRef(before),
      after: new WeakRef(after),
      registration: new WeakRef(candidate.registration),
      lifecycle: s.lifecycle,
    })
  }
  #corpseSlotRegistryCurrent(
    before: ReadonlyMap<string, AuthorityEntity>,
    player: AuthorityEntity,
    point: number,
  ): boolean {
    const join = this.#pcCorpseSlotRegistry,
      manager = join?.manager.deref(),
      after = join?.after.deref(),
      registration = join?.registration.deref()
    if (
      !join ||
      !manager ||
      !after ||
      !registration ||
      point !== 2 ||
      join.player.deref() !== player ||
      join.before.deref() !== (before as unknown) ||
      manager.entities !== after
    )
      return false
    const r = readManagerNativeRegistration(manager, registration, after)
    if (
      r.beforeRegistry !== (before as unknown) ||
      r.entityRegistry !== after ||
      (r.phase !== 'applied' && r.phase !== 'published') ||
      r.completion !== 'open' ||
      after.get(player.id) !== (player as unknown)
    )
      return false
    join.lifecycle.destroyed()
    return true
  }
  /** Queries require the current registry, outside prepared births/restores. */
  assertCurrentQueryWorld(player: AuthorityEntity, draft: ScriptTransactionDraft): void {
    readAuthorityScriptsBindingMap(this, player)
    if (this.preparingObjects || this.preparingBindings || this.preparingRegistry)
      throw new Error('Script query cannot read a prepared registry world')
    queryAssertDraft.call(this.engine, draft)
    readAuthorityScriptsBindingMap(this, player)
    if (this.preparingObjects || this.preparingBindings || this.preparingRegistry)
      throw new Error('Script query world changed during admission')
  }
  /** Captured host-only batch proof. The actual constructor-owned player/world
   * and unprepared registry are checked around the exact Engine operation. */
  assertStationaryObjectStates(
    player: AuthorityEntity,
    draft: ScriptTransactionDraft,
    expected: readonly ScriptStationaryObjectState[],
  ): void {
    const review = () => {
      readAuthorityScriptsBindingMap(this, player)
      if (this.preparingObjects || this.preparingBindings || this.preparingRegistry)
        throw new Error('Script query cannot read a prepared registry world')
      queryAssertDraft.call(this.engine, draft)
    }
    review()
    stationaryObjectStates.call(this.engine, draft, expected)
    review()
  }
  static async load(options: {
    map: AuthorityMap
    player: AuthorityEntity
    dataPath: string
    manifestPath?: string
    npcAgendaBootstrap?: object
    initialFlags?: ConstructorParameters<typeof ScriptEngine>[0]['initialFlags']
    bindings: unknown
    descriptor: unknown
    effects(effect: ScriptPresentation): void
    prepareTeleports?: ScriptHost['prepareTeleports']
    stageObjectOff?: ScriptHost['stageObjectOff']
    prepareObjectConsequences?: ScriptHost['prepareObjectConsequences']
    party?: ScriptHost['party']
    prepareDialogues?: ScriptHost['prepareDialogues']
    dialogueState?: ScriptHost['dialogueState']
    finalizeDraft?: ScriptHost['finalizeDraft']
    prepareFinalizedWorld?: ScriptHost['prepareFinalizedWorld']
    objectRotation?: ScriptHost['objectRotation']
    portalFrames?: ScriptHost['portalFrames']
    queuedItemUse?: ScriptHost['queuedItemUse']
    randomProfile?: ConstructorParameters<typeof ScriptEngine>[0]['randomProfile']
    dispatchHostEvent?: ScriptHost['dispatchHostEvent']
    discardHostEvent?: ScriptHost['discardHostEvent']
    critterConditions?: ScriptHost['critterConditions']
    actorMetadata?: ScriptHost['actorMetadata']
    queuedMovement?: ScriptHost['queuedMovement']
    select?: ScriptHost['select']
    metBefore?: ScriptHost['metBefore']
    floatingSpeech?: ScriptHost['floatingSpeech']
    scrollDistance?: ScriptHost['scrollDistance']
    critterEffects?: ScriptHost['critterEffects']
    written?: ScriptHost['written']
    newspapers?: ScriptHost['newspapers']
    items?: ScriptHost['items']
    containers?: ScriptHost['containers']
    itemTransfers?: ScriptHost['itemTransfers']
    currency?: ScriptHost['currency']
    ammunition?: ScriptHost['ammunition']
    campaign?: ScriptHost['campaign']
    resources?: ScriptHost['resources']
    stats?: ScriptHost['stats']
    soundSchemes?: ScriptHost['soundSchemes']
    itemPower?: ScriptHost['itemPower']
    eyeCandy?: ScriptHost['eyeCandy']
    itemAttachmentSlot?: ScriptHost['attachmentSlot']
    itemObject?: (
      id: string,
      draft?: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft,
    ) => ScriptObject | null
  }): Promise<AuthorityScripts> {
    const { map, player, dataPath, bindings, descriptor } = options
    // The actual Server consumes an opaque initial-Source token before module
    // loading or legacy jitter. It grants only scheduler exclusion, never AI.
    const sourceAgenda =
      options.npcAgendaBootstrap === undefined
        ? undefined
        : (sourceAgendaBootstrapReader ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
            .readAuthorityOriginalNpcAgendaScriptsBootstrap)(options.npcAgendaBootstrap, map, player)
    const sourceAgendaRows = new AgendaScriptMap<string, SourceNpcAgendaRow>()
    if (sourceAgenda) {
      agendaScriptCheck(
        agendaScriptData(sourceAgenda, 'map') === map && agendaScriptData(sourceAgenda, 'player') === player,
        'foreign bootstrap world',
      )
      const rows = agendaScriptData(sourceAgenda, 'rows')
      agendaScriptCheck(agendaScriptArray(rows) && !types.isProxy(rows), 'dense actual bootstrap rows required')
      const count = agendaScriptData(rows, 'length')
      agendaScriptCheck(
        typeof count === 'number' &&
          Number.isSafeInteger(count) &&
          count > 0 &&
          count <= 128 &&
          agendaScriptKeys(rows).length === count + 1,
        'bounded complete bootstrap roster required',
      )
      for (let i = 0; i < count; i++) {
        const row = agendaScriptData(rows, String(i))
        agendaScriptCheck(
          row && typeof row === 'object' && !types.isProxy(row) && agendaScriptKeys(row).length === 2,
          'exact bootstrap row required',
        )
        const actor = agendaScriptData(row, 'actor') as AuthorityEntity,
          metadata = agendaScriptData(row, 'metadata') as OriginalNpcEquipmentContent
        agendaScriptCheck(
          actor && metadata && typeof actor === 'object' && !types.isProxy(actor),
          'actual bootstrap actor and metadata required',
        )
        const id = agendaScriptData(actor, 'sourcePath')
        agendaScriptCheck(
          typeof id === 'string' && id.length > 0 && !agendaScriptApply(agendaScriptMapGet, sourceAgendaRows, [id]),
          'unique actual bootstrap source path required',
        )
        agendaScriptApply(agendaScriptMapSet, sourceAgendaRows, [id, agendaScriptFreeze({ actor, metadata })])
      }
    }
    let manifestPath = options.manifestPath
    let enabledHeartbeats: string[] = []
    if (descriptor !== null) {
      if (
        !record(descriptor) ||
        descriptor.format !== 'openarcanum-script-module' ||
        descriptor.version !== 1 ||
        typeof descriptor.manifest !== 'string' ||
        path.isAbsolute(descriptor.manifest) ||
        descriptor.manifest.split(/[\\/]/).includes('..')
      )
        throw new Error('Invalid script module descriptor')
      if (!manifestPath) manifestPath = path.join(dataPath, descriptor.manifest)
      if (
        descriptor.heartbeatScripts !== undefined &&
        (!Array.isArray(descriptor.heartbeatScripts) || descriptor.heartbeatScripts.some(id => typeof id !== 'string'))
      )
        throw new Error('Invalid heartbeat compatibility profile')
      enabledHeartbeats = (descriptor.heartbeatScripts as string[] | undefined) || []
    }
    let resolver: ScriptResolver = emptyResolver
    let symbols: ConstructorParameters<typeof ScriptEngine>[0]['symbols']
    if (manifestPath) {
      try {
        await fs.access(manifestPath)
        const loader = new NodeScriptLoader(manifestPath, { realm: 'server' })
        resolver = loader
        symbols = loader.symbols
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT' || bindings !== null) throw error
      }
    }
    const runtime = new AuthorityScripts(
      map,
      player,
      resolver,
      symbols,
      options.effects,
      options.initialFlags,
      options.prepareTeleports,
      {
        ...(options.party ? { party: options.party } : {}),
        ...(options.prepareDialogues ? { prepareDialogues: options.prepareDialogues } : {}),
        ...(options.finalizeDraft ? { finalizeDraft: options.finalizeDraft } : {}),
        ...(options.prepareFinalizedWorld ? { prepareFinalizedWorld: options.prepareFinalizedWorld } : {}),
        ...(options.prepareObjectConsequences ? { prepareObjectConsequences: options.prepareObjectConsequences } : {}),
        ...(options.stageObjectOff ? { stageObjectOff: options.stageObjectOff } : {}),
        ...(options.critterEffects ? { critterEffects: options.critterEffects } : {}),
        ...(options.written ? { written: options.written } : {}),
        ...(options.newspapers ? { newspapers: options.newspapers } : {}),
        ...(options.itemAttachmentSlot ? { itemAttachmentSlot: options.itemAttachmentSlot } : {}),
        ...(options.items ? { items: options.items } : {}),
        ...(options.containers ? { containers: options.containers } : {}),
        ...(options.itemTransfers ? { itemTransfers: options.itemTransfers } : {}),
        ...(options.currency ? { currency: options.currency } : {}),
        ...(options.campaign ? { campaign: options.campaign } : {}),
        ...(options.itemObject ? { itemObject: options.itemObject } : {}),
        ...(options.ammunition ? { ammunition: options.ammunition } : {}),
        ...(options.randomProfile ? { randomProfile: options.randomProfile } : {}),
        ...(options.dispatchHostEvent ? { dispatchHostEvent: options.dispatchHostEvent } : {}),
        ...(options.discardHostEvent ? { discardHostEvent: options.discardHostEvent } : {}),
        ...(options.critterConditions ? { critterConditions: options.critterConditions } : {}),
        ...(options.actorMetadata ? { actorMetadata: options.actorMetadata } : {}),
        ...(options.queuedMovement ? { queuedMovement: options.queuedMovement } : {}),
        ...(options.queuedItemUse ? { queuedItemUse: options.queuedItemUse } : {}),
        ...(options.objectRotation ? { objectRotation: options.objectRotation } : {}),
        ...(options.portalFrames ? { portalFrames: options.portalFrames } : {}),
        ...(options.select ? { select: options.select } : {}),
        ...(options.metBefore ? { metBefore: options.metBefore } : {}),
        ...(options.dialogueState ? { dialogueState: options.dialogueState } : {}),
        ...(options.floatingSpeech ? { floatingSpeech: options.floatingSpeech } : {}),
        ...(options.scrollDistance ? { scrollDistance: options.scrollDistance } : {}),
        ...(options.resources ? { resources: options.resources } : {}),
        ...(options.stats ? { stats: options.stats } : {}),
        ...(options.soundSchemes ? { soundSchemes: options.soundSchemes } : {}),
        ...(options.itemPower ? { itemPower: options.itemPower } : {}),
        ...(options.eyeCandy ? { eyeCandy: options.eyeCandy } : {}),
      },
    )
    agendaScriptApply(agendaScriptMapEach, sourceAgendaRows, [
      (row: SourceNpcAgendaRow, id: string) => {
        agendaScriptCheck(
          typeof id === 'string' &&
            id.length > 0 &&
            agendaScriptApply(agendaScriptMapGet, runtime.fixedObjects, [id]) === row.actor &&
            agendaScriptApply(agendaScriptMapGet, runtime.objects, [id]) === row.actor &&
            !agendaScriptApply(agendaScriptMapGet, runtime.#sourceNpcAgendaRows, [id]),
          'bootstrap actor is duplicate or not the exact initial script allocation',
        )
        agendaScriptApply(agendaScriptMapSet, runtime.#sourceNpcAgendaRows, [id, row])
      },
    ])
    for (const id of enabledHeartbeats) runtime.enabledHeartbeatScripts.add(id)
    if (bindings === null) return runtime
    if (
      !record(bindings) ||
      bindings.format !== 'openarcanum-script-bindings' ||
      bindings.version !== 1 ||
      !record(bindings.objects)
    )
      throw new Error('Invalid script bindings')
    for (const [objectId, slots] of Object.entries(bindings.objects)) {
      const entity = runtime.objects.get(objectId)
      if (!entity || !record(slots) || entity.sourcePath !== objectId)
        throw new Error(`Script binding object is absent or noncanonical: ${objectId}`)
      const entries = new Map<number, Binding>()
      for (const [slotKey, raw] of Object.entries(slots)) {
        const slot = Number(slotKey)
        if (
          !/^(0|[1-9][0-9]*)$/.test(slotKey) ||
          !integer(slot) ||
          slot < 0 ||
          slot > 35 ||
          !record(raw) ||
          (raw.scriptId !== null && typeof raw.scriptId !== 'string') ||
          !integer(raw.flags) ||
          raw.flags < 0 ||
          raw.flags > 0xffffffff ||
          !Array.isArray(raw.counters) ||
          raw.counters.length !== 4 ||
          raw.counters.some(value => !integer(value) || value < 0 || value > 255)
        )
          throw new Error('Invalid script attachment')
        const binding = raw as unknown as Binding
        entries.set(slot, structuredClone(binding))
        if (binding.scriptId !== null)
          runtime.engine.registerAttachment(attachmentId(objectId, slot), { ...binding, scriptId: binding.scriptId })
        if (
          slot === 19 &&
          binding.scriptId !== null &&
          entity.base.type === 'Npc' &&
          !agendaScriptApply(agendaScriptMapGet, runtime.#sourceNpcAgendaRows, [objectId])
        ) {
          if (enabledHeartbeats.includes(binding.scriptId)) {
            runtime.heartbeats.push({
              objectId,
              attachmentId: attachmentId(objectId, slot),
              remainingMs: runtime.delay(entity, player) + runtime.random(0, 5000),
            })
            runtime.aiPermissions[objectId] = { scriptId: binding.scriptId, allowed: false }
          } else runtime.inactiveHeartbeats.push({ objectId, scriptId: binding.scriptId })
        }
      }
      runtime.bindings.set(objectId, entries)
    }
    return runtime
  }
  private random(min: number, max: number) {
    let seed = this.rng
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    this.rng = seed >>> 0 || 1
    return min + (this.rng % (max - min + 1))
  }
  private distance(entity: AuthorityEntity, player: AuthorityEntity) {
    if (entity.map !== player.map) return Infinity
    return Math.max(
      Math.abs(entity.base.location.x - player.base.location.x),
      Math.abs(entity.base.location.y - player.base.location.y),
    )
  }
  private delay(entity: AuthorityEntity, player: AuthorityEntity) {
    return Math.floor((4750 * Math.min(30, this.distance(entity, player))) / 30) + 250
  }
  hasUseHook(objectId: string): boolean {
    return !!this.engine.peekBinding(attachmentId(objectId, 1))?.scriptId
  }
  /** Import identity and editable implementation identity are distinct. The
   * module loader has already authenticated the TS and compiled output bytes. */
  assertOriginalScriptSource(id: string, sourceEntry: string, sha256: string): void {
    const resolver = this.engine.resolver
    const source =
      resolver instanceof NodeScriptLoader
        ? resolver.manifest.scripts.find(row => row.id === id && row.realm === 'server')?.original
        : undefined
    if (!source || source.sourceEntry.toLowerCase() !== sourceEntry.toLowerCase() || source.sha256 !== sha256)
      throw new Error('Compiled script has no matching original binary provenance')
  }
  hasDialogHook(objectId: string): boolean {
    return !!this.engine.peekBinding(attachmentId(objectId, 9))?.scriptId
  }
  private activeObjects(): AuthorityEntity[] {
    const map = activeAuthorityMap(this.bindingMap)
    // Retained attachment metadata may outlive an allocation. Check current
    // registration before touching components that its pool already released.
    return [...this.objects.values()].filter(
      entity => map.entityManager.entities.get(entity.id) === entity && entity.map === map,
    )
  }
  dialogueObjects(): AuthorityEntity[] {
    return this.activeObjects().filter(
      entity =>
        entity.base.type === 'Npc' &&
        this.hasDialogHook(entity.sourcePath) &&
        !entity.base.flags.hasAny(['DontDraw', 'Destroyed', 'Inventory']) &&
        !(entity.scriptOff ?? entity.base.flags.has('Off')),
    )
  }
  /** Original SAP_DIALOG9 uses the live mutable attachment, including its saved
   * flags/counters and removal, rather than resolving a prototype script anew. */
  prepareDialog(objectId: string, playerId: string): PreparedScriptTransaction | null {
    const npc = this.objects.get(objectId),
      player = this.objects.get(playerId)
    if (
      !npc ||
      !player ||
      player.base.type !== 'Pc' ||
      npc.base.type !== 'Npc' ||
      npc.map !== player.map ||
      npc.map !== activeAuthorityMap(this.bindingMap) ||
      npc.base.flags.hasAny(['DontDraw', 'Destroyed', 'Inventory']) ||
      (npc.scriptOff ?? npc.base.flags.has('Off'))
    )
      throw new Error('Dialogue objects are unavailable')
    const id = attachmentId(objectId, 9),
      binding = this.engine.peekBinding(id)
    if (!binding?.scriptId) return null
    return this.engine.prepare({
      scriptId: binding.scriptId,
      attachmentId: id,
      attachmentPoint: 9,
      triggererId: playerId,
      attacheeId: objectId,
      playerId,
    })
  }
  useObjects(): AuthorityEntity[] {
    return this.activeObjects().filter(
      entity =>
        entity.base.type === 'Scenery' &&
        this.hasUseHook(entity.sourcePath) &&
        !entity.base.flags.hasAny(['DontDraw', 'Destroyed', 'Inventory']) &&
        !(entity.scriptOff ?? entity.base.flags.has('Off')),
    )
  }
  prepareUse(objectId: string, playerId: string): PreparedScriptTransaction | null {
    const id = attachmentId(objectId, 1),
      binding = this.engine.peekBinding(id)
    if (!binding?.scriptId) return null
    return this.engine.prepare({
      scriptId: binding.scriptId,
      attachmentId: id,
      attachmentPoint: 1,
      triggererId: playerId,
      attacheeId: objectId,
      playerId,
    })
  }
  /** Selected-object refresh0057CD60 reaches SAP_EXAMINE0 on the CURRENT
   * attachment, with local PC as triggerer and selected object as attachee.
   * The caller owns hover/local-PC admission and the subsequent description
   * UI; this method supplies neither a display fallback nor a visibility gate.
   * A permitted default and a veto both retain successful script effects. */
  prepareExamine(objectId: string, playerId: string): PreparedScriptTransaction | null {
    const selected = this.objects.get(objectId),
      player = this.fixedObjects.get(playerId)
    if (
      this.disposed ||
      !selected ||
      !player ||
      player.base.type !== 'Pc' ||
      !sameAuthorityWorld(this.bindingMap, selected.map) ||
      !sameAuthorityWorld(this.bindingMap, player.map)
    ) {
      throw new Error('Examine objects are unavailable')
    }
    const id = attachmentId(objectId, 0),
      binding = this.engine.peekBinding(id)
    if (!binding?.scriptId) return null
    const definition = this.engine.resolver.resolve(binding.scriptId, 'server')
    if (!definition) throw new Error(`Examine script is unavailable: ${binding.scriptId}`)
    validateDefinition(definition, 'server')
    // The modern base-description command admits ordinary slot0 execution.
    // Native trap interception and Generator suppression require the central
    // invoker; executing their functions directly would bypass those stages.
    if (
      definition.id !== binding.scriptId ||
      ((definition.scriptFlags ?? 0) & 3) !== 0 ||
      (selected.base.type === 'Npc' && (!selected.npc?.flags || selected.npc.flags.has('Generator')))
    ) {
      throw Object.assign(new Error('Examine trap or Generator dispatch is unsupported'), {
        code: 'UNSUPPORTED_EXAMINE_SCRIPT',
      })
    }
    return this.engine.prepare({
      scriptId: binding.scriptId,
      attachmentId: id,
      attachmentPoint: 0,
      triggererId: playerId,
      attacheeId: objectId,
      playerId,
    })
  }
  /** Native portal callbacks resolve each attachment when it is reached.
   * Unlock may install, remove or replace Use in this same candidate. All
   * repeated permission hooks, their ordinary veto effects and the host's
   * default participant belong to one authoritative transaction. */
  preparePortalGoal(
    objectId: string,
    actor: AuthorityEntity,
    goal: 'open' | 'close',
    createHost: (draft: ScriptTransactionDraft, invoke: (slot: 1 | 3) => boolean) => OriginalPortalGoalHost,
  ): { transaction: PreparedScriptTransaction; result: OriginalPortalGoalResult } {
    if (goal !== 'open' && goal !== 'close') throw new Error('Invalid Portal goal')
    return this.preparePortalOperation(objectId, actor, (draft, invoke) => {
      const host = createHost(draft, slot => {
        if (goal !== 'open') throw new Error('Closing does not dispatch opening portal hooks')
        return invoke(slot)
      })
      const result = goal === 'open' ? runOriginalPortalOpenGoal(host) : runOriginalPortalCloseGoal(host)
      return { result, runDefault: result.outcome === 'queued' }
    })
  }
  /** A Near query uses the same binding/candidate rules, with exactly one
   * native permission evaluation and no Use or default-frame action. */
  preparePortalPermission<T>(
    objectId: string,
    actor: AuthorityEntity,
    prepare: (draft: ScriptTransactionDraft, unlock: () => boolean) => T,
  ): { transaction: PreparedScriptTransaction; result: T } {
    return this.preparePortalOperation(objectId, actor, (draft, invoke) => ({
      result: prepare(draft, () => invoke(3)),
      runDefault: false,
    }))
  }
  private preparePortalOperation<T>(
    objectId: string,
    actor: AuthorityEntity,
    prepare: (draft: ScriptTransactionDraft, invoke: (slot: 1 | 3) => boolean) => { result: T; runDefault: boolean },
  ): { transaction: PreparedScriptTransaction; result: T } {
    const portal = this.objects.get(objectId),
      actorId = actor.base.type === 'Pc' ? actor.id : actor.sourcePath
    if (
      this.disposed ||
      !portal ||
      portal.base.type !== 'Portal' ||
      !portal.portal ||
      this.objects.get(actorId) !== actor ||
      !['Pc', 'Npc'].includes(actor.base.type) ||
      !sameAuthorityWorld(this.bindingMap, portal.map) ||
      portal.map !== actor.map ||
      portal.map.entityManager.entities.get(portal.id) !== portal ||
      actor.map.entityManager.entities.get(actor.id) !== actor
    )
      throw new Error('Portal goal objects or operation are unavailable')
    let result!: T
    const transaction = this.engine.prepareDraft(
      draft =>
        draft.guard(() => {
          const invoke = (slot: 1 | 3): boolean =>
            draft.guard(() => {
              if (slot !== 1 && slot !== 3) throw new Error('Invalid Portal hook')
              const id = attachmentId(objectId, slot),
                binding = draft.attachmentBinding(id)
              if (!binding) return true
              return draft.invoke({
                scriptId: binding.scriptId,
                attachmentId: id,
                attachmentPoint: slot,
                triggererId: actorId,
                attacheeId: objectId,
                extraId: slot === 1 ? actorId : null,
                playerId: actorId,
              })
            })
          const prepared = prepare(draft, invoke)
          result = prepared.result
          return prepared.runDefault
        }),
      { scriptId: 'engine:original-portal-goal', line: 0 },
    )
    return { transaction, result }
  }
  /** Trusted route-world entry into the CURRENT genuine draft. No nested
   * transaction, Use1 or opening animation is created by this permission read. */
  invokePortalUnlockInDraft(
    objectId: string,
    actor: AuthorityEntity,
    player: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): boolean {
    return this.#invokePortalHookInDraft(objectId, actor, player, draft, 3)
  }
  /** Native Use1 shares the caller's transaction and passes the actor as the
   * original extra object. Animation remains owned by the native goal queue. */
  invokePortalUseInDraft(
    objectId: string,
    actor: AuthorityEntity,
    player: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): boolean {
    return this.#invokePortalHookInDraft(objectId, actor, player, draft, 1)
  }
  #invokePortalHookInDraft(
    objectId: string,
    actor: AuthorityEntity,
    player: AuthorityEntity,
    draft: ScriptTransactionDraft,
    slot: 1 | 3,
  ): boolean {
    return draft.guard(() => {
      const review = () => {
        readAuthorityScriptsBindingMap(this, player)
        if (this.preparingObjects || this.preparingBindings || this.preparingRegistry)
          throw new Error('Portal route cannot read a prepared registry world')
        queryAssertDraft.call(this.engine, draft)
      }
      review()
      const portal = Map.prototype.get.call(this.objects, objectId) as AuthorityEntity | undefined,
        actorId = actor.base.type === 'Pc' ? actor.id : actor.sourcePath
      if (
        this.disposed ||
        !portal ||
        portal.base.type !== 'Portal' ||
        !portal.portal ||
        Map.prototype.get.call(this.objects, actorId) !== actor ||
        !['Pc', 'Npc'].includes(actor.base.type) ||
        !sameAuthorityWorld(this.bindingMap, portal.map) ||
        portal.map !== actor.map ||
        (scriptsOwnedRegistry(portal.map.entityManager.entities)
          ? scriptsOwnedGet(portal.map.entityManager.entities, portal.id)
          : Map.prototype.get.call(portal.map.entityManager.entities, portal.id)) !== portal ||
        (scriptsOwnedRegistry(actor.map.entityManager.entities)
          ? scriptsOwnedGet(actor.map.entityManager.entities, actor.id)
          : Map.prototype.get.call(actor.map.entityManager.entities, actor.id)) !== actor
      )
        throw new Error('Portal route objects are unavailable')
      const id = attachmentId(objectId, slot),
        binding = draft.attachmentBinding(id),
        allowed =
          !binding ||
          draft.invoke({
            scriptId: binding.scriptId,
            attachmentId: id,
            attachmentPoint: slot,
            triggererId: actorId,
            attacheeId: objectId,
            extraId: slot === 1 ? actorId : null,
            playerId: actorId,
          })
      review()
      if (
        Map.prototype.get.call(this.objects, objectId) !== portal ||
        Map.prototype.get.call(this.objects, actorId) !== actor
      )
        throw new Error('Portal route allocation changed during hook')
      return allowed
    })
  }
  /** Passive half of the Source-absent Trap proof. No active draft read is
   * used here: Route reviews this after revocation and at outer undo. */
  assertNpcTrapUseAbsent(objectId: string, actor: AuthorityEntity, player: AuthorityEntity): void {
    readAuthorityScriptsBindingMap(this, player)
    const trap = Map.prototype.get.call(this.objects, objectId) as AuthorityEntity | undefined,
      actorId = actor.base.type === 'Pc' ? actor.id : actor.sourcePath
    if (
      this.preparingObjects ||
      this.preparingBindings ||
      this.preparingRegistry ||
      !trap ||
      trap.base.type !== 'Trap' ||
      Map.prototype.get.call(this.objects, actorId) !== actor ||
      !['Pc', 'Npc'].includes(actor.base.type) ||
      trap.map !== actor.map ||
      !sameAuthorityWorld(this.bindingMap, trap.map) ||
      (scriptsOwnedRegistry(trap.map.entityManager.entities)
        ? scriptsOwnedGet(trap.map.entityManager.entities, trap.id)
        : Map.prototype.get.call(trap.map.entityManager.entities, trap.id)) !== trap ||
      (scriptsOwnedRegistry(actor.map.entityManager.entities)
        ? scriptsOwnedGet(actor.map.entityManager.entities, actor.id)
        : Map.prototype.get.call(actor.map.entityManager.entities, actor.id)) !== actor ||
      peekScriptBinding.call(this.engine, attachmentId(objectId, 1))?.scriptId
    )
      throw new Error('Source-absent Trap Use1 proof was superseded')
  }
  requireNpcTrapUseAbsent(
    objectId: string,
    actor: AuthorityEntity,
    player: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): void {
    draft.guard(() => {
      queryAssertDraft.call(this.engine, draft)
      assertNpcTrapAbsent.call(this, objectId, actor, player)
      requireUnboundAttachment.call(this.engine, draft, attachmentId(objectId, 1))
      assertNpcTrapAbsent.call(this, objectId, actor, player)
    })
  }
  /** Exact native center Use1 invocation. Only the trusted token-bound Queue
   * center owner may select this entry; it grants no script-facing action. */
  invokeNpcTrapUseInDraft(
    objectId: string,
    actor: AuthorityEntity,
    player: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): boolean {
    return draft.guard(() => {
      const review = () => {
        readAuthorityScriptsBindingMap(this, player)
        queryAssertDraft.call(this.engine, draft)
        if (this.preparingObjects || this.preparingBindings || this.preparingRegistry)
          throw new Error('Trap center cannot read a prepared registry world')
      }
      review()
      const trap = Map.prototype.get.call(this.objects, objectId) as AuthorityEntity | undefined,
        actorId = actor.base.type === 'Pc' ? actor.id : actor.sourcePath
      if (
        this.disposed ||
        !trap ||
        trap.base.type !== 'Trap' ||
        Map.prototype.get.call(this.objects, actorId) !== actor ||
        !['Pc', 'Npc'].includes(actor.base.type) ||
        !sameAuthorityWorld(this.bindingMap, trap.map) ||
        trap.map !== actor.map ||
        (scriptsOwnedRegistry(trap.map.entityManager.entities)
          ? scriptsOwnedGet(trap.map.entityManager.entities, trap.id)
          : Map.prototype.get.call(trap.map.entityManager.entities, trap.id)) !== trap ||
        (scriptsOwnedRegistry(actor.map.entityManager.entities)
          ? scriptsOwnedGet(actor.map.entityManager.entities, actor.id)
          : Map.prototype.get.call(actor.map.entityManager.entities, actor.id)) !== actor
      )
        throw new Error('Trap center objects are unavailable')
      const id = attachmentId(objectId, 1),
        binding = draft.attachmentBinding(id),
        allowed =
          !binding ||
          draft.invoke({
            scriptId: binding.scriptId,
            attachmentId: id,
            attachmentPoint: 1,
            triggererId: actorId,
            attacheeId: objectId,
            extraId: objectId,
            playerId: actorId,
          })
      review()
      if (
        Map.prototype.get.call(this.objects, objectId) !== trap ||
        Map.prototype.get.call(this.objects, actorId) !== actor
      )
        throw new Error('Trap allocation changed during Use1')
      return allowed
    })
  }
  /** Near permission invokes Unlock without Use or changing portal open state. */
  prepareNpcUnlock(objectId: string, actor: AuthorityEntity): PreparedScriptTransaction | null {
    return this.prepareNpcPortalSlots(objectId, actor, [3])
  }
  prepareNpcDoor(objectId: string, actor: AuthorityEntity): PreparedScriptTransaction | null {
    return this.prepareNpcPortalSlots(objectId, actor, [3, 1])
  }
  private prepareNpcPortalSlots(
    objectId: string,
    actor: AuthorityEntity,
    slots: readonly number[],
  ): PreparedScriptTransaction | null {
    // Stable NPC identity carries the triggerer and presentation audience.
    // PC state remains type-checked; never impersonate the controlled player.
    if (this.objects.get(actor.sourcePath) !== actor || actor.base.type !== 'Npc')
      throw new Error('Invalid NPC door actor')
    const invocations: ScriptInvocation[] = []
    for (const slot of slots) {
      const id = attachmentId(objectId, slot),
        binding = this.engine.peekBinding(id)
      if (!binding?.scriptId) continue
      invocations.push({
        scriptId: binding.scriptId,
        attachmentId: id,
        attachmentPoint: slot,
        triggererId: actor.sourcePath,
        attacheeId: objectId,
        extraId: slot === 1 ? actor.sourcePath : null,
        playerId: actor.sourcePath,
      })
    }
    return invocations.length ? this.engine.prepareSequence(invocations) : null
  }
  hasDueClockWork(elapsedMs: number): boolean {
    const gameMs = Math.round(Math.min(250, Math.max(0, elapsedMs)) * 8)
    const next = this.engine.nextScheduledAtMs
    if (next !== null && this.engine.clockMs + gameMs >= next) return true
    for (let i = 0; i < this.heartbeats.length; i++) {
      if (this.heartbeats[i]!.remainingMs <= gameMs) return true
    }
    return false
  }
  tick(
    elapsedMs: number,
    player: AuthorityEntity,
    advanceWorld?: (draft: ScriptTransactionDraft) => void,
    beforeScheduled?: (draft: ScriptTransactionDraft) => void,
  ): boolean {
    const profileSpan = authorityProfile.begin('scripts', 'Script clock draft')
    try {
      return this.#tickClock(elapsedMs, player, advanceWorld, beforeScheduled)
    } finally {
      authorityProfile.end(profileSpan)
    }
  }
  passGameTime(
    gameMilliseconds: number,
    player: AuthorityEntity,
    advanceWorld?: (draft: ScriptTransactionDraft) => void,
    beforeScheduled?: (draft: ScriptTransactionDraft) => void,
  ): boolean {
    return this.#tickClock(0, player, advanceWorld, beforeScheduled, gameMilliseconds)
  }
  #tickClock(
    elapsedMs: number,
    player: AuthorityEntity,
    advanceWorld?: (draft: ScriptTransactionDraft) => void,
    beforeScheduled?: (draft: ScriptTransactionDraft) => void,
    gameMilliseconds?: number,
  ): boolean {
    if (this.tickFailure) return false
    const elapsed = Math.min(250, Math.max(0, elapsedMs))
    const prior = this.engine.snapshot()
    let changed = false
    // Clock-only ticks are presentation progress. Script RNG, scheduled calls,
    // scopes and attachment changes can affect the next action's preconditions.
    const persistentChanged = () =>
      JSON.stringify({ ...prior, clockMs: 0 }) !== JSON.stringify({ ...this.engine.snapshot(), clockMs: 0 })
    try {
      const clock =
        gameMilliseconds === undefined
          ? this.engine.prepareAdvance(elapsed, advanceWorld, beforeScheduled)
          : this.engine.prepareGameTimePassage(gameMilliseconds, advanceWorld, beforeScheduled)
      clock.commit()
      clock.flushEffects()
      const elapsedGameMs = this.engine.clockMs - prior.clockMs
      changed =
        prior.scheduled.length !== this.engine.snapshot().scheduled.length ||
        clock.objectWrites.length > 0 ||
        !!clock.teleportWrites?.length
      for (const heartbeat of this.heartbeats) {
        heartbeat.remainingMs -= elapsedGameMs
        if (heartbeat.remainingMs > 0) continue
        const entity = this.objects.get(heartbeat.objectId)
        if (!entity) throw new Error('Heartbeat target disappeared')
        heartbeat.remainingMs = this.delay(entity, player)
        const binding = this.engine.peekBinding(heartbeat.attachmentId)
        if (
          !binding?.scriptId ||
          !this.enabledHeartbeatScripts.has(binding.scriptId) ||
          (entity.scriptOff ?? entity.base.flags.has('Off')) ||
          entity.base.flags.has('Destroyed') ||
          this.distance(entity, player) > 30
        )
          continue
        const transaction = this.engine.prepare({
          scriptId: binding.scriptId,
          attachmentId: heartbeat.attachmentId,
          attachmentPoint: 19,
          triggererId: heartbeat.objectId,
          attacheeId: heartbeat.objectId,
          playerId: player.id,
        })
        transaction.commit()
        transaction.flushEffects()
        changed ||= transaction.objectWrites.length > 0 || !!transaction.teleportWrites?.length
        this.aiPermissions[heartbeat.objectId] = { scriptId: binding.scriptId, allowed: transaction.runDefault }
      }
      return changed || persistentChanged()
    } catch (error) {
      this.tickFailure = error instanceof Error ? error : new Error(String(error))
      console.error('Script scheduler stopped:', this.tickFailure.message)
      // Earlier invocations in this tick have already committed. Their Off
      // changes still need a public snapshot even if a later script faults.
      return changed || persistentChanged()
    }
  }
  get fault(): Readonly<{ code: string; message: string }> | null {
    if (!this.tickFailure) return null
    const failure = this.tickFailure as Error & { code?: unknown }
    return { code: typeof failure.code === 'string' ? failure.code : 'SCRIPT_FAILED', message: failure.message }
  }
  get clockMs(): number {
    return this.engine.clockMs
  }
  /** A registered heartbeat owns permission until its next successful result.
   * Unsupported/faulting hooks fail closed; an empty/removed slot permits AI. */
  bindNpcAgenda(owner: AuthorityOriginalNpcAgenda, root: AuthorityOriginalNpcScriptMovementRoot): void {
    void this.#sourceNpcAgendaRows
    agendaScriptCheck(
      !this.disposed &&
        !this.#sourceNpcAgendaBinding &&
        agendaScriptApply(agendaScriptMapSize, this.#sourceNpcAgendaRows, []) > 0 &&
        !this.preparingObjects &&
        !this.preparingBindings &&
        !this.preparingRegistry,
      'initial unbound Source agenda roster required',
    )
    agendaScriptApply(agendaScriptMapEach, this.#sourceNpcAgendaRows, [
      (row: SourceNpcAgendaRow, id: string) => {
        const expected = { root, actor: row.actor, metadata: row.metadata },
          view = sourceAgendaEnrollment(owner, expected)
        agendaScriptCheck(
          view.root === root &&
            view.root.scripts === this &&
            view.actor === row.actor &&
            view.metadata === row.metadata &&
            view.owners.options.actor === row.actor &&
            view.owners.options.scripts === this &&
            agendaScriptApply(agendaScriptMapGet, this.fixedObjects, [id]) === row.actor &&
            agendaScriptApply(agendaScriptMapGet, this.objects, [id]) === row.actor,
          'foreign Source agenda owner or script allocation',
        )
      },
    ])
    this.#sourceNpcAgendaBinding = agendaScriptFreeze({
      owner: new AgendaScriptWeakRef(owner),
      root: new AgendaScriptWeakRef(root),
    })
  }
  invokeNpcAgendaHeartbeat(
    owner: AuthorityOriginalNpcAgenda,
    expected: AuthorityOriginalNpcAgendaExpected,
    draft: ScriptTransactionDraft,
  ): Readonly<{ scriptId: string | null; allowed: boolean }> {
    void this.#sourceNpcAgendaRows
    const view = sourceAgendaInvocation(owner, expected, draft),
      binding = this.#sourceNpcAgendaBinding
    agendaScriptCheck(
      !this.disposed &&
        binding &&
        agendaScriptApply(agendaScriptDeref, binding.owner, []) === owner &&
        agendaScriptApply(agendaScriptDeref, binding.root, []) === view.root &&
        view.root.scripts === this,
      'actual bound Source agenda invocation required',
    )
    agendaScriptApply(queryAssertDraft, this.engine, [draft])
    const review = () => {
      const current = sourceAgendaInvocation(owner, expected, draft),
        row = agendaScriptApply(agendaScriptMapGet, this.#sourceNpcAgendaRows, [current.actor.sourcePath]) as
          | SourceNpcAgendaRow
          | undefined
      agendaScriptCheck(
        this.#sourceNpcAgendaBinding === binding &&
          row &&
          row.actor === current.actor &&
          row.metadata === current.metadata &&
          current.root === view.root &&
          current.social === view.social &&
          current.owners === view.owners &&
          agendaScriptApply(agendaScriptMapGet, this.fixedObjects, [current.actor.sourcePath]) === row.actor &&
          agendaScriptApply(agendaScriptMapGet, this.objects, [current.actor.sourcePath]) === row.actor &&
          !this.preparingObjects &&
          !this.preparingBindings &&
          !this.preparingRegistry,
        'Source agenda script invocation changed',
      )
      return current
    }
    return draft.guard(() => {
      const current = review(),
        objectId = current.actor.sourcePath,
        id = attachmentId(objectId, 19),
        attached = draft.attachmentBinding(id),
        scriptId = attached?.scriptId ?? null,
        allowed = attached
          ? draft.invoke({
              scriptId: attached.scriptId,
              attachmentId: id,
              attachmentPoint: 19,
              triggererId: objectId,
              attacheeId: objectId,
              playerId: current.root.player.id,
            })
          : true
      review()
      agendaScriptCheck(typeof allowed === 'boolean', 'actual Heartbeat result required')
      return agendaScriptFreeze({ scriptId, allowed })
    })
  }
  invokeNpcCombatEvent(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
    void this.#sourceNpcAgendaRows // brand before any supplied World/draft
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
      .readAuthorityNpcCombatScriptClaim
    const before = read(world, this, draft)
    const sourceId = (current: typeof before) =>
      current.source === null ? null : current.source === current.player ? current.player.id : current.source.sourcePath
    const review = () => {
      const current = read(world, this, draft),
        source = sourceId(current)
      agendaScriptCheck(
        !this.disposed &&
          current.actor === before.actor &&
          current.source === before.source &&
          current.player === before.player &&
          current.slot === before.slot &&
          this.fixedObjects.get(current.actor.sourcePath) === current.actor &&
          this.objects.get(current.actor.sourcePath) === current.actor &&
          (source === null ||
            (this.fixedObjects.get(source) === current.source && this.objects.get(source) === current.source)) &&
          !this.preparingObjects &&
          !this.preparingBindings &&
          !this.preparingRegistry,
        'actual combat script allocations changed',
      )
      return current
    }
    agendaScriptApply(queryAssertDraft, this.engine, [draft])
    draft.guard(() => {
      const current = review(),
        id = attachmentId(current.actor.sourcePath, current.slot),
        binding = draft.attachmentBinding(id)
      if (binding) {
        const allowed = draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: id,
          attachmentPoint: current.slot,
          attacheeId: current.actor.sourcePath,
          triggererId: sourceId(current),
          playerId: current.player.id,
        })
        agendaScriptCheck(typeof allowed === 'boolean', 'actual combat script result required')
      }
      review()
    })
  }
  /**441980(PC,witness,target,CatchingThiefPc11,0), owned by the current PC
   * item-use callback. RunDefault is native1, SkipDefault is native0. */
  invokePcTheftWitnessEvent(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): Readonly<{ scriptId: string | null; nativeReturn: 0 | 1 }> {
    void this.#sourceNpcAgendaRows
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityPcTheftScriptClaim,
      before = read(world, this, draft)
    agendaScriptApply(queryAssertDraft, this.engine, [draft])
    const review = () => {
      const current = read(world, this, draft),
        actorId = current.actor.sourcePath,
        sourceId = current.player.id,
        targetId = current.target.sourcePath
      agendaScriptCheck(
        !this.disposed &&
          current.actor === before.actor &&
          current.source === before.source &&
          current.target === before.target &&
          current.player === before.player &&
          current.slot === 11 &&
          agendaScriptApply(agendaScriptMapGet, this.fixedObjects, [actorId]) === current.actor &&
          agendaScriptApply(agendaScriptMapGet, this.objects, [actorId]) === current.actor &&
          agendaScriptApply(agendaScriptMapGet, this.fixedObjects, [sourceId]) === current.source &&
          agendaScriptApply(agendaScriptMapGet, this.objects, [sourceId]) === current.source &&
          agendaScriptApply(agendaScriptMapGet, this.fixedObjects, [targetId]) === current.target &&
          agendaScriptApply(agendaScriptMapGet, this.objects, [targetId]) === current.target &&
          !this.preparingObjects &&
          !this.preparingBindings &&
          !this.preparingRegistry,
        'actual theft script allocations changed',
      )
      return current
    }
    return draft.guard(() => {
      const current = review(),
        key = attachmentId(current.actor.sourcePath, 11),
        binding = draft.attachmentBinding(key),
        allowed = binding
          ? draft.invoke({
              scriptId: binding.scriptId,
              attachmentId: key,
              attachmentPoint: 11,
              attacheeId: current.actor.sourcePath,
              triggererId: current.player.id,
              extraId: current.target.sourcePath,
              playerId: current.player.id,
            })
          : true
      review()
      agendaScriptCheck(typeof allowed === 'boolean', 'actual CatchingThief result required')
      return agendaScriptFreeze({
        scriptId: binding?.scriptId ?? null,
        nativeReturn: allowed ? (1 as const) : (0 as const),
      })
    })
  }
  invokeNativeMeleeEvent(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
    void this.#sourceNpcAgendaRows
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityNativeMeleeScriptClaim,
      before = read(world, this, draft)
    agendaScriptApply(queryAssertDraft, this.engine, [draft])
    const review = () => {
      const current = read(world, this, draft)
      agendaScriptCheck(
        !this.disposed &&
          current.actor === before.actor &&
          current.triggerer === before.triggerer &&
          current.extra === before.extra &&
          current.player === before.player &&
          current.slot === before.slot &&
          [current.actor, current.triggerer, ...(current.extra ? [current.extra] : [])].every(
            actor => this.fixedObjects.get(actor.sourcePath) === actor && this.objects.get(actor.sourcePath) === actor,
          ) &&
          !this.preparingObjects &&
          !this.preparingBindings &&
          !this.preparingRegistry,
        'actual melee event Script allocations changed',
      )
      return current
    }
    draft.guard(() => {
      const current = review(),
        id = attachmentId(current.actor.sourcePath, current.slot),
        binding = draft.attachmentBinding(id)
      if (binding)
        draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: id,
          attachmentPoint: current.slot,
          attacheeId: current.actor.sourcePath,
          triggererId: current.triggerer.sourcePath,
          extraId: current.extra?.sourcePath ?? null,
          playerId: current.player.id,
        })
      review()
    })
  }
  invokeNativeSelfMeleeCombat(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
    void this.#sourceNpcAgendaRows
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityNativeSelfMeleeCombatClaim,
      before = read(world, this, draft)
    agendaScriptApply(queryAssertDraft, this.engine, [draft])
    const review = () => {
      const current = read(world, this, draft)
      agendaScriptCheck(
        !this.disposed &&
          current.actor === before.actor &&
          current.triggerer === before.triggerer &&
          current.player === before.player &&
          current.slot === before.slot &&
          [current.actor, ...(current.triggerer ? [current.triggerer] : [])].every(
            actor => this.fixedObjects.get(actor.sourcePath) === actor && this.objects.get(actor.sourcePath) === actor,
          ) &&
          !this.preparingObjects &&
          !this.preparingBindings &&
          !this.preparingRegistry,
        'actual self-hit combat Script allocation changed',
      )
      return current
    }
    draft.guard(() => {
      const current = review(),
        id = attachmentId(current.actor.sourcePath, current.slot),
        binding = draft.attachmentBinding(id)
      if (binding)
        draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: id,
          attachmentPoint: current.slot,
          attacheeId: current.actor.sourcePath,
          triggererId: current.triggerer?.sourcePath ?? null,
          extraId: null,
          playerId: current.player.id,
        })
      review()
    })
  }
  invokeNativeMeleeTakingDamage(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
    void this.#sourceNpcAgendaRows
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityNativeMeleeScriptClaim,
      before = read(world, this, draft)
    agendaScriptApply(queryAssertDraft, this.engine, [draft])
    const review = () => {
      const current = read(world, this, draft)
      agendaScriptCheck(
        !this.disposed &&
          current.slot === 23 &&
          current.actor === before.actor &&
          current.triggerer === before.triggerer &&
          current.actor === current.triggerer &&
          current.extra === null &&
          current.player === before.player &&
          this.fixedObjects.get(current.actor.sourcePath) === current.actor &&
          this.objects.get(current.actor.sourcePath) === current.actor &&
          !this.preparingObjects &&
          !this.preparingBindings &&
          !this.preparingRegistry,
        'actual self-hit TakingDamage23 Script allocation changed',
      )
      return current
    }
    return draft.guard(() => {
      const current = review(),
        id = attachmentId(current.actor.sourcePath, 23),
        binding = draft.attachmentBinding(id),
        result = binding
          ? draft.invoke({
              scriptId: binding.scriptId,
              attachmentId: id,
              attachmentPoint: 23,
              attacheeId: current.actor.sourcePath,
              triggererId: current.triggerer.sourcePath,
              extraId: null,
              playerId: current.player.id,
            })
          : true
      review()
      return result
    })
  }
  invokeNpcTakingDamage(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
    void this.#sourceNpcAgendaRows
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityNpcDamageScriptClaim,
      before = read(world, this, draft)
    agendaScriptApply(queryAssertDraft, this.engine, [draft])
    const review = () => {
      const current = read(world, this, draft)
      agendaScriptCheck(
        !this.disposed &&
          current.actor === before.actor &&
          current.source === before.source &&
          current.player === before.player &&
          this.fixedObjects.get(current.actor.sourcePath) === current.actor &&
          this.objects.get(current.actor.sourcePath) === current.actor &&
          this.fixedObjects.get(current.source.sourcePath) === current.source &&
          this.objects.get(current.source.sourcePath) === current.source &&
          !this.preparingObjects &&
          !this.preparingBindings &&
          !this.preparingRegistry,
        'actual damage script allocations changed',
      )
      return current
    }
    return draft.guard(() => {
      const current = review(),
        id = attachmentId(current.actor.sourcePath, 23),
        binding = draft.attachmentBinding(id),
        allowed = binding
          ? draft.invoke({
              scriptId: binding.scriptId,
              attachmentId: id,
              attachmentPoint: 23,
              attacheeId: current.actor.sourcePath,
              triggererId: current.source.sourcePath,
              extraId: null,
              playerId: current.player.id,
            })
          : true
      review()
      agendaScriptCheck(typeof allowed === 'boolean', 'actual TakingDamage result required')
      return allowed
    })
  }
  canRunAi(objectId: string): boolean {
    if (this.tickFailure) return false
    const row = agendaScriptApply(agendaScriptMapGet, this.#sourceNpcAgendaRows, [objectId]) as
      | SourceNpcAgendaRow
      | undefined
    if (row) {
      const binding = this.#sourceNpcAgendaBinding,
        owner =
          binding &&
          (agendaScriptApply(agendaScriptDeref, binding.owner, []) as AuthorityOriginalNpcAgenda | undefined),
        root =
          binding &&
          (agendaScriptApply(agendaScriptDeref, binding.root, []) as AuthorityOriginalNpcScriptMovementRoot | undefined)
      agendaScriptCheck(
        !this.disposed &&
          owner &&
          root &&
          root.scripts === this &&
          agendaScriptApply(agendaScriptMapGet, this.objects, [objectId]) === row.actor &&
          agendaScriptApply(agendaScriptMapGet, this.fixedObjects, [objectId]) === row.actor,
        'Source agenda permission owner is unavailable',
      )
      const read = (sourceAgendaCanRun ??= (
          require('./AuthorityOriginalNpcAgenda') as typeof import('./AuthorityOriginalNpcAgenda')
        ).canAuthorityOriginalNpcAgendaRunAi),
        result = read(owner, objectId)
      agendaScriptCheck(typeof result === 'boolean', 'delegated actor is not the actual Source agenda row')
      return result
    }
    const binding = this.engine.peekBinding(attachmentId(objectId, 19))
    if (!binding?.scriptId) return true
    const permission = this.aiPermissions[objectId]
    return (
      this.enabledHeartbeatScripts.has(binding.scriptId) &&
      permission?.scriptId === binding.scriptId &&
      permission.allowed
    )
  }
  snapshot(): AuthorityScriptSnapshot {
    return {
      version: 2,
      engine: this.engine.snapshot(),
      heartbeats: structuredClone(this.heartbeats),
      rng: this.rng,
      aiPermissions: structuredClone(this.aiPermissions),
    }
  }
  /** The enclosing coordinator proves source lineage and owns retained copies.
   * This service accepts only the complete active eight-object partition. */
  private prepareGeneratedCandidate(input: GeneratedScriptObjects) {
    if (this.disposed) throw new Error('Script world was disposed')
    if (
      !input ||
      !Array.isArray(input.objects) ||
      input.objects.length % 8 !== 0 ||
      input.objects.length > 32768 ||
      !Array.isArray(input.attachments) ||
      input.attachments.length !== input.objects.length ||
      (!(input.entityRegistry instanceof Map) && readOwnedRegistryGenerationMetadata(input.entityRegistry) === null)
    )
      throw new Error('Invalid generated script object partition')
    validateJson(input.attachments as unknown)
    const objects = new Map(this.fixedObjects),
      bindings = new Map([...this.bindings].filter(([id]) => !this.generatedObjects.has(id))),
      generated = new Map<string, string>()
    const rows: ScriptAttachmentRegistration[] = [],
      kinds = ['Npc', 'Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo']
    const identities: (() => boolean)[] = [],
      slotsByObject = new Map(input.attachments.map(row => [row.objectId, row.slots]))
    if (slotsByObject.size !== input.objects.length) throw new Error('Duplicate generated script attachment object')
    for (const [index, entity] of input.objects.entries()) {
      const id = entity?.sourcePath,
        base = entity?.base,
        map = entity?.map,
        critter = entity?.critter,
        item = entity?.item
      if (
        !entity ||
        typeof id !== 'string' ||
        !id ||
        id.length > 900 ||
        ['__proto__', 'constructor', 'prototype'].includes(id) ||
        /[\x00-\x1f\x7f]/.test(id) ||
        entity.id !== id ||
        objects.has(id) ||
        input.entityRegistry.get(id) !== entity ||
        base?.type !== kinds[index % 8] ||
        !sameAuthorityWorld(this.bindingMap, map) ||
        (index % 8 === 0 && !critter) ||
        (index % 8 !== 0 && (!item || item.parent !== input.objects[index - (index % 8)]!.sourcePath))
      )
        throw new Error('Invalid generated script object graph')
      const slots = slotsByObject.get(id)
      if (!record(slots)) throw new Error('Missing generated script slot metadata')
      const entries = new Map<number, Binding>()
      for (const [number, raw] of Object.entries(slots)) {
        const slot = Number(number)
        if (
          !/^(0|[1-9][0-9]*)$/.test(number) ||
          slot > 35 ||
          !exactKeys(raw, ['scriptId', 'flags', 'counters']) ||
          (raw.scriptId !== null && typeof raw.scriptId !== 'string') ||
          !integer(raw.flags) ||
          raw.flags < 0 ||
          raw.flags > 0xffffffff ||
          !Array.isArray(raw.counters) ||
          raw.counters.length !== 4 ||
          raw.counters.some(value => !integer(value) || value < 0 || value > 255) ||
          (slot === 19 && raw.scriptId !== null)
        )
          throw new Error('Unsupported generated script slot')
        const binding: Binding = {
          scriptId: raw.scriptId as string | null,
          flags: raw.flags,
          counters: [...raw.counters] as number[],
        }
        entries.set(slot, binding)
        if (binding.scriptId !== null)
          rows.push({ id: attachmentId(id, slot), binding: { ...binding, scriptId: binding.scriptId } })
      }
      const signature = JSON.stringify([...entries].sort(([a], [b]) => a - b))
      if (
        this.generatedObjects.has(id) &&
        (this.objects.get(id) !== entity || this.generatedObjects.get(id) !== signature)
      )
        throw new Error('Generated script source changed')
      objects.set(id, entity)
      bindings.set(id, entries)
      generated.set(id, signature)
      const type = base.type,
        prototype = base.prototype
      identities.push(
        () =>
          entity.id === id &&
          entity.sourcePath === id &&
          entity.map === map &&
          entity.base === base &&
          base.type === type &&
          base.prototype === prototype &&
          entity.critter === critter &&
          entity.item === item,
      )
    }
    if ([...slotsByObject.keys()].some(id => !generated.has(id))) throw new Error('Unknown generated attachment object')
    const inactive = [...this.generatedObjects.keys()].filter(id => !generated.has(id)),
      registry = this.bindingMap.entityManager.entities,
      candidateRegistry = input.entityRegistry
    const registryBefore = [...registry],
      registryAfter = [...candidateRegistry]
    if (registryBefore.some(([id, entity]) => candidateRegistry.get(id) !== entity))
      throw new Error('Generated registration replaced a retained entity')
    const values: OwnWrite[] = [
      [this, 'objects', objects],
      [this, 'bindings', bindings],
      [this, 'generatedObjects', generated],
    ]
    const writes = prepareOwnWrites(values),
      fields = values.map(([object, key, next]) => ({
        object,
        key,
        next,
        descriptor: Object.getOwnPropertyDescriptor(object, key),
        previous: Reflect.get(object, key),
      }))
    type OrderedEntries = readonly (readonly [unknown, unknown])[]
    const mapContents = (entries: OrderedEntries) =>
      JSON.stringify(
        entries.map(([id, entry]) => [
          id,
          entry instanceof Map ? [...entry] : typeof entry === 'string' ? entry : null,
        ]),
      )
    const maps = [this.objects, objects, this.bindings, bindings, this.generatedObjects, generated].map(value => {
      const entries = [...value]
      return { value, entries, contents: mapContents(entries) }
    })
    const checkMaps = () => {
      // Re-snapshot on every preflight, including detached prior registries.
      // One current ordered snapshot per Map avoids quadratic repeated spreads.
      const snapshots = new Map<ReadonlyMap<unknown, unknown>, OrderedEntries>()
      const entriesOf = (value: ReadonlyMap<unknown, unknown>): OrderedEntries => {
        let entries = snapshots.get(value)
        if (!entries) {
          entries = [...value]
          snapshots.set(value, entries)
        }
        return entries
      }
      const matches = (value: ReadonlyMap<unknown, unknown>, expected: OrderedEntries) => {
        const entries = entriesOf(value)
        return (
          value.size === expected.length &&
          entries.length === expected.length &&
          expected.every(
            ([id, entry], index) =>
              entries[index]![0] === id && entries[index]![1] === entry && value.get(id) === entry,
          )
        )
      }
      for (const row of maps)
        if (!matches(row.value, row.entries) || mapContents(entriesOf(row.value)) !== row.contents)
          throw new Error('Generated script metadata contents changed')
      if (
        !matches(registry, registryBefore) ||
        !matches(candidateRegistry, registryAfter) ||
        identities.some(check => !check())
      )
        throw new Error('Generated script registry or object identity changed')
    }
    const equal = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) =>
      a === undefined || b === undefined
        ? a === b
        : a.value === b.value &&
          a.get === b.get &&
          a.set === b.set &&
          a.writable === b.writable &&
          a.configurable === b.configurable &&
          a.enumerable === b.enumerable
    let applied = false,
      finished = false
    const metadata: PreparedAuthorityMetadata = {
      preflight: after => {
        checkMaps()
        if (
          after
            ? this.bindingMap.entityManager.entities !== candidateRegistry
            : this.bindingMap.entityManager.entities !== registry &&
              this.bindingMap.entityManager.entities !== candidateRegistry
        )
          throw new Error('Generated script world registry was superseded')
        for (const field of fields)
          if (
            !equal(
              Object.getOwnPropertyDescriptor(field.object, field.key),
              after
                ? {
                    value: field.next,
                    writable: true,
                    configurable: true,
                    enumerable: field.descriptor?.enumerable ?? true,
                  }
                : field.descriptor,
            )
          )
            throw new Error('Generated script metadata was superseded')
      },
      apply: () => {
        if (applied || finished || this.bindingMap.entityManager.entities !== candidateRegistry)
          throw new Error('Generated script registration requires its committed ECS registry')
        metadata.preflight(false)
        writes.apply()
        applied = true
      },
      rollback: () => {
        if (applied) {
          metadata.preflight(true)
          writes.rollback()
          applied = false
        }
        finished = true
      },
    }
    metadata.preflight(false)
    const resolve = (id: string): ScriptObject | null => {
      const entity = objects.get(id)
      return entity
        ? {
            id,
            mapId: entity.map.id,
            type: entity.base.type,
            prototype: entity.base.prototype,
            location: [entity.base.location.x, entity.base.location.y],
          }
        : null
    }
    const activated = input.objects
      .filter((entity, index) => index % 8 === 0 && !this.generatedObjects.has(entity.sourcePath))
      .map(entity => entity.sourcePath)
    const activationOff = Object.fromEntries(activated.map(id => [id, objects.get(id)!.base.flags.has('Off')]))
    return {
      objects,
      bindings,
      registry: candidateRegistry,
      rows,
      inactive,
      activated,
      activationOff,
      metadata,
      resolve,
    }
  }
  prepareGeneratedRegistration(input: GeneratedScriptObjects): PreparedGeneratedScripts {
    const candidate = this.prepareGeneratedCandidate(input)
    if (candidate.inactive.length) throw new Error('Generated script removal requires checkpoint restoration')
    const priorScope = this.preparingObjects,
      priorBindings = this.preparingBindings,
      priorRegistry = this.preparingRegistry
    let transaction: PreparedScriptTransaction
    try {
      this.preparingObjects = candidate.objects
      this.preparingBindings = candidate.bindings
      this.preparingRegistry = candidate.registry
      transaction = this.engine.prepareAttachmentUniverse(candidate.rows, {
        restoreObject: id => candidate.resolve(id) ?? this.engine.host.getObject(id),
        activatedObjectIds: candidate.activated,
        activationOff: candidate.activationOff,
      })
    } finally {
      this.preparingObjects = priorScope
      this.preparingBindings = priorBindings
      this.preparingRegistry = priorRegistry
    }
    let state: 'prepared' | 'applied' | 'finished' | 'published' = 'prepared'
    return {
      apply: () => {
        if (state !== 'prepared') throw new Error('Generated script registration was already used')
        try {
          candidate.metadata.preflight(false)
          transaction.commit()
          candidate.metadata.apply()
          state = 'applied'
        } catch (error) {
          state = 'finished'
          let cleanupError: unknown
          try {
            candidate.metadata.rollback()
          } catch (cause) {
            cleanupError = cause
          }
          try {
            if (!this.disposed) transaction.rollback()
          } catch (cause) {
            cleanupError ??= cause
          }
          if (cleanupError)
            throw new AggregateError(
              [error, cleanupError],
              `${error instanceof Error ? error.message : String(error)}; script registration cleanup failed`,
            )
          throw error
        }
      },
      preflightRollback: () => {
        if (state !== 'applied') throw new Error('Generated scripts are not reversible')
        candidate.metadata.preflight(true)
        transaction.preflightRollback()
      },
      rollback: () => {
        if (state === 'published') throw new Error('Published generated scripts cannot roll back')
        if (state === 'applied') {
          candidate.metadata.preflight(true)
          transaction.preflightRollback()
          transaction.rollback()
          candidate.metadata.rollback()
        } else if (state === 'prepared') transaction.rollback()
        state = 'finished'
      },
      discard: () => {
        if (state === 'applied' || state === 'published')
          throw new Error('Registered scripts must roll back before disposal')
        const pending = state === 'prepared'
        state = 'finished'
        if (pending && !this.disposed) transaction.rollback()
      },
      publish: () => {
        if (state !== 'applied') throw new Error('Generated scripts are not committed')
        candidate.metadata.preflight(true)
        state = 'published'
        transaction.flushEffects()
      },
    }
  }
  prepareRestore(
    value: unknown,
    restoreObject?: (id: string) => ScriptObject | null,
    generated?: GeneratedScriptObjects,
  ): PreparedAuthorityRestore {
    if (
      !exactKeys(value, ['version', 'engine', 'heartbeats', 'rng', 'aiPermissions']) ||
      value.version !== 2 ||
      !record(value.aiPermissions) ||
      Object.keys(value.aiPermissions).sort().join('\n') !== Object.keys(this.aiPermissions).sort().join('\n') ||
      Object.values(value.aiPermissions).some(
        permission =>
          !exactKeys(permission, ['scriptId', 'allowed']) ||
          typeof permission.scriptId !== 'string' ||
          !this.enabledHeartbeatScripts.has(permission.scriptId) ||
          typeof permission.allowed !== 'boolean',
      ) ||
      !Array.isArray(value.heartbeats) ||
      !integer(value.rng) ||
      value.rng < 1 ||
      value.rng > 0xffffffff ||
      value.heartbeats.length !== this.heartbeats.length
    )
      throw new Error('Invalid script scheduler checkpoint')
    const expected = new Set(this.heartbeats.map(row => row.attachmentId)),
      seen = new Set<string>()
    for (const raw of value.heartbeats) {
      if (
        !record(raw) ||
        typeof raw.objectId !== 'string' ||
        typeof raw.attachmentId !== 'string' ||
        !expected.has(raw.attachmentId) ||
        seen.has(raw.attachmentId) ||
        !this.heartbeats.some(row => row.attachmentId === raw.attachmentId && row.objectId === raw.objectId) ||
        !integer(raw.remainingMs) ||
        raw.remainingMs < 0 ||
        raw.remainingMs > 10000
      )
        throw new Error('Invalid heartbeat checkpoint')
      seen.add(raw.attachmentId)
    }
    const candidate = generated ? this.prepareGeneratedCandidate(generated) : undefined
    const objects = candidate?.objects ?? this.objects,
      priorScope = this.preparingObjects,
      priorBindings = this.preparingBindings,
      priorRegistry = this.preparingRegistry
    const resolve = candidate
      ? (id: string) =>
          candidate.inactive.includes(id)
            ? null
            : (candidate.resolve(id) ?? (restoreObject ? restoreObject(id) : this.engine.host.getObject(id)))
      : restoreObject
    let transaction: PreparedScriptTransaction
    try {
      this.preparingObjects = objects
      this.preparingBindings = candidate?.bindings ?? this.bindings
      this.preparingRegistry = candidate?.registry ?? this.bindingMap.entityManager.entities
      transaction = candidate
        ? this.engine.prepareAttachmentUniverse(candidate.rows, {
            restoreSnapshot: value.engine,
            restoreObject: resolve,
            inactiveObjectIds: candidate.inactive,
            activatedObjectIds: candidate.activated,
            activationOff: candidate.activationOff,
          })
        : this.engine.prepareRestore(value.engine, resolve)
    } finally {
      this.preparingObjects = priorScope
      this.preparingBindings = priorBindings
      this.preparingRegistry = priorRegistry
    }
    try {
      // Validate every saved override, including equal-valued ones which do not
      // produce a host write. A false Portal override must not bypass the NPC-only
      // capability boundary merely because the live Portal is already not Off.
      for (const id of Object.keys(transaction.candidate.off)) {
        const entity = objects.get(id)
        if (!entity || entity.base.type !== 'Npc' || entity.base.flags.has('Destroyed'))
          throw new Error('Invalid script Off checkpoint target')
      }
      // ScriptEngine validates mandatory source attachments and canonically
      // attested optional slots against the candidate object universe above.
      const heartbeats = structuredClone(value.heartbeats) as Heartbeat[],
        aiPermissions = structuredClone(value.aiPermissions) as Record<string, AiPermission>
      const values: OwnWrite[] = [
        [this, 'heartbeats', heartbeats],
        [this, 'rng', value.rng],
        [this, 'aiPermissions', aiPermissions],
        [this, 'tickFailure', null],
      ]
      const fields = values.map(([object, key, next]) => ({
        object,
        key,
        next,
        descriptor: Object.getOwnPropertyDescriptor(object, key),
        previous: (object as Record<PropertyKey, unknown>)[key],
      }))
      const previousHeartbeats = this.heartbeats,
        previousPermissions = this.aiPermissions
      const previousContents = JSON.stringify([previousHeartbeats, previousPermissions]),
        nextContents = JSON.stringify([heartbeats, aiPermissions])
      const writes = prepareOwnWrites(values)
      const descriptorEquals = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean =>
        a === undefined || b === undefined
          ? a === b
          : a.value === b.value &&
            a.get === b.get &&
            a.set === b.set &&
            a.writable === b.writable &&
            a.configurable === b.configurable &&
            a.enumerable === b.enumerable
      let applied = false,
        finished = false
      const metadata: PreparedAuthorityMetadata = {
        preflight: after => {
          candidate?.metadata.preflight(after)
          if (
            JSON.stringify([previousHeartbeats, previousPermissions]) !== previousContents ||
            JSON.stringify([heartbeats, aiPermissions]) !== nextContents
          )
            throw new Error('Script scheduler metadata contents changed')
          for (const field of fields) {
            const expected = after
              ? {
                  value: field.next,
                  writable: true,
                  configurable: true,
                  enumerable: field.descriptor?.enumerable ?? true,
                }
              : field.descriptor
            if (
              !descriptorEquals(Object.getOwnPropertyDescriptor(field.object, field.key), expected) ||
              (field.object as Record<PropertyKey, unknown>)[field.key] !== (after ? field.next : field.previous)
            )
              throw new Error('Script scheduler metadata was superseded')
          }
        },
        apply: () => {
          if (applied || finished) throw new Error('Script scheduler metadata transaction was already used')
          metadata.preflight(false)
          candidate?.metadata.apply()
          try {
            writes.apply()
            applied = true
          } catch (error) {
            candidate?.metadata.rollback()
            finished = true
            throw error
          }
        },
        rollback: () => {
          if (applied) {
            metadata.preflight(true)
            writes.rollback()
            candidate?.metadata.rollback()
            applied = false
          }
          finished = true
        },
      }
      metadata.preflight(false)
      const prepared = { transaction, heartbeats, rng: value.rng, aiPermissions, metadata }
      this.restores.set(prepared, {
        status: 'prepared',
        metadata,
        transaction,
        dialogScripts: new Map(
          Object.entries(transaction.candidate.attachments)
            .filter(([id]) => id.endsWith('#9'))
            .map(([id, entry]) => [id, entry.scriptId] as const),
        ),
        preflight: transaction.preflightRollback,
        metadataPreflight: metadata.preflight,
      })
      return prepared
    } catch (error) {
      transaction.rollback()
      throw error
    }
  }
  #restoreCandidateRecord(prepared: PreparedAuthorityRestore, phase: 'before' | 'installed', player: AuthorityEntity) {
    const map = readAuthorityScriptsBindingMap(this, player),
      engine = this.engine
    Reflect.apply(retainedScriptEngineAlive, engine, [])
    const state = prepared && typeof prepared === 'object' ? this.restores.get(prepared) : undefined
    if (
      !state ||
      Object.getOwnPropertyDescriptor(prepared, 'metadata')?.value !== state.metadata ||
      Object.getOwnPropertyDescriptor(prepared, 'transaction')?.value !== state.transaction ||
      state.status !== (phase === 'before' ? 'prepared' : 'restored')
    )
      throw new Error('Script restore belongs to another phase or world')
    Reflect.apply(state.metadataPreflight, state.metadata, [phase === 'installed'])
    if (phase === 'installed') Reflect.apply(state.preflight, state.transaction, [])
    if (readAuthorityScriptsBindingMap(this, player) !== map || this.engine !== engine)
      throw new Error('Script restore Engine binding changed during review')
    Reflect.apply(retainedScriptEngineAlive, engine, [])
    return state
  }
  /** Authentic complete restore input, including an image with no H Cell. */
  assertRestoreCandidate(
    prepared: PreparedAuthorityRestore,
    player: AuthorityEntity,
    phase: 'before' | 'installed' = 'before',
  ): void {
    const map = readAuthorityScriptsBindingMap(this, player),
      engine = this.engine
    retainedScriptBindings.call(this, map, player)
    this.#restoreCandidateRecord(prepared, phase, player)
    retainedScriptBindings.call(this, map, player)
    if (readAuthorityScriptsBindingMap(this, player) !== map || this.engine !== engine)
      throw new Error('Script restore Engine binding changed during review')
    Reflect.apply(retainedScriptEngineAlive, engine, [])
  }
  /** Read-only provenance for a retained Source Dialog invocation. The
   * private restore record admits candidate bindings; a detached snapshot or
   * copied PreparedAuthorityRestore never substitutes for that owner record.
   * This does not execute a script or manufacture an active ScriptDraft. */
  readRetainedDialogInvocation(
    input: unknown,
    actor: AuthorityEntity,
    player: AuthorityEntity,
    prepared?: PreparedAuthorityRestore,
    phase: 'before' | 'installed' = 'before',
  ): Readonly<ScriptInvocation> {
    const map = readAuthorityScriptsBindingMap(this, player),
      engine = this.engine
    retainedScriptBindings.call(this, map, player)
    Reflect.apply(retainedScriptEngineAlive, engine, [])
    if (
      this.fixedObjects.get(actor.sourcePath) !== actor ||
      this.fixedObjects.get(player.id) !== player ||
      actor === player ||
      actor.base.type !== 'Npc' ||
      player.base.type !== 'Pc' ||
      actor.map !== player.map
    )
      throw new Error('Retained Dialog requires the genuine bound NPC and player')
    const state = prepared === undefined ? undefined : this.#restoreCandidateRecord(prepared, phase, player)
    const fields = [
      'scriptId',
      'attachmentId',
      'attachmentPoint',
      'attacheeId',
      'triggererId',
      'extraId',
      'playerId',
    ] as const
    if (
      !input ||
      typeof input !== 'object' ||
      types.isProxy(input) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(input)) ||
      Reflect.ownKeys(input).length !== fields.length ||
      fields.some(key => !Object.hasOwn(Object.getOwnPropertyDescriptor(input, key) ?? {}, 'value'))
    )
      throw new Error('Retained Dialog requires its exact own-DATA invocation')
    const value = Object.fromEntries(
      fields.map(key => [key, Object.getOwnPropertyDescriptor(input, key)!.value]),
    ) as unknown as ScriptInvocation
    const id = attachmentId(actor.sourcePath, 9),
      bindingId =
        state && phase === 'before'
          ? agendaScriptApply(agendaScriptMapGet, state.dialogScripts, [id])
          : peekScriptBinding.call(this.engine, id)?.scriptId
    if (
      typeof value.scriptId !== 'string' ||
      value.attachmentId !== id ||
      value.attachmentPoint !== 9 ||
      value.attacheeId !== actor.sourcePath ||
      value.extraId !== null ||
      typeof value.triggererId !== 'string' ||
      typeof value.playerId !== 'string' ||
      this.fixedObjects.get(value.triggererId) !== player ||
      this.fixedObjects.get(value.playerId) !== player ||
      bindingId !== value.scriptId
    )
      throw new Error('Retained Dialog invocation differs from the actual attachment or Source roles')
    if (prepared !== undefined) this.#restoreCandidateRecord(prepared, phase, player)
    retainedScriptBindings.call(this, map, player)
    if (readAuthorityScriptsBindingMap(this, player) !== map || this.engine !== engine)
      throw new Error('Retained Dialog Engine binding changed during review')
    Reflect.apply(retainedScriptEngineAlive, engine, [])
    return Object.freeze(value)
  }
  restore(prepared: PreparedAuthorityRestore) {
    const state = this.restores.get(prepared)
    if (!state || state.status !== 'prepared' || prepared.metadata !== state.metadata)
      throw new Error('Script scheduler restore was already used or belongs to another world')
    state.metadata.preflight(false)
    try {
      prepared.transaction.commit()
      state.metadata.apply()
      state.status = 'restored'
    } catch (error) {
      try {
        state.metadata.rollback()
      } finally {
        prepared.transaction.rollback()
        state.status = 'rolled-back'
      }
      throw error
    }
  }
  /** Combined world rollback must restore the scheduler's clocks/permissions
   * and halted diagnostic together with its ScriptEngine candidate. */
  rollbackRestore(prepared: PreparedAuthorityRestore): void {
    const state = this.restores.get(prepared)
    if (!state || prepared.metadata !== state.metadata)
      throw new Error('Script scheduler restore belongs to another world')
    if (state.status === 'rolled-back') return
    if (state.status === 'restored') state.metadata.preflight(true)
    // The engine checks its revision before changing anything. A newer script
    // commit must not let this rollback restore older scheduler references.
    prepared.transaction.rollback()
    state.metadata.rollback()
    state.status = 'rolled-back'
  }
  publicObjects() {
    return [...this.engine.objects()]
      .filter(([id]) => {
        const entity = this.objects.get(id)
        return entity?.base.type === 'Npc' && entity.map === activeAuthorityMap(this.bindingMap)
      })
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, off]) => ({ id, off }))
  }
  dispose() {
    if (this.disposed) return
    this.engine.dispose()
    this.#pcCorpseSlotRegistry = null
    this.disposed = true
    this.heartbeats = []
    this.bindings.clear()
    this.objects.clear()
    this.fixedObjects.clear()
    this.generatedObjects.clear()
    this.enabledHeartbeatScripts.clear()
    agendaScriptApply(agendaScriptMapClear, this.#sourceNpcAgendaRows, [])
    this.#sourceNpcAgendaBinding = null
  }
}

const assertNpcTrapAbsent = AuthorityScripts.prototype.assertNpcTrapUseAbsent,
  requireNpcTrapAbsent = AuthorityScripts.prototype.requireNpcTrapUseAbsent,
  invokeNpcTrapUse = AuthorityScripts.prototype.invokeNpcTrapUseInDraft
export function assertAuthorityNpcTrapUseAbsent(
  service: AuthorityScripts,
  objectId: string,
  actor: AuthorityEntity,
  player: AuthorityEntity,
): void {
  assertNpcTrapAbsent.call(service, objectId, actor, player)
}
export function requireAuthorityNpcTrapUseAbsent(
  service: AuthorityScripts,
  objectId: string,
  actor: AuthorityEntity,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  requireNpcTrapAbsent.call(service, objectId, actor, player, draft)
}
export function invokeAuthorityNpcTrapUse(
  service: AuthorityScripts,
  objectId: string,
  actor: AuthorityEntity,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
): boolean {
  return invokeNpcTrapUse.call(service, objectId, actor, player, draft)
}

const assertStationaryStates = AuthorityScripts.prototype.assertStationaryObjectStates
export function assertAuthorityStationaryObjectStates(
  service: AuthorityScripts,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
  expected: readonly ScriptStationaryObjectState[],
): void {
  assertStationaryStates.call(service, player, draft, expected)
}

const scriptsNpcAgendaBind = AuthorityScripts.prototype.bindNpcAgenda,
  scriptsNpcAgendaHeartbeat = AuthorityScripts.prototype.invokeNpcAgendaHeartbeat
const scriptsPcTheftWitnessEvent = AuthorityScripts.prototype.invokePcTheftWitnessEvent
export function invokeAuthorityPcTheftWitnessEvent(
  scripts: AuthorityScripts,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityScripts['invokePcTheftWitnessEvent']> {
  return agendaScriptApply(scriptsPcTheftWitnessEvent, scripts, [world, draft])
}
const scriptsNpcCombatEvent = AuthorityScripts.prototype.invokeNpcCombatEvent
const scriptsNpcTakingDamage = AuthorityScripts.prototype.invokeNpcTakingDamage
const scriptsNativeMeleeEvent = AuthorityScripts.prototype.invokeNativeMeleeEvent
export function invokeAuthorityNativeMeleeEvent(
  scripts: AuthorityScripts,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  agendaScriptApply(scriptsNativeMeleeEvent, scripts, [world, draft])
}
const scriptsNativeMeleeTakingDamage = AuthorityScripts.prototype.invokeNativeMeleeTakingDamage
export function invokeAuthorityNativeMeleeTakingDamage(
  scripts: AuthorityScripts,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): boolean {
  return agendaScriptApply(scriptsNativeMeleeTakingDamage, scripts, [world, draft]) as boolean
}
const scriptsNativeSelfMeleeCombat = AuthorityScripts.prototype.invokeNativeSelfMeleeCombat
export function invokeAuthorityNativeSelfMeleeCombat(
  scripts: AuthorityScripts,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  agendaScriptApply(scriptsNativeSelfMeleeCombat, scripts, [world, draft])
}
export function invokeAuthorityNpcTakingDamage(
  scripts: AuthorityScripts,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): boolean {
  return agendaScriptApply(scriptsNpcTakingDamage, scripts, [world, draft]) as boolean
}
export function invokeAuthorityNpcCombatEvent(
  scripts: AuthorityScripts,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  agendaScriptApply(scriptsNpcCombatEvent, scripts, [world, draft])
}
export function bindAuthorityScriptsNpcAgenda(
  scripts: AuthorityScripts,
  owner: AuthorityOriginalNpcAgenda,
  root: AuthorityOriginalNpcScriptMovementRoot,
): void {
  agendaScriptApply(scriptsNpcAgendaBind, scripts, [owner, root])
}
export function invokeAuthorityScriptsNpcAgendaHeartbeat(
  scripts: AuthorityScripts,
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
  draft: ScriptTransactionDraft,
): Readonly<{ scriptId: string | null; allowed: boolean }> {
  return agendaScriptApply(scriptsNpcAgendaHeartbeat, scripts, [owner, expected, draft])
}

const retainedScriptBindings = AuthorityScripts.prototype.assertBindings,
  retainedDialogInvocation = AuthorityScripts.prototype.readRetainedDialogInvocation
export function readAuthorityRetainedDialogInvocation(
  service: AuthorityScripts,
  input: unknown,
  actor: AuthorityEntity,
  player: AuthorityEntity,
  prepared?: PreparedAuthorityRestore,
  phase: 'before' | 'installed' = 'before',
): Readonly<ScriptInvocation> {
  return retainedDialogInvocation.call(service, input, actor, player, prepared, phase)
}

const scriptRestoreCandidate = AuthorityScripts.prototype.assertRestoreCandidate
export function assertAuthorityScriptsRestoreCandidate(
  service: AuthorityScripts,
  prepared: PreparedAuthorityRestore,
  player: AuthorityEntity,
  phase: 'before' | 'installed' = 'before',
): void {
  scriptRestoreCandidate.call(service, prepared, player, phase)
}
const pcNativeTileView = AuthorityScripts.prototype.withPcNativeTileUse
export function withAuthorityPcNativeTileUse<T>(
  scripts: AuthorityScripts,
  motion: import('./AuthorityOriginalPcMotion').default,
  world: AuthorityOriginalSpellWorld,
  token: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
  body: () => T,
): T {
  return Reflect.apply(pcNativeTileView, scripts, [motion, world, token, draft, body])
}
