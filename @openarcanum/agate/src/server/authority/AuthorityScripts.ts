import { createHash, randomInt } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import ScriptEngine, { type PreparedScriptTransaction, type ScriptSnapshot } from '../../shared/scripting/ScriptEngine'
import NodeScriptLoader from '../../shared/scripting/NodeScriptLoader'
import type { ScriptHost, ScriptObject, ScriptPresentation, ScriptResolver, ScriptInvocation, ScriptTravelWrite, ScriptObjectWrite, PreparedHostWrites } from '../../shared/scripting/ScriptApi'
import { record, integer, exactKeys, type AuthorityMap, type AuthorityEntity, type OwnWrite, type Transaction } from './AuthorityTypes'
import { prepareOwnWrites } from './InventoryOwnership'
import { sameAuthorityWorld, activeAuthorityMap } from './AuthorityWorldScope'

interface Binding { scriptId: string | null; flags: number; counters: number[] }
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
  private tickFailure: Error | null = null
  private readonly restores = new WeakMap<PreparedAuthorityRestore, { status: 'prepared' | 'restored' | 'rolled-back'; metadata: PreparedAuthorityMetadata }>()
  private constructor(map: AuthorityMap, player: AuthorityEntity, resolver: ScriptResolver,
    symbols: ConstructorParameters<typeof ScriptEngine>[0]['symbols'], effects: (effect: ScriptPresentation) => void, initialFlags?: ConstructorParameters<typeof ScriptEngine>[0]['initialFlags'], prepareTeleports?: ScriptHost['prepareTeleports'],
    dialogueServices: Pick<ScriptHost, 'party' | 'prepareDialogues' | 'finalizeDraft' | 'items' | 'currency'> & { itemObject?: (id: string, draft?: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft) => ScriptObject | null } = {}) {
    for (const entity of map.entityManager.entities.values()) if (entity.sourcePath) this.objects.set(entity.sourcePath, entity)
    this.objects.set(player.id, player)
    this.bindingMap = map
    const host: ScriptHost = {
      ...(prepareTeleports ? { prepareTeleports } : {}),
      ...dialogueServices,
      getObject: (id, draft) => {
        const item = dialogueServices.itemObject?.(id, draft)
        if (item) return item
        const entity = this.objects.get(id)
        if (!entity || !sameAuthorityWorld(map, entity.map)) return null
        const value: ScriptObject = { id, ...(entity.map.id ? { mapId: entity.map.id } : {}), type: entity.base.type, prototype: entity.base.prototype,
          location: [entity.base.location.x, entity.base.location.y] }
        return value
      },
      isOff: id => { const entity = this.objects.get(id); return !!entity && (entity.scriptOff ?? entity.base.flags.has('Off')) },
      prepareObjectWrites: writes => prepareOwnWrites(writes.map(write => {
        const entity = this.objects.get(write.targetId)
        // This milestone implements instance Off state for NPCs, without
        // pretending inventory/portal destruction or PC removal are supported.
        if (!entity || !sameAuthorityWorld(map, entity.map) || entity.base.type !== 'Npc' || entity.base.flags.has('Destroyed')) throw new Error(`Unsupported script Off target: ${write.targetId}`)
        return [entity, 'scriptOff', write.off]
      })),
      emitPresentation: (effect, recipientId) => {
        if (recipientId === undefined || recipientId === null || recipientId === player.id) effects(effect)
      },
    }
    this.engine = new ScriptEngine({ host, resolver, symbols, initialFlags, seed: randomInt(1, 0x100000000) })
    this.contentIdentity = resolver.contentIdentity
  }
  static async load(options: { map: AuthorityMap; player: AuthorityEntity; dataPath: string; manifestPath?: string;
    initialFlags?: ConstructorParameters<typeof ScriptEngine>[0]['initialFlags']; bindings: unknown; descriptor: unknown; effects(effect: ScriptPresentation): void; prepareTeleports?: ScriptHost['prepareTeleports'];
    party?: ScriptHost['party']; prepareDialogues?: ScriptHost['prepareDialogues']; finalizeDraft?: ScriptHost['finalizeDraft'];
    items?: ScriptHost['items']; currency?: ScriptHost['currency']; itemObject?: (id: string, draft?: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft) => ScriptObject | null }): Promise<AuthorityScripts> {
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
        ...(options.items ? { items: options.items } : {}), ...(options.currency ? { currency: options.currency } : {}), ...(options.itemObject ? { itemObject: options.itemObject } : {}) })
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
  prepareRestore(value: unknown, restoreObject?: (id: string) => ScriptObject | null): PreparedAuthorityRestore {
    if (!exactKeys(value, ['version', 'engine', 'heartbeats', 'rng', 'aiPermissions']) || value.version !== 2 || !record(value.aiPermissions) ||
      Object.keys(value.aiPermissions).sort().join('\n') !== Object.keys(this.aiPermissions).sort().join('\n') || Object.values(value.aiPermissions).some(permission => !exactKeys(permission, ['scriptId', 'allowed']) || typeof permission.scriptId !== 'string' || !this.enabledHeartbeatScripts.has(permission.scriptId) || typeof permission.allowed !== 'boolean') || !Array.isArray(value.heartbeats) || !integer(value.rng) || value.rng < 1 || value.rng > 0xffffffff || value.heartbeats.length !== this.heartbeats.length) throw new Error('Invalid script scheduler checkpoint')
    const expected = new Set(this.heartbeats.map(row => row.attachmentId)), seen = new Set<string>()
    for (const raw of value.heartbeats) {
      if (!record(raw) || typeof raw.objectId !== 'string' || typeof raw.attachmentId !== 'string' || !expected.has(raw.attachmentId) || seen.has(raw.attachmentId) ||
        !this.heartbeats.some(row => row.attachmentId === raw.attachmentId && row.objectId === raw.objectId) || !integer(raw.remainingMs) || raw.remainingMs < 0 || raw.remainingMs > 10000) throw new Error('Invalid heartbeat checkpoint')
      seen.add(raw.attachmentId)
    }
    const transaction = this.engine.prepareRestore(value.engine, restoreObject)
    try {
    // Validate every saved override, including equal-valued ones which do not
    // produce a host write. A false Portal override must not bypass the NPC-only
    // capability boundary merely because the live Portal is already not Off.
    for (const id of Object.keys(transaction.candidate.off)) {
      const entity = this.objects.get(id)
      if (!entity || entity.base.type !== 'Npc' || entity.base.flags.has('Destroyed')) throw new Error('Invalid script Off checkpoint target')
    }
    const actualAttachments = Object.keys(transaction.candidate.attachments).sort()
    const initialAttachments = [...this.bindings].flatMap(([id, entries]) => [...entries].filter(([, binding]) => binding.scriptId !== null).map(([slot]) => attachmentId(id, slot))).sort()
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
        if (JSON.stringify([previousHeartbeats, previousPermissions]) !== previousContents || JSON.stringify([heartbeats, aiPermissions]) !== nextContents) throw new Error('Script scheduler metadata contents changed')
        for (const field of fields) {
          const expected = after ? { value: field.next, writable: true, configurable: true, enumerable: field.descriptor?.enumerable ?? true } : field.descriptor
          if (!descriptorEquals(Object.getOwnPropertyDescriptor(field.object, field.key), expected) ||
            (field.object as Record<PropertyKey, unknown>)[field.key] !== (after ? field.next : field.previous)) throw new Error('Script scheduler metadata was superseded')
        }
      },
      apply: () => {
        if (applied || finished) throw new Error('Script scheduler metadata transaction was already used')
        metadata.preflight(false); writes.apply(); applied = true
      },
      rollback: () => {
        if (applied) { metadata.preflight(true); writes.rollback(); applied = false }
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
  publicObjects() { return [...this.engine.objects()].filter(([id]) => this.objects.get(id)?.map === activeAuthorityMap(this.bindingMap)).sort(([a], [b]) => a.localeCompare(b)).map(([id, off]) => ({ id, off })) }
  dispose() { this.engine.dispose(); this.heartbeats = []; this.bindings.clear(); this.objects.clear(); this.enabledHeartbeatScripts.clear() }
}
