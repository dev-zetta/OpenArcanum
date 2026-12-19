// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { Rectangle, Texture } from 'pixi.js'
import {
  readSpellEyeCandyCatalog,
  SCRIPT_EYE_CANDY_DIRECTIONS,
  type ScriptEyeCandyCatalog,
  type ScriptEyeCandyDefinition,
  type ScriptEyeCandyLayer,
} from '../shared/render/ScriptEyeCandy'

export interface ScriptEyeCandyResourceFiles {
  loadFile(path: string): Promise<Uint8Array | string | null>
}
export interface ScriptEyeCandyFrame {
  readonly texture: Texture
  readonly width: number
  readonly height: number
  readonly hotspot: readonly [number, number]
}
export interface LoadedScriptEyeCandyLayer {
  readonly sourceHash: string
  readonly frames: readonly ScriptEyeCandyFrame[]
  release(): void
}
export interface ScriptEyeCandyDecodedAtlas {
  readonly width: number
  readonly height: number
  frame(rectangle: { x: number; y: number; width: number; height: number }): Texture
  dispose(): void
}
type Decode = (bytes: Uint8Array) => Promise<ScriptEyeCandyDecodedAtlas>
const fail = (detail: string): never => {
  throw new Error(`Script EyeCandy resource: ${detail}`)
}
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const uint = (value: unknown, max = 4096): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
const int = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const typedArrayLength = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'byteLength')!
  .get!
const typedArraySet = Uint8Array.prototype.set
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : fail('JSON object required')
}
function live(signal: AbortSignal): void {
  if (signal.aborted) throw new Error('Script EyeCandy resource superseded')
}
async function decodeAtlas(bytes: Uint8Array): Promise<ScriptEyeCandyDecodedAtlas> {
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(bytes)], { type: 'image/png' }))
  let atlas: Texture
  try {
    atlas = Texture.from(bitmap)
  } catch (error) {
    bitmap.close()
    throw error
  }
  let retired = false
  return {
    width: bitmap.width,
    height: bitmap.height,
    frame(rectangle) {
      if (retired) return fail('atlas retired')
      return new Texture({
        source: atlas.source,
        frame: new Rectangle(rectangle.x, rectangle.y, rectangle.width, rectangle.height),
      })
    },
    dispose() {
      if (!retired) {
        retired = true
        try {
          atlas.destroy(true)
        } finally {
          bitmap.close()
        }
      }
    },
  }
}

/** Each lease decodes the exact admitted bytes, without consulting the mutable
 * generic Sprite cache. ART motion is validated metadata, never owner movement.
 * The selected source goal advances frames even when Meta.animated is false. */
export function createScriptEyeCandyResourceLoader(files: ScriptEyeCandyResourceFiles, decode: Decode = decodeAtlas) {
  return async (
    definition: ScriptEyeCandyDefinition,
    layer: ScriptEyeCandyLayer,
    rotation: number,
    signal: AbortSignal,
  ): Promise<LoadedScriptEyeCandyLayer> => {
    live(signal)
    if (!Number.isInteger(rotation) || rotation < 0 || rotation > 7 || !definition.layers.includes(layer))
      return fail('definition/layer selector differs')
    const physical = layer.stages.length === 1 ? 0 : rotation,
      stage = layer.stages[physical]
    if (!stage || stage.rotation !== physical) return fail('missing physical rotation')
    const read = async (path: string, hash: string, maximum: number) => {
      if (!/^[0-9a-f]{64}$/.test(hash)) return fail('missing content digest')
      const input = await files.loadFile(path)
      live(signal)
      if (input === null) return fail('missing ' + path)
      let bytes: Uint8Array
      if (typeof input === 'string') {
        if (Buffer.byteLength(input, 'utf8') > maximum) return fail('oversized supplier: ' + path)
        bytes = Buffer.from(input)
      } else {
        if (!types.isUint8Array(input)) return fail('byte supplier required: ' + path)
        const length = Reflect.apply(typedArrayLength, input, []) as number
        if (length > maximum) return fail('oversized supplier: ' + path)
        bytes = new Uint8Array(length)
        // TypedArray.set reads genuine typed-array storage, not an overridden
        // iterator/length/byteLength property on an asset supplier's view.
        Reflect.apply(typedArraySet, bytes, [input])
      }
      if (digest(bytes) !== hash) return fail('content digest differs: ' + path)
      return bytes
    }
    const meta = record(
      JSON.parse(Buffer.from(await read(layer.metaPath, layer.metaHash, 2 * 1024 * 1024)).toString('utf8')),
    )
    if (
      meta.imageExtension !== 'png' ||
      meta.frameCount !== definition.frameCount ||
      meta.frameRate !== definition.fps ||
      meta.stageCount !== layer.stages.length ||
      !Array.isArray(meta.paletteSlots) ||
      !meta.paletteSlots.includes(stage.palette)
    )
      return fail('playback metadata differs')
    const document = record(
      JSON.parse(Buffer.from(await read(stage.stagePath, stage.stageHash, 2 * 1024 * 1024)).toString('utf8')),
    )
    const rows = record(document.frames),
      sheet = record(document.meta),
      size = record(sheet.size)
    if (
      !uint(size.w) ||
      !uint(size.h) ||
      !size.w ||
      !size.h ||
      sheet.image !== 'Sprite.png' ||
      sheet.scale !== '1' ||
      Object.keys(rows).length !== definition.frameCount
    )
      return fail('atlas metadata differs')
    const width = size.w,
      height = size.h
    const geometry = Array.from({ length: definition.frameCount }, (_, frame) => {
      const row = record(
        rows[`${layer.resourcePath}/${stage.palette}/${SCRIPT_EYE_CANDY_DIRECTIONS[physical]}/${frame}`],
      )
      const rectangle = record(row.frame),
        center = record(row.center),
        original = record(row.sourceSize),
        delta = record(row.delta)
      if (
        !uint(rectangle.x) ||
        !uint(rectangle.y) ||
        !uint(rectangle.w) ||
        !uint(rectangle.h) ||
        !rectangle.w ||
        !rectangle.h ||
        rectangle.x + rectangle.w > width ||
        rectangle.y + rectangle.h > height ||
        original.w !== rectangle.w ||
        original.h !== rectangle.h ||
        row.trimmed !== false ||
        row.rotated !== false ||
        !int(center.x) ||
        !int(center.y) ||
        !int(delta.x) ||
        !int(delta.y)
      )
        return fail('frame geometry differs')
      return {
        x: rectangle.x,
        y: rectangle.y,
        width: rectangle.w,
        height: rectangle.h,
        hotspot: Object.freeze([center.x, center.y]) as readonly [number, number],
      }
    })
    const png = await read(stage.texturePath, stage.textureHash, 64 * 1024 * 1024),
      atlas = await decode(png)
    const frames: ScriptEyeCandyFrame[] = []
    let released = false
    const release = () => {
      if (released) return
      released = true
      const failures: unknown[] = []
      for (const frame of frames)
        try {
          frame.texture.destroy(false)
        } catch (error) {
          failures.push(error)
        }
      try {
        atlas.dispose()
      } catch (error) {
        failures.push(error)
      }
      if (failures.length) throw new AggregateError(failures, 'Script EyeCandy atlas cleanup failed')
    }
    try {
      live(signal)
      if (atlas.width !== width || atlas.height !== height) return fail('decoded atlas dimensions differ')
      for (const row of geometry) {
        const texture = atlas.frame(row)
        // Record ownership before reviewing a backend that may reenter disposal.
        frames.push(Object.freeze({ texture, width: row.width, height: row.height, hotspot: row.hotspot }))
        live(signal)
        if (!texture || texture.destroyed || texture.source.destroyed) return fail('retired decoded frame')
      }
      return Object.freeze({ sourceHash: layer.sourceHash, frames: Object.freeze(frames), release })
    } catch (error) {
      try {
        release()
      } catch (cleanup) {
        throw new AggregateError([error, cleanup], 'Script EyeCandy intake and cleanup failed')
      }
      throw error
    }
  }
}

export interface PreparedSpellEyeCandyResources {
  readonly ready: Promise<void>
  readonly load: ReturnType<typeof createScriptEyeCandyResourceLoader>
  dispose(): void
}
/** Prepare only the selected902 resources for one live renderer context. Each
 * base lease retains verified immutable frames; effect borrows do not own the
 * atlas and cannot extend the authority Animation clock. No generic path cache
 * or actor/slot grant is introduced. A retired context accepts no new borrow. */
export function createPreparedSpellEyeCandyResources(
  files: ScriptEyeCandyResourceFiles,
  catalog: ScriptEyeCandyCatalog,
  decode: Decode = decodeAtlas,
): PreparedSpellEyeCandyResources {
  const admitted = readSpellEyeCandyCatalog(catalog),
    selected = admitted.definitions.find(row => row.id === 902)!
  const warm = selected.layers.every(layer => layer.stages.length === 1)
  const fingerprint = JSON.stringify(selected),
    original = createScriptEyeCandyResourceLoader(files, decode),
    abort = new AbortController()
  type Entry = {
    readonly layer: number
    readonly physical: number
    resource: LoadedScriptEyeCandyLayer | null
    borrowers: number
    pending: Promise<void>
  }
  const entries: Entry[] = []
  let disposed = false
  const release = (entry: Entry) => {
    if (!disposed || entry.borrowers || !entry.resource) return
    const resource = entry.resource
    entry.resource = null // Reentrant callbacks cannot release this base twice.
    resource.release()
  }
  const dispose = () => {
    if (disposed) return
    disposed = true
    abort.abort()
    const failures: unknown[] = []
    for (const entry of entries)
      try {
        release(entry)
      } catch (error) {
        failures.push(error)
      }
    if (failures.length) throw new AggregateError(failures, 'Prepared spell EyeCandy cleanup failed')
  }
  // Warm at most two single-rotation atlases. Valid multi-rotation catalogs
  // keep the existing demand loader, avoiding sixteen large retained atlases.
  for (let layer = 0; warm && layer < selected.layers.length; layer++) {
    const value = selected.layers[layer]!
    for (const stage of value.stages) {
      const entry: Entry = { layer, physical: stage.rotation, resource: null, borrowers: 0, pending: Promise.resolve() }
      entries.push(entry)
      entry.pending = original(selected, value, stage.rotation, abort.signal).then(resource => {
        entry.resource = resource
        release(entry)
      })
    }
  }
  const ready = Promise.all(entries.map(entry => entry.pending))
    .then(() => undefined)
    .catch(error => {
      try {
        dispose()
      } catch (cleanup) {
        throw new AggregateError([error, cleanup], 'Prepared spell EyeCandy intake and cleanup failed')
      }
      throw error
    })
  const load: PreparedSpellEyeCandyResources['load'] = async (definition, layer, rotation, signal) => {
    live(signal)
    if (disposed) return fail('prepared spell context retired')
    if (!warm || definition.id !== 902) return original(definition, layer, rotation, signal)
    const parsed = readSpellEyeCandyCatalog({ version: 1, identity: admitted.identity, definitions: [definition] })
      .definitions[0]!
    if (JSON.stringify(parsed) !== fingerprint) return fail('prepared definition differs from admitted catalog')
    const index = definition.layers.indexOf(layer)
    if (index < 0 || !Number.isInteger(rotation) || rotation < 0 || rotation > 7)
      return fail('prepared definition/layer selector differs')
    const physical = layer.stages.length === 1 ? 0 : rotation,
      entry = entries.find(row => row.layer === index && row.physical === physical)
    if (!entry) return fail('prepared physical rotation is absent')
    await entry.pending
    live(signal)
    if (disposed) return fail('prepared spell context retired')
    const resource = entry.resource
    if (!resource) return fail('prepared spell resource unavailable')
    entry.borrowers++
    let released = false
    return Object.freeze({
      sourceHash: resource.sourceHash,
      frames: resource.frames,
      release() {
        if (released) return
        released = true
        entry.borrowers--
        release(entry)
      },
    })
  }
  return Object.freeze({ ready, load, dispose })
}
