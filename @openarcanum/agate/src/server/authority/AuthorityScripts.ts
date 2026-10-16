import { createHash, randomInt } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import ScriptEngine, { validateJson, type PreparedScriptTransaction, type ScriptSnapshot, type ScriptAttachmentRegistration } from '../../shared/scripting/ScriptEngine'
import NodeScriptLoader from '../../shared/scripting/NodeScriptLoader'
import type { ScriptHost, ScriptObject, ScriptPresentation, ScriptResolver, ScriptInvocation, ScriptTravelWrite, ScriptObjectWrite, PreparedHostWrites, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import { record, integer, exactKeys, type AuthorityMap, type AuthorityEntity, type OwnWrite, type Transaction } from './AuthorityTypes'
import { prepareOwnWrites, prepareExactWrites } from './InventoryOwnership'
import { sameAuthorityWorld, activeAuthorityMap } from './AuthorityWorldScope'

interface Binding { scriptId: string | null; flags: number; counters: number[] }
export interface GeneratedScriptObjects {
  /** Complete active copied graphs, in NPC + seven immediate children order. */
  readonly objects: readonly AuthorityEntity[]
  readonly attachments: readonly { readonly objectId: string; readonly slots: Readonly<Record<string, { readonly scriptId: string | null; readonly flags: number; readonly counters: readonly number[] }>> }[]
  readonly entityRegistry: ReadonlyMap<string, AuthorityEntity>
}
export interface PreparedGeneratedScripts extends PreparedScriptParticipant {
  preflightRollback(): void
  publish(): void
  discard(): void
}
interface AiPermission { scriptId: string; allowed: boolean }
interface Heartbeat { objectId: string; attachmentId: string; remainingMs: number }
export interface AuthorityScriptSnapshot { version: 2; engine: ScriptSnapshot; heartbeats: Heartbeat[]; rng: number; aiPermissions: Record<string, AiPermission> }
export interface PreparedAuthorityMetadata extends Transaction { preflight(after: boolean): void }
export interface PreparedAuthorityRestore { transaction: PreparedScriptTransaction; heartbeats: Heartbeat[]; rng: number; aiPermissions: Record<string, AiPermission>; metadata: PreparedAuthorityMetadata }
const attachmentId = (objectId: string, slot: number) => `${objectId}#${slot}`
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const emptyResolver: ScriptResolver = { contentIdentity: hash('openarcanum-no-scripts-v1'), resolve: () => undefined }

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
  private disposed = false
  private tickFailure: Error | null = null
  private readonly restores = new WeakMap<PreparedAuthorityRestore, { status: 'prepared' | 'restored' | 'rolled-back'; metadata: PreparedAuthorityMetadata }>()
  private constructor(map: AuthorityMap, player: AuthorityEntity, resolver: ScriptResolver,
    symbols: ConstructorParameters<typeof ScriptEngine>[0]['symbols'], effects: (effect: ScriptPresentation) => void, initialFlags?: ConstructorParameters<typeof ScriptEngine>[0]['initialFlags'], prepareTeleports?: ScriptHost['prepareTeleports'],
    dialogueServices: Pick<ScriptHost, 'party' | 'prepareDialogues' | 'finalizeDraft' | 'items' | 'currency' | 'campaign' | 'dispatchHostEvent'> & {
      randomProfile?: ConstructorParameters<typeof ScriptEngine>[0]['randomProfile']
      itemObject?: (id: string, draft?: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft) => ScriptObject | null } = {}) {
    for (const entity of map.entityManager.entities.values()) if (entity.sourcePath) this.objects.set(entity.sourcePath, entity)
    this.objects.set(player.id, player)
    for (const entry of this.objects) this.fixedObjects.set(...entry)
    this.bindingMap = map
    const host: ScriptHost = {
      ...(prepareTeleports ? { prepareTeleports } : {}),
      ...dialogueServices,
      getObject: (id, draft) => {
        const item = dialogueServices.itemObject?.(id, draft)
        if (item) return item
        const entity = (this.preparingObjects ?? this.objects).get(id)
        if (!entity || !sameAuthorityWorld(map, entity.map)) return null
        const value: ScriptObject = { id, ...(entity.map.id ? { mapId: entity.map.id } : {}), type: entity.base.type, prototype: entity.base.prototype,
          location: [entity.base.location.x, entity.base.location.y] }
        return value
      },
      isOff: id => { const entity = (this.preparingObjects ?? this.objects).get(id); return !!entity && (entity.scriptOff ?? entity.base.flags.has('Off')) },
      prepareObjectWrites: writes => {
        const identities: (() => boolean)[] = []
        const values: OwnWrite[] = writes.map(write => {
        const entity = (this.preparingObjects ?? this.objects).get(write.targetId)
        // This milestone implements instance Off state for NPCs, without
        // pretending inventory/portal destruction or PC removal are supported.
        if (!entity || !sameAuthorityWorld(map, entity.map) || entity.base.type !== 'Npc' || entity.base.flags.has('Destroyed')) throw new Error(`Unsupported script Off target: ${write.targetId}`)
        const base = entity.base, id = entity.id, source = entity.sourcePath, ownerMap = entity.map
        identities.push(() => entity.base === base && entity.id === id && entity.sourcePath === source && entity.map === ownerMap &&
          sameAuthorityWorld(map, ownerMap) && base.type === 'Npc' && !base.flags.has('Destroyed'))
        return [entity, 'scriptOff', write.off]
        })
        const guard = () => { if (identities.some(check => !check())) throw new Error('Script Off target was superseded') }
        const prepared = prepareExactWrites(values, guard, guard)
        return { apply: () => prepared.apply(), rollback: () => prepared.rollback(), preflightRollback: () => prepared.preflight(true) }
      },
      emitPresentation: (effect, recipientId) => {
        if (recipientId === undefined || recipientId === null || recipientId === player.id) effects(effect)
      },
    }
    this.engine = new ScriptEngine({ host, resolver, symbols, initialFlags, randomProfile: dialogueServices.randomProfile,
      seed: randomInt(dialogueServices.randomProfile === 'original-lcg15-v1' ? 0 : 1, 0x100000000) })
    this.contentIdentity = resolver.contentIdentity
  }
  static async load(options: { map: AuthorityMap; player: AuthorityEntity; dataPath: string; manifestPath?: string;
    initialFlags?: ConstructorParameters<typeof ScriptEngine>[0]['initialFlags']; bindings: unknown; descriptor: unknown; effects(effect: ScriptPresentation): void; prepareTeleports?: ScriptHost['prepareTeleports'];
    party?: ScriptHost['party']; prepareDialogues?: ScriptHost['prepareDialogues']; finalizeDraft?: ScriptHost['finalizeDraft'];
    randomProfile?: ConstructorParameters<typeof ScriptEngine>[0]['randomProfile']; dispatchHostEvent?: ScriptHost['dispatchHostEvent'];
    items?: ScriptHost['items']; currency?: ScriptHost['currency']; campaign?: ScriptHost['campaign']; itemObject?: (id: string, draft?: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft) => ScriptObject | null }): Promise<AuthorityScripts> {
    const { map, player, dataPath, bindings, descriptor } = options
    let manifestPath = options.manifestPath
    let enabledHeartbeats: string[] = []
    if (descriptor !== null) {
      if (!record(descriptor) || descriptor.format !== 'openarcanum-script-module' || descriptor.version !== 1 || typeof descriptor.manifest !== 'string' ||
        path.isAbsolute(descriptor.manifest) || descriptor.manifest.split(/[\\/]/).includes('..')) throw new Error('Invalid script module descriptor')
      if (!manifestPath) manifestPath = path.join(dataPath, descriptor.manifest)
      if (descriptor.heartbeatScripts !== undefined && (!Array.isArray(descriptor.heartbeatScripts) || descriptor.heartbeatScripts.some(id => typeof id !== 'string'))) throw new Error('Invalid heartbeat compatibility profile')
      enabledHeartbeats = (descriptor.heartbeatScripts as string[] | undefined) || []
    }
    let resolver: ScriptResolver = emptyResolver
    let symbols: ConstructorParameters<typeof ScriptEngine>[0]['symbols']
    if (manifestPath) {
      try { await fs.access(manifestPath); const loader = new NodeScriptLoader(manifestPath, { realm: 'server' }); resolver = loader; symbols = loader.symbols }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT' || bindings !== null) throw error }
    }
    const runtime = new AuthorityScripts(map, player, resolver, symbols, options.effects, options.initialFlags, options.prepareTeleports,
      { ...(options.party ? { party: options.party } : {}), ...(options.prepareDialogues ? { prepareDialogues: options.prepareDialogues } : {}), ...(options.finalizeDraft ? { finalizeDraft: options.finalizeDraft } : {}),
        ...(options.items ? { items: options.items } : {}), ...(options.currency ? { currency: options.currency } : {}), ...(options.campaign ? { campaign: options.campaign } : {}), ...(options.itemObject ? { itemObject: options.itemObject } : {}),
        ...(options.randomProfile ? { randomProfile: options.randomProfile } : {}), ...(options.dispatchHostEvent ? { dispatchHostEvent: options.dispatchHostEvent } : {}) })
    for (const id of enabledHeartbeats) runtime.enabledHeartbeatScripts.add(id)
    if (bindings === null) return runtime
    if (!record(bindings) || bindings.format !== 'openarcanum-script-bindings' || bindings.version !== 1 || !record(bindings.objects)) throw new Error('Invalid script bindings')
    for (const [objectId, slots] of Object.entries(bindings.objects)) {
      const entity = runtime.objects.get(objectId)
      if (!entity || !record(slots)) throw new Error(`Script binding object is absent: ${objectId}`)
      const entries = new Map<number, Binding>()
      for (const [slotKey, raw] of Object.entries(slots)) {
        const slot = Number(slotKey)
        if (!/^(0|[1-9][0-9]*)$/.test(slotKey) || !integer(slot) || slot < 0 || slot > 35 || !record(raw) ||
          (raw.scriptId !== null && typeof raw.scriptId !== 'string') || !integer(raw.flags) || raw.flags < 0 || raw.flags > 0xffffffff ||
          !Array.isArray(raw.counters) || raw.counters.length !== 4 || raw.counters.some(value => !integer(value) || value < 0 || value > 255)) throw new Error('Invalid script attachment')
        const binding = raw as unknown as Binding
        entries.set(slot, structuredClone(binding))
        if (binding.scriptId !== null) runtime.engine.registerAttachment(attachmentId(objectId, slot), { ...binding, scriptId: binding.scriptId })
        if (slot === 19 && binding.scriptId !== null && entity.base.type === 'Npc') {
          if (enabledHeartbeats.includes(binding.scriptId)) {
            runtime.heartbeats.push({ objectId, attachmentId: attachmentId(objectId, slot), remainingMs: runtime.delay(entity, player) + runtime.random(0, 5000) })
            runtime.aiPermissions[objectId] = { scriptId: binding.scriptId, allowed: false }
          }
          else runtime.inactiveHeartbeats.push({ objectId, scriptId: binding.scriptId })
        }
      }
      runtime.bindings.set(objectId, entries)
    }
    return runtime
  }
  private random(min: number, max: number) {
    let seed = this.rng; seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5
    this.rng = seed >>> 0 || 1
    return min + this.rng % (max - min + 1)
  }
  private distance(entity: AuthorityEntity, player: AuthorityEntity) {
    if (entity.map !== player.map) return Infinity
    return Math.max(Math.abs(entity.base.location.x - player.base.location.x), Math.abs(entity.base.location.y - player.base.location.y))
  }
  private delay(entity: AuthorityEntity, player: AuthorityEntity) { return Math.floor(4750 * Math.min(30, this.distance(entity, player)) / 30) + 250 }
  hasUseHook(objectId: string): boolean { return !!this.engine.peekBinding(attachmentId(objectId, 1))?.scriptId }
  hasDialogHook(objectId: string): boolean { return !!this.engine.peekBinding(attachmentId(objectId, 9))?.scriptId }
  dialogueObjects(): AuthorityEntity[] {
    return [...this.objects.values()].filter(entity => entity.map === activeAuthorityMap(this.bindingMap) && entity.base.type === 'Npc' &&
      this.hasDialogHook(entity.sourcePath) && !entity.base.flags.hasAny(['DontDraw', 'Destroyed', 'Inventory']) &&
      !(entity.scriptOff ?? entity.base.flags.has('Off')))
  }
  /** Original SAP_DIALOG9 uses the live mutable attachment, including its saved
   * flags/counters and removal, rather than resolving a prototype script anew. */
  prepareDialog(objectId: string, playerId: string): PreparedScriptTransaction | null {
    const npc = this.objects.get(objectId), player = this.objects.get(playerId)
    if (!npc || !player || player.base.type !== 'Pc' || npc.base.type !== 'Npc' || npc.map !== player.map ||
      npc.map !== activeAuthorityMap(this.bindingMap) || npc.base.flags.hasAny(['DontDraw', 'Destroyed', 'Inventory']) ||
      (npc.scriptOff ?? npc.base.flags.has('Off'))) throw new Error('Dialogue objects are unavailable')
    const id = attachmentId(objectId, 9), binding = this.engine.peekBinding(id)
    if (!binding?.scriptId) return null
    return this.engine.prepare({ scriptId: binding.scriptId, attachmentId: id, attachmentPoint: 9,
      triggererId: playerId, attacheeId: objectId, playerId })
  }
  useObjects(): AuthorityEntity[] { return [...this.objects.values()].filter(entity => entity.map === activeAuthorityMap(this.bindingMap) && entity.base.type === 'Scenery' && this.hasUseHook(entity.sourcePath) && !entity.base.flags.hasAny(['DontDraw', 'Destroyed', 'Inventory']) && !(entity.scriptOff ?? entity.base.flags.has('Off'))) }
  prepareUse(objectId: string, playerId: string): PreparedScriptTransaction | null {
    if (!this.bindings.get(objectId)?.get(1)?.scriptId) return null
    const id = attachmentId(objectId, 1), binding = this.engine.peekBinding(id)
    if (!binding?.scriptId) return null
    return this.engine.prepare({ scriptId: binding.scriptId, attachmentId: id, attachmentPoint: 1,
      triggererId: playerId, attacheeId: objectId, playerId })
  }
  /** Near permission invokes Unlock without Use or changing portal open state. */
  prepareNpcUnlock(objectId: string, actor: AuthorityEntity): PreparedScriptTransaction | null {
    return this.prepareNpcPortalSlots(objectId, actor, [3])
  }
  prepareNpcDoor(objectId: string, actor: AuthorityEntity): PreparedScriptTransaction | null {
    return this.prepareNpcPortalSlots(objectId, actor, [3, 1])
  }
  private prepareNpcPortalSlots(objectId: string, actor: AuthorityEntity, slots: readonly number[]): PreparedScriptTransaction | null {
    // Stable NPC identity carries the triggerer and presentation audience.
    // PC state remains type-checked; never impersonate the controlled player.
    if (this.objects.get(actor.sourcePath) !== actor || actor.base.type !== 'Npc') throw new Error('Invalid NPC door actor')
    const invocations: ScriptInvocation[] = []
    for (const slot of slots) {
      const id = attachmentId(objectId, slot), binding = this.engine.peekBinding(id)
      if (!binding?.scriptId) continue
      invocations.push({ scriptId: binding.scriptId, attachmentId: id, attachmentPoint: slot,
        triggererId: actor.sourcePath, attacheeId: objectId, extraId: slot === 1 ? actor.sourcePath : null, playerId: actor.sourcePath })
    }
    return invocations.length ? this.engine.prepareSequence(invocations) : null
  }
  tick(elapsedMs: number, player: AuthorityEntity): boolean {
    if (this.tickFailure) return false
    const elapsed = Math.min(250, Math.max(0, elapsedMs))
    const prior = this.engine.snapshot()
    let changed = false
    // Clock-only ticks are presentation progress. Script RNG, scheduled calls,
    // scopes and attachment changes can affect the next action's preconditions.
    const persistentChanged = () => JSON.stringify({ ...prior, clockMs: 0 }) !==
      JSON.stringify({ ...this.engine.snapshot(), clockMs: 0 })
    try {
      const clock = this.engine.prepareAdvance(elapsed); clock.commit(); clock.flushEffects()
      changed = prior.scheduled.length !== this.engine.snapshot().scheduled.length || clock.objectWrites.length > 0 || !!clock.teleportWrites?.length
      for (const heartbeat of this.heartbeats) {
        heartbeat.remainingMs -= Math.round(elapsed * 8)
        if (heartbeat.remainingMs > 0) continue
        const entity = this.objects.get(heartbeat.objectId)
        if (!entity) throw new Error('Heartbeat target disappeared')
        heartbeat.remainingMs = this.delay(entity, player)
        const binding = this.engine.peekBinding(heartbeat.attachmentId)
        if (!binding?.scriptId || !this.enabledHeartbeatScripts.has(binding.scriptId) || (entity.scriptOff ?? entity.base.flags.has('Off')) || entity.base.flags.has('Destroyed') || this.distance(entity, player) > 30) continue
        const transaction = this.engine.prepare({ scriptId: binding.scriptId, attachmentId: heartbeat.attachmentId,
          attachmentPoint: 19, triggererId: heartbeat.objectId, attacheeId: heartbeat.objectId, playerId: player.id })
        transaction.commit(); transaction.flushEffects(); changed ||= transaction.objectWrites.length > 0 || !!transaction.teleportWrites?.length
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
  get clockMs(): number { return this.engine.clockMs }
  /** A registered heartbeat owns permission until its next successful result.
   * Unsupported/faulting hooks fail closed; an empty/removed slot permits AI. */
  canRunAi(objectId: string): boolean {
    if (this.tickFailure) return false
    const binding = this.engine.peekBinding(attachmentId(objectId, 19))
    if (!binding?.scriptId) return true
    const permission = this.aiPermissions[objectId]
    return this.enabledHeartbeatScripts.has(binding.scriptId) && permission?.scriptId === binding.scriptId && permission.allowed
  }
  snapshot(): AuthorityScriptSnapshot { return { version: 2, engine: this.engine.snapshot(), heartbeats: structuredClone(this.heartbeats), rng: this.rng, aiPermissions: structuredClone(this.aiPermissions) } }
  /** The enclosing coordinator proves source lineage and owns retained copies.
   * This service accepts only the complete active eight-object partition. */
  private prepareGeneratedCandidate(input: GeneratedScriptObjects) {
    if (this.disposed) throw new Error('Script world was disposed')
    if (!input || !Array.isArray(input.objects) || input.objects.length % 8 !== 0 || input.objects.length > 32768 ||
      !Array.isArray(input.attachments) || input.attachments.length !== input.objects.length || !(input.entityRegistry instanceof Map)) throw new Error('Invalid generated script object partition')
    validateJson(input.attachments as unknown)
    const objects = new Map(this.fixedObjects), bindings = new Map([...this.bindings].filter(([id]) => !this.generatedObjects.has(id))), generated = new Map<string, string>()
    const rows: ScriptAttachmentRegistration[] = [], kinds = ['Npc', 'Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo']
    const identities: (() => boolean)[] = [], slotsByObject = new Map(input.attachments.map(row => [row.objectId, row.slots]))
    if (slotsByObject.size !== input.objects.length) throw new Error('Duplicate generated script attachment object')
    for (const [index, entity] of input.objects.entries()) {
      const id = entity?.sourcePath, base = entity?.base, map = entity?.map, critter = entity?.critter, item = entity?.item
      if (!entity || typeof id !== 'string' || !id || id.length > 900 || ['__proto__', 'constructor', 'prototype'].includes(id) || /[\x00-\x1f\x7f]/.test(id) ||
        entity.id !== id || objects.has(id) || input.entityRegistry.get(id) !== entity || base?.type !== kinds[index % 8] || !sameAuthorityWorld(this.bindingMap, map) ||
        index % 8 === 0 && !critter || index % 8 !== 0 && (!item || item.parent !== input.objects[index - index % 8]!.sourcePath)) throw new Error('Invalid generated script object graph')
      const slots = slotsByObject.get(id)
      if (!record(slots)) throw new Error('Missing generated script slot metadata')
      const entries = new Map<number, Binding>()
      for (const [number, raw] of Object.entries(slots)) {
        const slot = Number(number)
        if (!/^(0|[1-9][0-9]*)$/.test(number) || slot > 35 || !exactKeys(raw, ['scriptId', 'flags', 'counters']) ||
          raw.scriptId !== null && typeof raw.scriptId !== 'string' || !integer(raw.flags) || raw.flags < 0 || raw.flags > 0xffffffff || !Array.isArray(raw.counters) ||
          raw.counters.length !== 4 || raw.counters.some(value => !integer(value) || value < 0 || value > 255) || slot === 19 && raw.scriptId !== null) throw new Error('Unsupported generated script slot')
        const binding: Binding = { scriptId: raw.scriptId as string | null, flags: raw.flags, counters: [...raw.counters] as number[] }
        entries.set(slot, binding)
        if (binding.scriptId !== null) rows.push({ id: attachmentId(id, slot), binding: { ...binding, scriptId: binding.scriptId } })
      }
      const signature = JSON.stringify([...entries].sort(([a], [b]) => a - b))
      if (this.generatedObjects.has(id) && (this.objects.get(id) !== entity || this.generatedObjects.get(id) !== signature)) throw new Error('Generated script source changed')
      objects.set(id, entity); bindings.set(id, entries); generated.set(id, signature)
      const type = base.type, prototype = base.prototype
      identities.push(() => entity.id === id && entity.sourcePath === id && entity.map === map && entity.base === base && base.type === type && base.prototype === prototype && entity.critter === critter && entity.item === item)
    }
    if ([...slotsByObject.keys()].some(id => !generated.has(id))) throw new Error('Unknown generated attachment object')
    const inactive = [...this.generatedObjects.keys()].filter(id => !generated.has(id)), registry = this.bindingMap.entityManager.entities, candidateRegistry = input.entityRegistry
    const registryBefore = [...registry], registryAfter = [...candidateRegistry]
    if (registryBefore.some(([id, entity]) => candidateRegistry.get(id) !== entity)) throw new Error('Generated registration replaced a retained entity')
    const values: OwnWrite[] = [[this, 'objects', objects], [this, 'bindings', bindings], [this, 'generatedObjects', generated]]
    const writes = prepareOwnWrites(values), fields = values.map(([object, key, next]) => ({ object, key, next, descriptor: Object.getOwnPropertyDescriptor(object, key), previous: Reflect.get(object, key) }))
    type OrderedEntries = readonly (readonly [unknown, unknown])[]
    const mapContents = (entries: OrderedEntries) => JSON.stringify(entries.map(([id, entry]) => [id, entry instanceof Map ? [...entry] : typeof entry === 'string' ? entry : null]))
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
        if (!entries) { entries = [...value]; snapshots.set(value, entries) }
        return entries
      }
      const matches = (value: ReadonlyMap<unknown, unknown>, expected: OrderedEntries) => {
        const entries = entriesOf(value)
        return value.size === expected.length && entries.length === expected.length && expected.every(([id, entry], index) =>
          entries[index]![0] === id && entries[index]![1] === entry && value.get(id) === entry)
      }
      for (const row of maps) if (!matches(row.value, row.entries) || mapContents(entriesOf(row.value)) !== row.contents) throw new Error('Generated script metadata contents changed')
      if (!matches(registry, registryBefore) || !matches(candidateRegistry, registryAfter) || identities.some(check => !check())) throw new Error('Generated script registry or object identity changed')
    }
    const equal = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) => a === undefined || b === undefined ? a === b :
      a.value === b.value && a.get === b.get && a.set === b.set && a.writable === b.writable && a.configurable === b.configurable && a.enumerable === b.enumerable
    let applied = false, finished = false
    const metadata: PreparedAuthorityMetadata = {
      preflight: after => {
        checkMaps()
        if (after ? this.bindingMap.entityManager.entities !== candidateRegistry :
          this.bindingMap.entityManager.entities !== registry && this.bindingMap.entityManager.entities !== candidateRegistry) throw new Error('Generated script world registry was superseded')
        for (const field of fields) if (!equal(Object.getOwnPropertyDescriptor(field.object, field.key), after ?
          { value: field.next, writable: true, configurable: true, enumerable: field.descriptor?.enumerable ?? true } : field.descriptor)) throw new Error('Generated script metadata was superseded')
      },
      apply: () => { if (applied || finished || this.bindingMap.entityManager.entities !== candidateRegistry) throw new Error('Generated script registration requires its committed ECS registry'); metadata.preflight(false); writes.apply(); applied = true },
      rollback: () => { if (applied) { metadata.preflight(true); writes.rollback(); applied = false }; finished = true },
    }
    metadata.preflight(false)
    const resolve = (id: string): ScriptObject | null => {
      const entity = objects.get(id)
      return entity ? { id, mapId: entity.map.id, type: entity.base.type, prototype: entity.base.prototype, location: [entity.base.location.x, entity.base.location.y] } : null
    }
    const activated = input.objects.filter((entity, index) => index % 8 === 0 && !this.generatedObjects.has(entity.sourcePath)).map(entity => entity.sourcePath)
    const activationOff = Object.fromEntries(activated.map(id => [id, objects.get(id)!.base.flags.has('Off')]))
    return { objects, rows, inactive, activated, activationOff, metadata, resolve }
  }
  prepareGeneratedRegistration(input: GeneratedScriptObjects): PreparedGeneratedScripts {
    const candidate = this.prepareGeneratedCandidate(input)
    if (candidate.inactive.length) throw new Error('Generated script removal requires checkpoint restoration')
    const priorScope = this.preparingObjects
    let transaction: PreparedScriptTransaction
    try { this.preparingObjects = candidate.objects; transaction = this.engine.prepareAttachmentUniverse(candidate.rows, { restoreObject: id => candidate.resolve(id) ?? this.engine.host.getObject(id), activatedObjectIds: candidate.activated, activationOff: candidate.activationOff }) }
    finally { this.preparingObjects = priorScope }
    let state: 'prepared' | 'applied' | 'finished' | 'published' = 'prepared'
    return {
      apply: () => {
        if (state !== 'prepared') throw new Error('Generated script registration was already used')
        try { candidate.metadata.preflight(false); transaction.commit(); candidate.metadata.apply(); state = 'applied' }
        catch (error) {
          state = 'finished'
          let cleanupError: unknown
          try { candidate.metadata.rollback() } catch (cause) { cleanupError = cause }
          try { if (!this.disposed) transaction.rollback() } catch (cause) { cleanupError ??= cause }
          if (cleanupError) throw new AggregateError([error, cleanupError], `${error instanceof Error ? error.message : String(error)}; script registration cleanup failed`)
          throw error
        }
      },
      preflightRollback: () => { if (state !== 'applied') throw new Error('Generated scripts are not reversible'); candidate.metadata.preflight(true); transaction.preflightRollback() },
      rollback: () => {
        if (state === 'published') throw new Error('Published generated scripts cannot roll back')
        if (state === 'applied') { candidate.metadata.preflight(true); transaction.preflightRollback(); transaction.rollback(); candidate.metadata.rollback() }
        else if (state === 'prepared') transaction.rollback()
        state = 'finished'
      },
      discard: () => { if (state === 'applied' || state === 'published') throw new Error('Registered scripts must roll back before disposal'); const pending = state === 'prepared'; state = 'finished'; if (pending && !this.disposed) transaction.rollback() },
      publish: () => { if (state !== 'applied') throw new Error('Generated scripts are not committed'); candidate.metadata.preflight(true); state = 'published'; transaction.flushEffects() },
    }
  }
  prepareRestore(value: unknown, restoreObject?: (id: string) => ScriptObject | null, generated?: GeneratedScriptObjects): PreparedAuthorityRestore {
    if (!exactKeys(value, ['version', 'engine', 'heartbeats', 'rng', 'aiPermissions']) || value.version !== 2 || !record(value.aiPermissions) ||
      Object.keys(value.aiPermissions).sort().join('\n') !== Object.keys(this.aiPermissions).sort().join('\n') || Object.values(value.aiPermissions).some(permission => !exactKeys(permission, ['scriptId', 'allowed']) || typeof permission.scriptId !== 'string' || !this.enabledHeartbeatScripts.has(permission.scriptId) || typeof permission.allowed !== 'boolean') || !Array.isArray(value.heartbeats) || !integer(value.rng) || value.rng < 1 || value.rng > 0xffffffff || value.heartbeats.length !== this.heartbeats.length) throw new Error('Invalid script scheduler checkpoint')
    const expected = new Set(this.heartbeats.map(row => row.attachmentId)), seen = new Set<string>()
    for (const raw of value.heartbeats) {
      if (!record(raw) || typeof raw.objectId !== 'string' || typeof raw.attachmentId !== 'string' || !expected.has(raw.attachmentId) || seen.has(raw.attachmentId) ||
        !this.heartbeats.some(row => row.attachmentId === raw.attachmentId && row.objectId === raw.objectId) || !integer(raw.remainingMs) || raw.remainingMs < 0 || raw.remainingMs > 10000) throw new Error('Invalid heartbeat checkpoint')
      seen.add(raw.attachmentId)
    }
    const candidate = generated ? this.prepareGeneratedCandidate(generated) : undefined
    const objects = candidate?.objects ?? this.objects, priorScope = this.preparingObjects
    const resolve = candidate ? (id: string) => candidate.inactive.includes(id) ? null : candidate.resolve(id) ?? (restoreObject ? restoreObject(id) : this.engine.host.getObject(id)) : restoreObject
    let transaction: PreparedScriptTransaction
    try {
      this.preparingObjects = objects
      transaction = candidate ? this.engine.prepareAttachmentUniverse(candidate.rows, { restoreSnapshot: value.engine, restoreObject: resolve, inactiveObjectIds: candidate.inactive, activatedObjectIds: candidate.activated, activationOff: candidate.activationOff }) : this.engine.prepareRestore(value.engine, resolve)
    } finally { this.preparingObjects = priorScope }
    try {
    // Validate every saved override, including equal-valued ones which do not
    // produce a host write. A false Portal override must not bypass the NPC-only
    // capability boundary merely because the live Portal is already not Off.
    for (const id of Object.keys(transaction.candidate.off)) {
      const entity = objects.get(id)
      if (!entity || entity.base.type !== 'Npc' || entity.base.flags.has('Destroyed')) throw new Error('Invalid script Off checkpoint target')
    }
    const actualAttachments = Object.keys(transaction.candidate.attachments).sort()
    const initialAttachments = [...this.bindings].filter(([id]) => !candidate || !this.generatedObjects.has(id)).flatMap(([id, entries]) => [...entries].filter(([, binding]) => binding.scriptId !== null).map(([slot]) => attachmentId(id, slot)))
    if (candidate) initialAttachments.push(...candidate.rows.map(row => row.id))
    initialAttachments.sort()
    if (JSON.stringify(actualAttachments) !== JSON.stringify(initialAttachments)) throw new Error('Checkpoint attachment set changed')
    const heartbeats = structuredClone(value.heartbeats) as Heartbeat[], aiPermissions = structuredClone(value.aiPermissions) as Record<string, AiPermission>
    const values: OwnWrite[] = [[this, 'heartbeats', heartbeats], [this, 'rng', value.rng], [this, 'aiPermissions', aiPermissions], [this, 'tickFailure', null]]
    const fields = values.map(([object, key, next]) => ({ object, key, next,
      descriptor: Object.getOwnPropertyDescriptor(object, key), previous: (object as Record<PropertyKey, unknown>)[key] }))
    const previousHeartbeats = this.heartbeats, previousPermissions = this.aiPermissions
    const previousContents = JSON.stringify([previousHeartbeats, previousPermissions]), nextContents = JSON.stringify([heartbeats, aiPermissions])
    const writes = prepareOwnWrites(values)
    const descriptorEquals = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean => a === undefined || b === undefined ? a === b :
      a.value === b.value && a.get === b.get && a.set === b.set && a.writable === b.writable && a.configurable === b.configurable && a.enumerable === b.enumerable
    let applied = false, finished = false
    const metadata: PreparedAuthorityMetadata = {
      preflight: after => {
        candidate?.metadata.preflight(after)
        if (JSON.stringify([previousHeartbeats, previousPermissions]) !== previousContents || JSON.stringify([heartbeats, aiPermissions]) !== nextContents) throw new Error('Script scheduler metadata contents changed')
        for (const field of fields) {
          const expected = after ? { value: field.next, writable: true, configurable: true, enumerable: field.descriptor?.enumerable ?? true } : field.descriptor
          if (!descriptorEquals(Object.getOwnPropertyDescriptor(field.object, field.key), expected) ||
            (field.object as Record<PropertyKey, unknown>)[field.key] !== (after ? field.next : field.previous)) throw new Error('Script scheduler metadata was superseded')
        }
      },
      apply: () => {
        if (applied || finished) throw new Error('Script scheduler metadata transaction was already used')
        metadata.preflight(false); candidate?.metadata.apply()
        try { writes.apply(); applied = true }
        catch (error) { candidate?.metadata.rollback(); finished = true; throw error }
      },
      rollback: () => {
        if (applied) { metadata.preflight(true); writes.rollback(); candidate?.metadata.rollback(); applied = false }
        finished = true
      },
    }
    metadata.preflight(false)
    const prepared = { transaction, heartbeats, rng: value.rng, aiPermissions, metadata }
    this.restores.set(prepared, { status: 'prepared', metadata })
    return prepared
    } catch (error) { transaction.rollback(); throw error }
  }
  restore(prepared: PreparedAuthorityRestore) {
    const state = this.restores.get(prepared)
    if (!state || state.status !== 'prepared' || prepared.metadata !== state.metadata) throw new Error('Script scheduler restore was already used or belongs to another world')
    state.metadata.preflight(false)
    try {
      prepared.transaction.commit(); state.metadata.apply(); state.status = 'restored'
    } catch (error) {
      try { state.metadata.rollback() } finally { prepared.transaction.rollback(); state.status = 'rolled-back' }
      throw error
    }
  }
  /** Combined world rollback must restore the scheduler's clocks/permissions
   * and halted diagnostic together with its ScriptEngine candidate. */
  rollbackRestore(prepared: PreparedAuthorityRestore): void {
    const state = this.restores.get(prepared)
    if (!state || prepared.metadata !== state.metadata) throw new Error('Script scheduler restore belongs to another world')
    if (state.status === 'rolled-back') return
    if (state.status === 'restored') state.metadata.preflight(true)
    // The engine checks its revision before changing anything. A newer script
    // commit must not let this rollback restore older scheduler references.
    prepared.transaction.rollback(); state.metadata.rollback(); state.status = 'rolled-back'
  }
  publicObjects() { return [...this.engine.objects()].filter(([id]) => {
    const entity = this.objects.get(id)
    return entity?.base.type === 'Npc' && entity.map === activeAuthorityMap(this.bindingMap)
  }).sort(([a], [b]) => a.localeCompare(b)).map(([id, off]) => ({ id, off })) }
  dispose() { if (this.disposed) return; this.engine.dispose(); this.disposed = true; this.heartbeats = []; this.bindings.clear(); this.objects.clear(); this.fixedObjects.clear(); this.generatedObjects.clear(); this.enabledHeartbeatScripts.clear() }
}
