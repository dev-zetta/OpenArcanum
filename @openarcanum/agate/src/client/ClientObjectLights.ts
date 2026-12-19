// SPDX-License-Identifier: GPL-3.0-or-later
import type { Texture } from 'pixi.js'
import type Light from './Light'
import type LightLayer from './LightLayer'
import {
  readLightProjection,
  type LightProjection,
  type LightProjectionEmitter,
  type LightProjectionResource,
} from '../shared/render/LightProjection'

export interface LoadedObjectLightResource {
  readonly texture: Texture
  readonly hotspot: readonly [number, number]
  /** The loader verifies these from the admitted asset supplier/manifest. */
  readonly sourceHash: string
  readonly atlasHash: string
  /** Releases the loader's temporary object/lease, never a shared ART sheet. */
  release(): void
}
export interface ClientObjectLightsHost {
  readonly layer: Pick<LightLayer, 'createLight' | 'setLightOrder' | 'destroyed'> &
    Partial<Pick<LightLayer, 'ambientPair' | 'setAmbientPair'>>
  readonly epoch: number
  readonly mapId: string
  /** Exact world, mapEpoch, authority incarnation and active layer identity. */
  isCurrent(): boolean
  loadResource(resource: LightProjectionResource, signal: AbortSignal): Promise<LoadedObjectLightResource>
}
interface Resource {
  readonly definition: LightProjectionResource
  readonly texture: Texture
  readonly hotspot: readonly [number, number]
  release: (() => void) | null
}
interface Emitter {
  readonly row: LightProjectionEmitter
  readonly light: Light
  readonly resource: Resource
}
interface Request {
  readonly frame: LightProjection
  readonly serial: number
  readonly abort: AbortController
  resolve(value: boolean): void
  reject(error: unknown): void
}
export class ClientObjectLightsError extends Error {
  readonly code = 'UNSUPPORTED_OBJECT_LIGHT_RENDERER'
  constructor(detail: string) {
    super(`Object light renderer: ${detail}`)
    this.name = 'ClientObjectLightsError'
  }
}
const fail = (detail: string): never => {
  throw new ClientObjectLightsError(detail)
}
function releaseResource(resource: Resource): void {
  const release = resource.release
  resource.release = null
  release?.()
}
function releaseAll(resources: Iterable<Resource>): unknown[] {
  const failures: unknown[] = []
  for (const resource of resources) {
    try {
      releaseResource(resource)
    } catch (error) {
      failures.push(error)
    }
  }
  return failures
}
function mask(row: LightProjectionEmitter) {
  return { location: row.location, offset: row.offset, rgb: row.rgb, enabled: row.enabled, dark: row.dark }
}

/** One active client-map projection. Authority owns node clocks, poses, native
 * flags and owner-field writes. This adapter owns only GPU masks and temporary
 * ART leases. At most one resource preparation runs; newer frames replace the
 * queued followup and supersede the in-flight result before it can publish. */
export default class ClientObjectLights {
  readonly epoch: number
  readonly mapId: string
  private layer: ClientObjectLightsHost['layer'] | null
  private isCurrent: (() => boolean) | null
  private loadResource: ClientObjectLightsHost['loadResource'] | null
  private emitters = new Map<string, Emitter>()
  private resources = new Map<string, Resource>()
  private serial = 0
  private ambientProfile: boolean | null = null
  private highestRevision = -1
  private highestFingerprint = ''
  private acceptedRevision: number | null = null
  private queued: Request | null = null
  private inFlight: Request | null = null
  private running = false
  private disposed = false
  private error: string | null = null

  constructor(host: ClientObjectLightsHost) {
    if (
      !Number.isSafeInteger(host.epoch) ||
      host.epoch < 1 ||
      typeof host.mapId !== 'string' ||
      !host.mapId ||
      !host.layer ||
      host.layer.destroyed ||
      typeof host.isCurrent !== 'function' ||
      typeof host.loadResource !== 'function'
    )
      fail('live context required')
    this.epoch = host.epoch
    this.mapId = host.mapId
    this.layer = host.layer
    // Capture trusted host methods/context at entry, not mutable options fields.
    this.isCurrent = host.isCurrent.bind(host)
    this.loadResource = host.loadResource.bind(host)
  }

  private current(): boolean {
    return !this.disposed && !!this.layer && !this.layer.destroyed && !!this.isCurrent?.()
  }
  private wanted(request: Request): boolean {
    if (request.serial !== this.serial || request.abort.signal.aborted || this.disposed) return false
    if (!this.current()) {
      this.dispose()
      return false
    }
    return true
  }

  async apply(input: unknown): Promise<boolean> {
    const frame = readLightProjection(input)
    if (this.disposed) return false
    if (!this.current()) {
      this.dispose()
      return false
    }
    if (frame.epoch !== this.epoch || frame.mapId !== this.mapId) return false
    const hasAmbient = frame.ambient !== undefined
    if (this.ambientProfile !== null && this.ambientProfile !== hasAmbient)
      return fail('ambient profile changed within its context')
    if (hasAmbient && (typeof this.layer?.setAmbientPair !== 'function' || !this.layer.ambientPair))
      return fail('dual ambient renderer required')
    const fingerprint = JSON.stringify(frame)
    if (frame.revision < this.highestRevision) return false
    if (frame.revision === this.highestRevision) {
      if (fingerprint !== this.highestFingerprint) return fail('revision was reused with different contents')
      return false
    }
    this.ambientProfile = hasAmbient
    this.highestRevision = frame.revision
    this.highestFingerprint = fingerprint
    const serial = ++this.serial
    this.inFlight?.abort.abort()
    if (this.queued) {
      this.queued.abort.abort()
      this.queued.resolve(false)
    }
    const result = new Promise<boolean>((resolve, reject) => {
      this.queued = { frame, serial, abort: new AbortController(), resolve, reject }
    })
    if (!this.running) {
      this.running = true
      void this.drain()
    }
    return result
  }

  private async drain(): Promise<void> {
    try {
      while (this.queued && !this.disposed) {
        const request = this.queued
        this.queued = null
        this.inFlight = request
        try {
          request.resolve(await this.prepareAndCommit(request))
        } catch (error) {
          if (request.serial !== this.serial && !(error instanceof AggregateError)) request.resolve(false)
          else {
            this.error = error instanceof Error ? error.message : 'light projection failed'
            request.reject(error)
          }
        } finally {
          if (this.inFlight === request) this.inFlight = null
        }
      }
    } finally {
      this.running = false
    }
  }

  private async captureResource(definition: LightProjectionResource, request: Request): Promise<Resource> {
    const load = this.loadResource ?? fail('resource loader retired')
    const loaded = await load(definition, request.abort.signal)
    // Capture cleanup first, including malformed/mismatched successful loads.
    if (!loaded || typeof loaded.release !== 'function') return fail('resource loader must return an owned lease')
    const resource: Resource = {
      definition,
      texture: loaded.texture,
      hotspot: Object.freeze([loaded.hotspot?.[0], loaded.hotspot?.[1]]) as readonly [number, number],
      release: loaded.release.bind(loaded),
    }
    try {
      if (
        loaded.sourceHash !== definition.sourceHash ||
        loaded.atlasHash !== definition.atlasHash ||
        !resource.texture ||
        resource.texture.destroyed ||
        resource.texture.source.destroyed ||
        !resource.hotspot.every(Number.isFinite)
      )
        fail('loaded ART digest, texture or hotspot differs')
      return resource
    } catch (error) {
      try {
        releaseResource(resource)
      } catch (cleanup) {
        throw new AggregateError([error, cleanup], 'Object light resource intake and cleanup failed')
      }
      throw error
    }
  }

  private async prepareAndCommit(request: Request): Promise<boolean> {
    const fresh = new Map<string, Resource>(),
      desiredResources = new Map<string, Resource>()
    let committed = false,
      failed = false,
      failure: unknown
    try {
      for (const definition of request.frame.resources) {
        if (!this.wanted(request)) return false
        const existing = this.resources.get(definition.key)
        const resource = existing ?? (await this.captureResource(definition, request))
        if (!existing) fresh.set(definition.key, resource)
        desiredResources.set(definition.key, resource)
      }
      if (!this.wanted(request)) return false
      const layer = this.layer!,
        before = this.emitters,
        desired = new Map<string, Emitter>(),
        created: Light[] = []
      const beforeAmbient = request.frame.ambient ? layer.ambientPair! : undefined
      try {
        // Every operation completes in this JS turn. No light resource load or
        // independent animation tick can interleave this publication batch.
        for (const row of request.frame.emitters) {
          if (!this.wanted(request)) throw new Error('Object light projection superseded during commit')
          const resource = desiredResources.get(row.resource)!,
            previous = before.get(row.id)
          let light: Light
          if (previous) {
            light = previous.light
            light.update(mask(row), resource.texture, resource.hotspot)
          } else {
            light = layer.createLight(mask(row), resource.texture, resource.hotspot)
            created.push(light)
          }
          desired.set(row.id, { row, light, resource })
        }
        for (const [id, previous] of before) {
          if (!this.wanted(request)) throw new Error('Object light projection superseded during retirement')
          if (!desired.has(id)) previous.light.destroy()
        }
        layer.setLightOrder([...desired.values()].map(entry => entry.light))
        if (!this.wanted(request)) throw new Error('Object light projection superseded before ambient publication')
        if (request.frame.ambient) layer.setAmbientPair!(request.frame.ambient)
        if (!this.wanted(request)) throw new Error('Object light projection superseded before publication')
      } catch (error) {
        const failures: unknown[] = [error]
        for (const light of created) {
          try {
            light.destroy()
          } catch (cleanup) {
            failures.push(cleanup)
          }
        }
        if (this.current()) {
          // A failed backend retirement may require a replacement GPU handle;
          // only this adapter owns those handles. Restore the previous pixels
          // before any rendered frame, not a stale authority/entity allocation.
          for (const [id, previous] of before) {
            try {
              const light = previous.light.destroyed
                ? layer.createLight(mask(previous.row), previous.resource.texture, previous.resource.hotspot)
                : previous.light
              if (!previous.light.destroyed)
                light.update(mask(previous.row), previous.resource.texture, previous.resource.hotspot)
              before.set(id, { ...previous, light })
            } catch (cleanup) {
              failures.push(cleanup)
            }
          }
          try {
            layer.setLightOrder([...before.values()].map(entry => entry.light))
          } catch (cleanup) {
            failures.push(cleanup)
          }
          if (beforeAmbient) {
            try {
              layer.setAmbientPair!(beforeAmbient)
            } catch (cleanup) {
              failures.push(cleanup)
            }
          }
        } else {
          try {
            this.dispose()
          } catch (cleanup) {
            failures.push(cleanup)
          }
        }
        if (failures.length > 1) throw new AggregateError(failures, 'Object light batch and rollback failed')
        if (request.serial !== this.serial || this.disposed) return false
        throw error
      }
      const oldResources = this.resources
      this.emitters = desired
      this.resources = desiredResources
      this.acceptedRevision = request.frame.revision
      this.error = null
      committed = true
      const failures = releaseAll(
        [...oldResources].filter(([key]) => !desiredResources.has(key)).map(([, resource]) => resource),
      )
      if (failures.length) throw new AggregateError(failures, 'Object light superseded-resource cleanup failed')
      return true
    } catch (error) {
      failed = true
      failure = error
      throw error
    } finally {
      if (!committed) {
        const failures = releaseAll(fresh.values())
        if (failures.length)
          throw new AggregateError(
            [...(failed ? [failure] : []), ...failures],
            'Object light uncommitted-resource cleanup failed',
          )
      }
    }
  }

  snapshot() {
    return Object.freeze({
      epoch: this.epoch,
      mapId: this.mapId,
      revision: this.acceptedRevision,
      ...(this.ambientProfile ? { ambient: this.layer?.ambientPair ?? null } : {}),
      pendingRevision: this.queued?.frame.revision ?? this.inFlight?.frame.revision ?? null,
      disposed: this.disposed,
      error: this.error,
      resources: this.resources.size,
      emitters: Object.freeze(
        [...this.emitters.values()].map(entry =>
          Object.freeze({
            id: entry.row.id,
            resource: entry.row.resource,
            ...entry.light.snapshot,
          }),
        ),
      ),
    })
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    ++this.serial
    this.inFlight?.abort.abort()
    if (this.queued) {
      this.queued.abort.abort()
      this.queued.resolve(false)
      this.queued = null
    }
    const emitters = this.emitters,
      resources = this.resources
    this.emitters = new Map()
    this.resources = new Map()
    this.layer = null
    this.isCurrent = null
    this.loadResource = null
    this.highestFingerprint = ''
    const failures: unknown[] = []
    for (const entry of emitters.values()) {
      try {
        entry.light.destroy()
      } catch (error) {
        failures.push(error)
      }
    }
    failures.push(...releaseAll(resources.values()))
    if (failures.length) throw new AggregateError(failures, 'Object light renderer disposal failed')
  }
}
