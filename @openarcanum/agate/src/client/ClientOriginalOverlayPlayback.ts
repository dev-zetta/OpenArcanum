// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readSpellEyeCandyState,
  type ScriptEyeCandyDefinition,
  type ScriptEyeCandyLayer,
} from '../shared/render/ScriptEyeCandy'
import {
  isOriginalOverlayPresentationMap,
  readOriginalOverlayPresentation,
  type OriginalOverlayPresentationLane,
} from '../shared/render/OriginalOverlayPresentation'
import type { LoadedScriptEyeCandyLayer } from './ClientScriptEyeCandyResources'
import type {
  ClientScriptEyeCandyHost,
  ScriptEyeCandyActorBinding,
  ScriptEyeCandyDrawable,
} from './ClientEyeCandyPlayback'

interface Lane {
  readonly key: string
  readonly identity: string
  readonly actor: ScriptEyeCandyActorBinding
  readonly definition: ScriptEyeCandyDefinition
  readonly layer: ScriptEyeCandyLayer
  readonly abort: AbortController
  data: OriginalOverlayPresentationLane
  resource: LoadedScriptEyeCandyLayer | null
  drawable: ScriptEyeCandyDrawable | null
  retired: boolean
}
function fail(detail: string): never {
  throw new Error('Original overlay playback: ' + detail)
}

/** Source words are the frame/slot authority. In particular, two native goal
 * continuations may advance a reused slot and paired layers may differ. This
 * controller does not derive their frame or expiry from a transient's age. */
export default class ClientOriginalOverlayPlayback {
  readonly epoch: number
  readonly mapId: string
  readonly mapEpoch?: number
  #host: ClientScriptEyeCandyHost | null
  #revision = -1
  #animationMs = -1
  #sequence = -1
  #generation = 0
  #catalog = ''
  #lastImage = ''
  #lanes = new Map<string, Lane>()
  #jobs = new Set<Promise<void>>()
  #disposed = false
  #failure: string | null = null
  #publishing = false
  #publicationPending = false
  #updating = false
  #failedPlays = new Set<string>()
  constructor(host: ClientScriptEyeCandyHost) {
    if (
      !Number.isSafeInteger(host.epoch) ||
      host.epoch < 1 ||
      !isOriginalOverlayPresentationMap(host.mapId) ||
      (host.mapEpoch !== undefined && (!Number.isSafeInteger(host.mapEpoch) || host.mapEpoch < 1)) ||
      !['isCurrent', 'actor', 'load', 'create', 'fault'].every(
        key => typeof host[key as keyof ClientScriptEyeCandyHost] === 'function',
      )
    )
      fail('live selected source context required')
    this.epoch = host.epoch
    this.mapId = host.mapId
    this.mapEpoch = host.mapEpoch
    this.#host = {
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
  #live(): boolean {
    const host = this.#host
    if (this.#disposed || !host) return false
    const current = host.isCurrent()
    if (this.#disposed || this.#host !== host) return false
    if (!current) {
      this.dispose()
      return false
    }
    return true
  }
  /** Install only after the new epoch's catalog and actual actor bindings have
   * attached. Repeated images reuse resources and drawables; clears are final. */
  synchronize(input: unknown, admittedSpellState: unknown, revision: number): boolean {
    const state = readOriginalOverlayPresentation(input),
      admitted = readSpellEyeCandyState(admittedSpellState)
    if (!Number.isSafeInteger(revision) || revision < 0) fail('invalid snapshot revision')
    if (!this.#live() || state.epoch !== this.epoch || state.mapId !== this.mapId || state.mapEpoch !== this.mapEpoch)
      return false
    if (revision < this.#revision || state.animationMs < this.#animationMs || state.sequence < this.#sequence)
      fail('source timeline regressed')
    const catalog = admitted.catalog,
      fingerprint = JSON.stringify([catalog, state.damageCatalog])
    if (
      !catalog ||
      catalog.identity !== state.catalogIdentity ||
      admitted.animationMs !== state.animationMs ||
      (this.#catalog && this.#catalog !== fingerprint)
    )
      fail('source catalog/clock differs')
    const definition = catalog.definitions.find(row => row.id === 902)
    if (
      !definition ||
      definition.scalePercent !== 100 ||
      definition.layers.length !== 2 ||
      definition.layers[0]?.kind !== 'fore' ||
      definition.layers[1]?.kind !== 'back'
    )
      fail('selected source pair required')
    const actors = new Map(admitted.actors.map(row => [row.id, row.incarnation])),
      prepared: {
        key: string
        identity: string
        data: OriginalOverlayPresentationLane
        definition: ScriptEyeCandyDefinition
        layer: ScriptEyeCandyLayer
      }[] = []
    for (const data of state.lanes) {
      const selected =
        data.namespace === 'damage'
          ? (state.damageCatalog?.definitions.find(row => row.id === data.definitionId) ??
            fail('native damage definition absent'))
          : data.namespace === 'spell'
            ? (catalog.definitions.find(row => row.id === data.definitionId) ?? fail('native spell definition absent'))
            : definition
      if (actors.get(data.actorId) !== data.actorIncarnation || data.frame >= selected.frameCount)
        fail('source actor/frame absent from admitted snapshot')
      const layer = selected.layers.find(row => row.kind === data.kind) ?? fail('source layer absent')
      const key = data.actorId + '\x00' + data.actorIncarnation + '\x00' + data.kind + '\x00' + data.index
      const identity = JSON.stringify([
        data.effectId,
        data.playSequence,
        data.beginAnimationMs,
        data.rotation,
        data.sourceScale,
        data.namespace,
        data.definitionId,
        data.playFlags,
        selected.identity,
      ])
      const previous = this.#lanes.get(key)
      if (previous?.data.effectId === data.effectId && previous.data.playFlags !== data.playFlags)
        fail('committed source play direction changed')
      if (
        previous?.identity === identity &&
        (data.playFlags === 1 ? data.frame > previous.data.frame : data.frame < previous.data.frame)
      )
        fail('committed source frame regressed')
      prepared.push({ key, identity, data, layer, definition: selected })
    }
    const image = JSON.stringify([
      catalog,
      state.damageCatalog,
      [...admitted.actors].sort((a, b) => a.id.localeCompare(b.id)),
      [...prepared].sort((a, b) => a.key.localeCompare(b.key)).map(row => row.data),
    ])
    if (
      revision === this.#revision &&
      state.animationMs === this.#animationMs &&
      state.sequence === this.#sequence &&
      this.#lastImage !== image
    )
      fail('source timeline tuple reused with a different image')
    const generation = ++this.#generation
    this.#revision = revision
    this.#animationMs = state.animationMs
    this.#sequence = state.sequence
    this.#catalog = fingerprint
    this.#lastImage = image
    const visiblePlays = new Set(
      prepared.map(row => row.data.actorId + '\x00' + row.data.actorIncarnation + '\x00' + row.data.effectId),
    )
    for (const key of this.#failedPlays) if (!visiblePlays.has(key)) this.#failedPlays.delete(key)
    const wanted = new Map(prepared.map(row => [row.key, row]))
    for (const [key, lane] of this.#lanes) {
      if (wanted.get(key)?.identity !== lane.identity || !lane.actor.isCurrent()) this.#retire(lane)
      if (this.#generation !== generation || !this.#live()) return false
    }
    // Native groups draw background before foreground; within an actor slots
    // are submitted descending. Resource completion never chooses ownership.
    prepared.sort(
      (a, b) =>
        (a.data.kind === b.data.kind ? 0 : a.data.kind === 'back' ? -1 : 1) ||
        a.data.actorId.localeCompare(b.data.actorId) ||
        b.data.index - a.data.index,
    )
    for (const row of prepared) {
      if (!this.#live() || this.#generation !== generation) return false
      if (this.#failedPlays.has(row.data.actorId + '\x00' + row.data.actorIncarnation + '\x00' + row.data.effectId))
        continue
      const previous = this.#lanes.get(row.key)
      if (previous) {
        previous.data = row.data
        continue
      }
      const host = this.#host!,
        actor = host.actor(row.data.actorId, row.data.actorIncarnation)
      if (this.#host !== host || !this.#live() || this.#generation !== generation) return false
      const actorCurrent = actor && actor.allocation && actor.isCurrent()
      if (this.#generation !== generation || !this.#live()) return false
      if (!actor || !actorCurrent) continue
      const lane: Lane = {
        key: row.key,
        identity: row.identity,
        actor,
        definition: row.definition,
        layer: row.layer,
        abort: new AbortController(),
        data: row.data,
        resource: null,
        drawable: null,
        retired: false,
      }
      this.#lanes.set(row.key, lane)
      const job = this.#prepare(lane)
      this.#jobs.add(job)
      void job.then(
        () => this.#jobs.delete(job),
        error => {
          this.#jobs.delete(job)
          this.#report(error)
        },
      )
    }
    this.#publishReady()
    this.update()
    return true
  }
  #wanted(lane: Lane): boolean {
    if (lane.retired || lane.abort.signal.aborted || !this.#live() || this.#lanes.get(lane.key) !== lane) return false
    const host = this.#host,
      current = lane.actor.isCurrent()
    return (
      !!current &&
      !this.#disposed &&
      this.#host === host &&
      !lane.retired &&
      !lane.abort.signal.aborted &&
      this.#lanes.get(lane.key) === lane
    )
  }
  async #prepare(lane: Lane): Promise<void> {
    let unclaimed: LoadedScriptEyeCandyLayer | null = null
    try {
      if (!this.#wanted(lane)) return
      const resource = await this.#host!.load(lane.definition, lane.layer, lane.data.rotation, lane.abort.signal)
      if (!resource || typeof resource.release !== 'function') fail('loader returned no resource lease')
      unclaimed = resource
      if (!this.#wanted(lane)) {
        unclaimed = null
        resource.release()
        return
      }
      lane.resource = resource
      unclaimed = null
      if (
        resource.sourceHash !== lane.layer.sourceHash ||
        !Array.isArray(resource.frames) ||
        resource.frames.length !== lane.definition.frameCount ||
        resource.frames.some(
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
        fail('loaded source frames differ')
      if (!this.#wanted(lane)) {
        this.#retire(lane)
        return
      }
      this.#publishReady()
    } catch (error) {
      if (unclaimed) {
        const resource = unclaimed
        unclaimed = null
        try {
          resource.release()
        } catch (cleanup) {
          error = new AggregateError([error, cleanup], 'Source overlay unclaimed lease cleanup failed')
        }
      }
      const current = !this.#disposed && !lane.retired && this.#lanes.get(lane.key) === lane
      const errors: unknown[] = []
      if (current) {
        this.#failedPlays.add(lane.data.actorId + '\x00' + lane.data.actorIncarnation + '\x00' + lane.data.effectId)
        for (const sibling of [...this.#lanes.values()])
          if (
            sibling.data.actorId === lane.data.actorId &&
            sibling.data.actorIncarnation === lane.data.actorIncarnation &&
            sibling.data.effectId === lane.data.effectId
          ) {
            try {
              this.#retire(sibling)
            } catch (cleanup) {
              errors.push(cleanup)
            }
          }
      } else
        try {
          this.#retire(lane)
        } catch (cleanup) {
          errors.push(cleanup)
        }
      if (errors.length) error = new AggregateError([error, ...errors], 'Source overlay preparation and cleanup failed')
      if (current || error instanceof AggregateError) this.#report(error)
    }
  }
  #publishReady(): void {
    if (this.#publishing) {
      this.#publicationPending = true
      return
    }
    this.#publishing = true
    let passes = 0
    try {
      do {
        this.#publicationPending = false
        if (++passes > 32) fail('reentrant source publication limit exceeded')
        const groups = new Map<string, Lane[]>()
        for (const lane of this.#lanes.values()) {
          const key = lane.data.actorId + '\x00' + lane.data.actorIncarnation + '\x00' + lane.data.effectId
          const rows = groups.get(key) ?? []
          rows.push(lane)
          groups.set(key, rows)
        }
        for (const rows of groups.values()) {
          const generation = this.#generation
          const incomplete = rows.some(lane => !lane.resource || !this.#wanted(lane))
          if (this.#generation !== generation) {
            this.#publicationPending = true
            break
          }
          if (incomplete) continue
          for (const lane of rows) {
            if (lane.drawable || !this.#wanted(lane)) continue
            const drawable = this.#host!.create(lane.data.kind, lane.data.index)
            if (!this.#wanted(lane)) {
              drawable.destroy()
              this.#retire(lane)
              continue
            }
            lane.drawable = drawable
            if (this.#generation !== generation) break
          }
          if (this.#generation !== generation) {
            this.#publicationPending = true
            break
          }
          for (const lane of rows) this.#draw(lane)
        }
      } while (this.#publicationPending && this.#live())
    } finally {
      this.#publishing = false
    }
  }
  #groupReady(lane: Lane): boolean {
    for (const sibling of this.#lanes.values())
      if (
        sibling.data.actorId === lane.data.actorId &&
        sibling.data.actorIncarnation === lane.data.actorIncarnation &&
        sibling.data.effectId === lane.data.effectId &&
        (sibling.retired || !sibling.resource || !sibling.drawable)
      )
        return false
    return true
  }
  #draw(lane: Lane): void {
    if (!this.#wanted(lane) || !lane.resource || !lane.drawable || !this.#groupReady(lane)) return
    const generation = this.#generation
    const pose = lane.actor.pose()
    if (
      ![pose.x, pose.y, pose.depth, pose.scale].every(Number.isFinite) ||
      pose.scale <= 0 ||
      typeof pose.visible !== 'boolean'
    )
      fail('unsupported source actor pose')
    if (this.#wanted(lane) && this.#generation === generation && this.#groupReady(lane)) {
      if (lane.data.namespace === 'damage')
        lane.drawable.update(
          lane.resource.frames[lane.data.frame]!,
          pose,
          100,
          lane.data.sourceScale,
          lane.definition.blend,
        )
      else lane.drawable.update(lane.resource.frames[lane.data.frame]!, pose, 100, lane.data.sourceScale)
    }
  }
  update(): void {
    if (this.#updating || !this.#live()) return
    this.#updating = true
    try {
      for (const lane of [...this.#lanes.values()]) {
        if (!lane.actor.isCurrent()) this.#retire(lane)
        else this.#draw(lane)
      }
    } finally {
      this.#updating = false
    }
  }
  #retire(lane: Lane): void {
    if (lane.retired) return
    lane.retired = true
    if (this.#lanes.get(lane.key) === lane) this.#lanes.delete(lane.key)
    const drawable = lane.drawable,
      resource = lane.resource
    lane.drawable = null
    lane.resource = null
    const errors: unknown[] = []
    try {
      lane.abort.abort()
    } catch (error) {
      errors.push(error)
    }
    try {
      drawable?.destroy()
    } catch (error) {
      errors.push(error)
    }
    try {
      resource?.release()
    } catch (error) {
      errors.push(error)
    }
    if (errors.length) throw new AggregateError(errors, 'Source overlay cleanup failed')
  }
  #report(error: unknown): void {
    this.#failure = error instanceof Error ? error.message : 'source presentation failed'
    try {
      this.#host?.fault(error)
    } catch (observer) {
      this.#failure += '; error observer failed: ' + (observer instanceof Error ? observer.message : 'unknown error')
    }
  }
  async settled(): Promise<void> {
    while (this.#jobs.size) await Promise.all([...this.#jobs])
  }
  snapshot() {
    return Object.freeze({
      epoch: this.epoch,
      mapId: this.mapId,
      mapEpoch: this.mapEpoch,
      animationMs: this.#animationMs,
      sequence: this.#sequence,
      disposed: this.#disposed,
      error: this.#failure,
      lanes: Object.freeze(
        [...this.#lanes.values()].map(lane =>
          Object.freeze({
            actorId: lane.data.actorId,
            kind: lane.data.kind,
            index: lane.data.index,
            effectId: lane.data.effectId,
            frame: lane.data.frame,
            ready: !!lane.drawable,
          }),
        ),
      ),
    })
  }
  dispose(): void {
    if (this.#disposed) return
    this.#disposed = true
    this.#generation++
    const errors: unknown[] = []
    for (const lane of [...this.#lanes.values()])
      try {
        this.#retire(lane)
      } catch (error) {
        errors.push(error)
      }
    this.#host = null
    this.#catalog = ''
    this.#lastImage = ''
    this.#failedPlays.clear()
    if (errors.length) throw new AggregateError(errors, 'Source overlay disposal failed')
  }
}
