// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { Rectangle, Texture } from 'pixi.js'
import type { LightProjectionResource } from '../shared/render/LightProjection'
import type { LoadedObjectLightResource } from './ClientObjectLights'

export interface ObjectLightResourceFiles {
  loadFile(path: string): Promise<Uint8Array | string | null>
}
export interface ObjectLightDecodedAtlas {
  readonly width: number
  readonly height: number
  frame(rectangle: { x: number; y: number; width: number; height: number }): Texture
  dispose(): void
}
type Decode = (bytes: Uint8Array) => Promise<ObjectLightDecodedAtlas>
const fail = (detail: string): never => {
  throw new Error(`Object light resource: ${detail}`)
}
const digest = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex')
const uint = (value: unknown, max = 4096): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
const integer = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail('plain JSON object required')
  return value as Record<string, unknown>
}
function stale(signal: AbortSignal): void {
  if (signal.aborted) throw new Error('Object light resource superseded')
}

async function decodeAtlas(bytes: Uint8Array): Promise<ObjectLightDecodedAtlas> {
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(bytes)], { type: 'image/png' }))
  let sheet: Texture
  try {
    sheet = Texture.from(bitmap)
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
        source: sheet.source,
        frame: new Rectangle(rectangle.x, rectangle.y, rectangle.width, rectangle.height),
      })
    },
    dispose() {
      if (!retired) {
        retired = true
        try {
          sheet.destroy(true)
        } finally {
          bitmap.close()
        }
      }
    },
  }
}

/** Decode exactly the admitted bytes, rather than a Sprite/asset cache entry
 * which may predate the authority's content manifest. Each returned lease owns
 * its frame and atlas. Releasing it cannot destroy another Sprite's sheet. */
export function createObjectLightResourceLoader(
  files: ObjectLightResourceFiles,
  decode: Decode = decodeAtlas,
): (resource: LightProjectionResource, signal: AbortSignal) => Promise<LoadedObjectLightResource> {
  return async (resource, signal) => {
    stale(signal)
    const descriptor = resource.descriptor,
      path = descriptor.resourcePath,
      palette = descriptor.palette ?? 0
    const literalZero =
      descriptor.type === 'Tile' &&
      descriptor.rawId === 0 &&
      descriptor.frame === 0 &&
      descriptor.stage === 'North' &&
      typeof path === 'string' &&
      path.startsWith('Original/tile/')
    if (
      typeof path !== 'string' ||
      !path.startsWith('Original/') ||
      /[\\:\x00-\x1f\x7f?#%]/.test(path) ||
      path.split('/').some(part => !part || part !== part.trim() || part === '.' || part === '..') ||
      !(descriptor.type === 'Light' || literalZero) ||
      descriptor.flipped === true ||
      palette !== 0 ||
      !['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'].includes(
        String(descriptor.stage),
      ) ||
      !uint(descriptor.frame, 4095)
    )
      return fail('unresolved ART frame')
    const read = async (suffix: string, hash: string, maximum: number): Promise<Uint8Array> => {
      if (!/^[a-f0-9]{64}$/.test(hash)) return fail('missing content digest')
      const loaded = await files.loadFile(`Gfx/2D/${path}/${suffix}`)
      stale(signal)
      if (loaded === null) return fail('missing ' + suffix)
      const bytes = typeof loaded === 'string' ? Buffer.from(loaded) : Uint8Array.from(loaded)
      if (bytes.byteLength > maximum || digest(bytes) !== hash) return fail('content digest differs: ' + suffix)
      return bytes
    }
    const prefix = `${palette}/${descriptor.stage}`
    const metaBytes = await read('Meta.json', resource.metaHash, 2 * 1024 * 1024)
    const stageBytes = await read(prefix + '/Stage.json', resource.stageHash, 2 * 1024 * 1024)
    const png = await read(prefix + '/Sprite.png', resource.atlasHash, 64 * 1024 * 1024)
    const meta = object(JSON.parse(Buffer.from(metaBytes).toString('utf8')))
    if (
      meta.imageExtension !== 'png' ||
      !uint(meta.frameCount, 4096) ||
      !meta.frameCount ||
      descriptor.frame >= meta.frameCount ||
      !Array.isArray(meta.paletteSlots) ||
      !meta.paletteSlots.includes(palette)
    )
      return fail('invalid atlas metadata')
    const stage = object(JSON.parse(Buffer.from(stageBytes).toString('utf8'))),
      sheet = object(stage.meta),
      size = object(sheet.size)
    const row = object(object(stage.frames)[`${path}/${palette}/${descriptor.stage}/${descriptor.frame}`])
    const rectangle = object(row.frame),
      center = object(row.center),
      original = object(row.sourceSize)
    if (
      !uint(size.w) ||
      !uint(size.h) ||
      !size.w ||
      !size.h ||
      sheet.image !== 'Sprite.png' ||
      sheet.scale !== '1' ||
      !uint(rectangle.x) ||
      !uint(rectangle.y) ||
      !uint(rectangle.w) ||
      !uint(rectangle.h) ||
      !rectangle.w ||
      !rectangle.h ||
      rectangle.x + rectangle.w > size.w ||
      rectangle.y + rectangle.h > size.h ||
      original.w !== rectangle.w ||
      original.h !== rectangle.h ||
      row.trimmed !== false ||
      row.rotated !== false ||
      !integer(center.x) ||
      !integer(center.y)
    )
      return fail('invalid frame geometry')
    const atlas = await decode(png)
    let texture: Texture | undefined,
      released = false
    const release = () => {
      if (released) return
      released = true
      try {
        texture?.destroy(false)
      } finally {
        atlas.dispose()
      }
    }
    try {
      stale(signal)
      if (atlas.width !== size.w || atlas.height !== size.h) return fail('decoded atlas dimensions differ')
      texture = atlas.frame({ x: rectangle.x, y: rectangle.y, width: rectangle.w, height: rectangle.h })
      stale(signal)
      if (!texture || texture.destroyed || texture.source.destroyed) return fail('decoder returned a retired frame')
      return Object.freeze({
        texture,
        hotspot: Object.freeze([center.x, center.y]) as readonly [number, number],
        sourceHash: resource.sourceHash,
        atlasHash: resource.atlasHash,
        release,
      })
    } catch (error) {
      release()
      throw error
    }
  }
}
