// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readScriptEyeCandyCatalog,
  readScriptEyeCandyEvent,
  readScriptEyeCandyState,
  readSpellEyeCandyCatalog,
  readSpellEyeCandyEvent,
  readSpellEyeCandyState,
  readEyeCandyPlaybackAction,
  readEyeCandyPlaybackState,
  readEyeCandyRemovalEvent,
  type EyeCandyNamespace,
  type EyeCandyPlaybackAction,
  type ScriptEyeCandyCatalog,
  type ScriptEyeCandyDefinition,
  type ScriptEyeCandyEvent,
  type ScriptEyeCandyLayer,
  type SourceEyeCandyScale,
} from '../shared/render/ScriptEyeCandy'
import type { LoadedScriptEyeCandyLayer, ScriptEyeCandyFrame } from './ClientScriptEyeCandyResources'

export interface ScriptEyeCandyPose {
  readonly x: number
  readonly y: number
  readonly depth: number
  readonly scale: number
  readonly visible: boolean
}
export interface ScriptEyeCandyActorBinding {
  /** Actual local allocation identity, separate from the public incarnation. */
  readonly allocation: object
  isCurrent(): boolean
  pose(): ScriptEyeCandyPose
}
export interface ScriptEyeCandyDrawable {
  update(
    frame: ScriptEyeCandyFrame,
    pose: ScriptEyeCandyPose,
    scalePercent: 50 | 100,
    sourceScale?: SourceEyeCandyScale,
    blend?: 'add' | 'normal',
  ): void
  destroy(): void
}
export interface ClientScriptEyeCandyHost {
  readonly epoch: number
  readonly mapId: string
  readonly mapEpoch?: number
  isCurrent(): boolean
  actor(id: string, incarnation: string): ScriptEyeCandyActorBinding | null
  load(
    definition: ScriptEyeCandyDefinition,
    layer: ScriptEyeCandyLayer,
    rotation: number,
    signal: AbortSignal,
  ): Promise<LoadedScriptEyeCandyLayer>
  /** Native global group order: all back overlays precede all fore overlays.
   * Within an actor, native iteration draws slots6 down to0. */
  create(kind: 'fore' | 'back', slot: number): ScriptEyeCandyDrawable
  fault(error: unknown): void
}
interface Slot {
  effect: Effect
  readonly index: number
  readonly definition: ScriptEyeCandyLayer
  readonly abort: AbortController
  retired: boolean
  resource: LoadedScriptEyeCandyLayer | null
  drawable: ScriptEyeCandyDrawable | null
}
interface Effect {
  readonly event: ScriptEyeCandyEvent
  readonly definition: ScriptEyeCandyDefinition
  readonly actor: ScriptEyeCandyActorBinding
  readonly abort: AbortController
  readonly slots: Slot[]
  retired: boolean
  publishing: boolean
  frame: number
}
interface ActorSlots {
  fore: (Effect | null)[]
  back: (Effect | null)[]
}
export class ClientScriptEyeCandyError extends Error {
  readonly code = 'UNSUPPORTED_SCRIPT_EYE_CANDY'
  constructor(detail: string) {
    super(`Script EyeCandy: ${detail}`)
    this.name = 'ClientScriptEyeCandyError'
  }
}
const fail = (detail: string): never => {
  throw new ClientScriptEyeCandyError(detail)
}
const clock = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

/** Transient source-goal presentation, never authoritative actor fields. The
 * authority supplies the pause-gated Animation clock. A new join intentionally
 * receives no old effects. Async resources do not change slot allocation order
 * or extend the source N*floor(1000/fps) lifetime. */
export default class ClientEyeCandyPlayback {
  private readonly readCatalog: typeof readScriptEyeCandyCatalog
  private readonly readState: typeof readScriptEyeCandyState
  private readonly readEvent: typeof readScriptEyeCandyEvent
  private host: ClientScriptEyeCandyHost | null
  private catalog: ScriptEyeCandyCatalog | null = null
  private catalogFingerprint = ''
  private readonly catalogs = new Map<EyeCandyNamespace, ScriptEyeCandyCatalog | null>()
  private readonly catalogFingerprints = new Map<EyeCandyNamespace, string>()
  private revision = -1
  private animationMs = 0
  private sequence = 0
  private lastEvent = ''
  private actors = new Map<string, string>()
  private slots = new Map<string, ActorSlots>()
  private pending: EyeCandyPlaybackAction[] = []
  private effects = new Set<Effect>()
  private jobs = new Set<Promise<void>>()
  private disposed = false
  private failure: string | null = null
  readonly epoch: number
  readonly mapId: string
  readonly mapEpoch?: number

  constructor(
    host: ClientScriptEyeCandyHost,
    private readonly namespace: 'script' | 'spell' | 'shared',
  ) {
    if (namespace !== 'script' && namespace !== 'spell' && namespace !== 'shared')
      fail('explicit presentation namespace required')
    this.readCatalog = namespace === 'spell' ? readSpellEyeCandyCatalog : readScriptEyeCandyCatalog
    this.readState = namespace === 'spell' ? readSpellEyeCandyState : readScriptEyeCandyState
    this.readEvent = namespace === 'spell' ? readSpellEyeCandyEvent : readScriptEyeCandyEvent
    if (
      !clock(host.epoch) ||
      !host.epoch ||
      typeof host.mapId !== 'string' ||
      !host.mapId ||
      (host.mapEpoch !== undefined && (!clock(host.mapEpoch) || !host.mapEpoch)) ||
      !['isCurrent', 'actor', 'load', 'create', 'fault'].every(
        key => typeof host[key as keyof ClientScriptEyeCandyHost] === 'function',
      )
    )
      fail('live context required')
    this.epoch = host.epoch
    this.mapId = host.mapId
    this.mapEpoch = host.mapEpoch
    this.host = {
      epoch: host.epoch,
      mapId: host.mapId,
      ...(host.mapEpoch === undefined ? {} : { mapEpoch: host.mapEpoch }),
      isCurrent: host.isCurrent.bind(host),
      actor: host.actor.bind(host),
      load: host.load.bind(host),
      create: host.create.bind(host),
      fault: host.fault.bind(host),
    }
  }
  private live(): boolean {
    if (this.disposed) return false
    if (!this.host?.isCurrent()) {
      this.dispose()
      return false
    }
    return true
  }
  synchronize(input: unknown, revision: number): void {
    const shared = this.namespace === 'shared' ? readEyeCandyPlaybackState(input) : null
    const state = shared ? (shared.script.catalog ? shared.script : shared.spell) : this.readState(input)
    if (!clock(revision)) fail('invalid snapshot revision')
    if (!this.live()) return
    if (revision < this.revision || state.animationMs < this.animationMs) fail('snapshot or Animation clock regressed')
    if (shared) {
      for (const scope of ['script', 'spell'] as const) {
        const value = shared[scope],
          previous = this.catalogs.get(scope),
          fingerprint = JSON.stringify(value.catalog)
        if (
          previous &&
          (value.catalog?.identity !== previous.identity || fingerprint !== this.catalogFingerprints.get(scope))
        )
          fail('catalog changed within the epoch')
        this.catalogs.set(scope, value.catalog)
        this.catalogFingerprints.set(scope, fingerprint)
      }
    } else {
      const fingerprint = JSON.stringify(state.catalog)
      if (
        this.catalog &&
        (state.catalog?.identity !== this.catalog.identity || fingerprint !== this.catalogFingerprint)
      )
        fail('catalog changed within the epoch')
      this.catalog = state.catalog ? this.readCatalog(state.catalog) : null
      this.catalogFingerprint = fingerprint
    }
    this.revision = revision
    this.animationMs = state.animationMs
    this.actors = new Map(state.actors.map(actor => [actor.id, actor.incarnation]))
    for (const effect of [...this.effects])
      if (this.actors.get(effect.event.actorId) !== effect.event.actorIncarnation) this.retire(effect)
    this.update()
  }
  accept(input: unknown): boolean {
    return this.admit(
      this.namespace === 'shared'
        ? readEyeCandyPlaybackAction(input)
        : { namespace: this.namespace as EyeCandyNamespace, event: this.readEvent(input) },
    )
  }
  acceptRemoval(input: unknown): boolean {
    return this.admit({ namespace: 'overlay', event: readEyeCandyRemovalEvent(input) })
  }
  private admit(admitted: EyeCandyPlaybackAction): boolean {
    const { event } = admitted
    if (!this.live() || event.epoch !== this.epoch || event.mapId !== this.mapId || event.mapEpoch !== this.mapEpoch)
      return false
    const fingerprint = JSON.stringify(admitted)
    if (event.sequence < this.sequence) return false
    if (event.sequence === this.sequence) {
      if (fingerprint !== this.lastEvent) fail('sequence reused with different contents')
      return false
    }
    if (this.pending.length >= 1000) fail('pending presentation limit exceeded')
    this.sequence = event.sequence
    this.lastEvent = fingerprint
    this.pending.push(admitted)
    this.update()
    return true
  }
  /** Called with the replicated Animation clock; it never samples wall time. */
  advance(animationMs: number): void {
    if (!clock(animationMs) || animationMs < this.animationMs) fail('Animation clock regressed')
    if (!this.live()) return
    this.animationMs = animationMs
    this.update()
  }
  private update(): void {
    if (!this.live()) return
    const host = this.host!
    for (const effect of [...this.effects])
      if (
        !effect.actor.isCurrent() ||
        this.actors.get(effect.event.actorId) !== effect.event.actorIncarnation ||
        this.animationMs - effect.event.beginAnimationMs >=
          effect.definition.frameCount * Math.floor(1000 / effect.definition.fps)
      )
        this.retire(effect)
    while (this.pending.length) {
      const pending = this.pending[0]!,
        event = pending.event
      if (
        event.revision > this.revision ||
        (pending.namespace === 'overlay' ? pending.event.animationMs : pending.event.beginAnimationMs) >
          this.animationMs
      )
        break
      if (pending.namespace === 'overlay') {
        if (this.actors.get(event.actorId) !== event.actorIncarnation) {
          this.pending.shift()
          continue
        }
        this.pending.shift()
        // Existing effects already passed their actual allocation lease check
        // above. An empty clear needs no artwork attachment or resource load.
        this.removeLayer(event.actorId, event.actorIncarnation, pending.event.kind, pending.event.index)
        continue
      }
      const play = pending.event
      const catalog =
        (this.namespace === 'shared' ? this.catalogs.get(pending.namespace) : this.catalog) ??
        fail('event catalog is absent from the admitted snapshot')
      if (play.catalogIdentity !== catalog.identity) fail('event catalog differs from the admitted snapshot')
      const definition =
        catalog.definitions.find(row => row.id === play.definitionId) ?? fail('event definition is absent')
      if (this.actors.get(event.actorId) !== event.actorIncarnation) {
        this.pending.shift()
        continue
      }
      const frame = Math.floor((this.animationMs - play.beginAnimationMs) / Math.floor(1000 / definition.fps))
      if (frame >= definition.frameCount) {
        this.pending.shift()
        continue
      }
      const actor = host.actor(event.actorId, event.actorIncarnation)
      if (this.host !== host || !this.live()) return
      if (this.pending[0] !== pending) continue
      if (!actor) break // Map/resource attachment has not published this actor yet.
      const actorCurrent = actor.allocation && actor.isCurrent()
      if (this.host !== host || !this.live()) return
      if (this.pending[0] !== pending) continue
      if (!actorCurrent) {
        this.pending.shift()
        continue
      }
      const key = event.actorId + '\x00' + event.actorIncarnation
      let slots = this.slots.get(key)
      if (!slots) {
        slots = { fore: Array(7).fill(null), back: Array(7).fill(null) }
        this.slots.set(key, slots)
      }
      const assigned = play.overlaySlots,
        fore = assigned?.fore ?? slots.fore.indexOf(null)
      this.pending.shift()
      if (fore < 0) continue // Native first-empty search never evicts an overlay.
      if (
        assigned &&
        (slots.fore[fore] !== null ||
          (definition.layers.length === 2) !== (assigned.back !== null) ||
          (assigned.back !== null && slots.back[assigned.back] !== null))
      )
        fail('authority overlay slot collision or layer mismatch')
      if (this.effects.size >= 512) fail('active presentation limit exceeded')
      const effect: Effect = {
        event: play,
        definition,
        actor,
        abort: new AbortController(),
        slots: [],
        retired: false,
        publishing: false,
        frame,
      }
      this.effects.add(effect)
      slots.fore[fore] = effect
      effect.slots.push({
        effect,
        index: fore,
        definition: definition.layers[0]!,
        abort: new AbortController(),
        retired: false,
        resource: null,
        drawable: null,
      })
      if (definition.layers.length === 2) {
        const back = assigned?.back ?? slots.back.indexOf(null)
        if (back >= 0) {
          slots.back[back] = effect
          effect.slots.push({
            effect,
            index: back,
            definition: definition.layers[1]!,
            abort: new AbortController(),
            retired: false,
            resource: null,
            drawable: null,
          })
        }
      }
      const job = this.prepare(effect)
      this.jobs.add(job)
      void job.then(
        () => this.jobs.delete(job),
        error => {
          this.jobs.delete(job)
          this.report(error)
        },
      )
    }
    for (const effect of [...this.effects]) {
      if (!this.live()) return
      if (!effect.actor.isCurrent() || this.actors.get(effect.event.actorId) !== effect.event.actorIncarnation) {
        this.retire(effect)
        continue
      }
      const frame = Math.floor(
        (this.animationMs - effect.event.beginAnimationMs) / Math.floor(1000 / effect.definition.fps),
      )
      if (frame >= effect.definition.frameCount) {
        this.retire(effect)
        continue
      }
      effect.frame = frame
      this.draw(effect)
    }
  }
  private wanted(effect: Effect): boolean {
    return (
      !effect.retired &&
      !effect.abort.signal.aborted &&
      this.live() &&
      effect.actor.isCurrent() &&
      this.actors.get(effect.event.actorId) === effect.event.actorIncarnation
    )
  }
  private slotWanted(slot: Slot): boolean {
    return (
      !slot.retired &&
      !slot.abort.signal.aborted &&
      this.wanted(slot.effect) &&
      this.slots.get(slot.effect.event.actorId + '\x00' + slot.effect.event.actorIncarnation)?.[slot.definition.kind][
        slot.index
      ] === slot.effect
    )
  }
  private async prepare(effect: Effect): Promise<void> {
    try {
      await Promise.all(
        effect.slots.map(async slot => {
          try {
            if (!this.slotWanted(slot)) return
            const loaded = await this.host!.load(
              effect.definition,
              slot.definition,
              effect.event.rotation,
              slot.abort.signal,
            )
            if (!loaded || typeof loaded.release !== 'function') fail('resource loader returned no lease')
            if (!this.slotWanted(slot)) {
              try {
                loaded.release()
              } catch (error) {
                throw new AggregateError([error], 'Script EyeCandy late-resource cleanup failed')
              }
              return
            }
            // Publish ownership before checks/callbacks so reentrant retirement
            // releases even a malformed or partially-created resource.
            slot.resource = loaded
            if (
              loaded.sourceHash !== slot.definition.sourceHash ||
              !Array.isArray(loaded.frames) ||
              loaded.frames.length !== effect.definition.frameCount ||
              loaded.frames.some(
                frame =>
                  !frame.texture ||
                  frame.texture.destroyed ||
                  frame.texture.source.destroyed ||
                  !Number.isSafeInteger(frame.width) ||
                  frame.width < 1 ||
                  !Number.isSafeInteger(frame.height) ||
                  frame.height < 1 ||
                  !frame.hotspot ||
                  frame.hotspot.length !== 2 ||
                  !frame.hotspot.every(Number.isFinite),
              )
            )
              fail('loaded animation differs')
            if (!this.wanted(effect)) {
              this.retire(effect)
              return
            }
            this.publishPrepared(effect)
          } catch (error) {
            if (!slot.retired || error instanceof AggregateError) throw error
          }
        }),
      )
      // Native begin installs fore/back in one callback. Keep asynchronous
      // supplier preparation invisible, then publish all allocated layers in
      // this one JS turn so a slow background never exposes a partial pair.
      this.publishPrepared(effect)
    } catch (error) {
      const current = !effect.retired && !effect.abort.signal.aborted && this.live()
      try {
        this.retire(effect)
      } catch (cleanup) {
        error = new AggregateError([error, cleanup], 'Script EyeCandy preparation and cleanup failed')
      }
      if (current || error instanceof AggregateError) this.report(error)
    } finally {
      if (!this.wanted(effect)) this.retire(effect)
    }
  }
  private publishPrepared(effect: Effect): void {
    if (effect.publishing || !this.wanted(effect) || effect.slots.some(slot => !slot.retired && !slot.resource)) return
    effect.publishing = true
    let created = false
    try {
      for (const slot of effect.slots) {
        if (slot.retired || slot.drawable) continue
        if (!this.wanted(effect)) {
          this.retire(effect)
          return
        }
        const drawable = this.host!.create(slot.definition.kind, slot.index)
        // create may synchronously retire the map. Do not resurrect its slot.
        if (!this.slotWanted(slot)) {
          drawable.destroy()
          if (!this.wanted(effect)) this.retire(effect)
          continue
        }
        slot.drawable = drawable
        created = true
      }
      if (created) this.draw(effect)
    } finally {
      effect.publishing = false
    }
  }
  private draw(effect: Effect): void {
    if (!this.wanted(effect)) return
    const pose = effect.actor.pose()
    if (
      ![pose.x, pose.y, pose.depth, pose.scale].every(Number.isFinite) ||
      pose.scale <= 0 ||
      typeof pose.visible !== 'boolean'
    )
      fail('unsupported actor presentation')
    for (const slot of effect.slots) {
      if (!this.wanted(effect)) return
      if (this.slotWanted(slot) && slot.drawable && slot.resource) {
        if (effect.definition.blend === 'add')
          slot.drawable.update(slot.resource.frames[effect.frame]!, pose, effect.definition.scalePercent)
        else
          slot.drawable.update(
            slot.resource.frames[effect.frame]!,
            pose,
            effect.definition.scalePercent,
            undefined,
            'normal',
          )
      }
    }
  }
  private report(error: unknown): void {
    this.failure = error instanceof Error ? error.message : 'presentation failed'
    try {
      this.host?.fault(error)
    } catch (fault) {
      this.failure += '; error observer failed: ' + (fault instanceof Error ? fault.message : 'unknown error')
    }
  }
  private retire(effect: Effect): void {
    if (effect.retired) return
    effect.retired = true
    effect.abort.abort()
    this.effects.delete(effect)
    const key = effect.event.actorId + '\x00' + effect.event.actorIncarnation,
      slots = this.slots.get(key)
    if (slots) {
      for (const kind of ['fore', 'back'] as const)
        for (let i = 0; i < 7; i++) if (slots[kind][i] === effect) slots[kind][i] = null
      if (!slots.fore.some(Boolean) && !slots.back.some(Boolean)) this.slots.delete(key)
    }
    const failures: unknown[] = []
    for (const slot of effect.slots) {
      try {
        this.retireSlot(slot)
      } catch (error) {
        failures.push(error)
      }
    }
    if (failures.length) throw new AggregateError(failures, 'Script EyeCandy retirement failed')
  }
  private retireSlot(slot: Slot): void {
    if (slot.retired) return
    slot.retired = true
    slot.abort.abort()
    const drawable = slot.drawable,
      resource = slot.resource
    slot.drawable = null
    slot.resource = null
    const failures: unknown[] = []
    try {
      drawable?.destroy()
    } catch (error) {
      failures.push(error)
    }
    try {
      resource?.release()
    } catch (error) {
      failures.push(error)
    }
    if (failures.length) throw new AggregateError(failures, 'Script EyeCandy layer retirement failed')
  }
  private removeLayer(actorId: string, incarnation: string, kind: 6 | 7, index: number): void {
    const key = actorId + '\x00' + incarnation,
      slots = this.slots.get(key),
      lane = kind === 6 ? 'fore' : 'back',
      effect = slots?.[lane][index]
    if (!slots || !effect) return
    const slot =
      effect.slots.find(row => !row.retired && row.definition.kind === lane && row.index === index) ??
      fail('overlay slot owner is inconsistent')
    slots[lane][index] = null
    const failures: unknown[] = []
    try {
      this.retireSlot(slot)
    } catch (error) {
      failures.push(error)
    }
    try {
      if (effect.slots.every(row => row.retired)) this.retire(effect)
      else this.publishPrepared(effect)
    } catch (error) {
      failures.push(error)
    }
    if (!slots.fore.some(Boolean) && !slots.back.some(Boolean)) this.slots.delete(key)
    if (failures.length) throw new AggregateError(failures, 'Script EyeCandy scalar removal failed')
  }
  /** Diagnostic/test boundary only; never advances the Animation clock. */
  async settled(): Promise<void> {
    await Promise.all([...this.jobs])
  }
  snapshot() {
    return Object.freeze({
      epoch: this.epoch,
      mapId: this.mapId,
      mapEpoch: this.mapEpoch,
      disposed: this.disposed,
      animationMs: this.animationMs,
      sequence: this.sequence,
      pending: this.pending.length,
      error: this.failure,
      effects: Object.freeze(
        [...this.effects].map(effect =>
          Object.freeze({
            id: effect.event.effectId,
            actorId: effect.event.actorId,
            frame: effect.frame,
            slots: Object.freeze(
              effect.slots
                .filter(slot => !slot.retired)
                .map(slot => Object.freeze({ kind: slot.definition.kind, index: slot.index, ready: !!slot.drawable })),
            ),
          }),
        ),
      ),
    })
  }
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    const effects = [...this.effects]
    this.pending = []
    this.actors.clear()
    this.catalog = null
    this.catalogFingerprint = ''
    this.catalogs.clear()
    this.catalogFingerprints.clear()
    this.host = null
    const failures: unknown[] = []
    for (const effect of effects)
      try {
        this.retire(effect)
      } catch (error) {
        failures.push(error)
      }
    this.slots.clear()
    if (failures.length) throw new AggregateError(failures, 'Script EyeCandy disposal failed')
  }
}
