// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import {
  readOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  type OriginalSocialWorldEntry,
} from '../dialogue/OriginalSocialCatalog'
import { loadOriginalStartingInventory, type OriginalStartingInventoryContent } from './OriginalStartingInventory'
import {
  captureOriginalStartingInventoryEcsTemplates,
  type OriginalStartingInventoryEcsTemplates,
  type CapturedOriginalStartingInventoryEcsTemplates,
} from './OriginalStartingInventoryEcs'

interface SourceFile {
  readonly path: string
  readonly sha256: string
}
interface SourceArt extends SourceFile {
  readonly rawId: number
  readonly rotation: number
  readonly frame: number
  readonly width: number
  readonly height: number
}
interface SourceTemplate {
  readonly prototypeId: 9076 | 8069 | 8130
  readonly basicPrototypeId: 9056 | 8049 | 8110
  readonly sourceFacts: SourceFile
  readonly runtime: SourceFile
  readonly inventoryArt: SourceArt
}
export interface OriginalStartupDocument {
  readonly format: 'openarcanum-original-startup'
  readonly version: 1
  readonly actorId: '16086.json'
  readonly sourceProfile: string
  readonly socialModule: SourceFile
  readonly starter: SourceFile
  readonly templates: {
    readonly gold: SourceTemplate
    readonly clothing: SourceTemplate
    readonly fallbackClothing: SourceTemplate
  }
  readonly permissionArt: SourceArt
}
export interface OriginalStartupReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  /** Captures the JSON in the authority's content identity. */
  readJson(path: string): Promise<unknown>
  readonly world: readonly OriginalSocialWorldEntry[]
}
export interface OriginalStartupContent {
  readonly content: OriginalStartingInventoryContent
  readonly templates: CapturedOriginalStartingInventoryEcsTemplates
  readonly runtimePaths: Readonly<{ gold: string; clothing: string; fallbackClothing: string }>
  readonly carryCapacity: number
}
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const integer = (value: unknown, minimum: number, maximum: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= minimum && (value as number) <= maximum
const file = (value: unknown): value is SourceFile =>
  exact(value, ['path', 'sha256']) && path(value.path) && sha(value.sha256)
function invalid(detail: string): never {
  throw Object.assign(new Error(`Original startup: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_INITIALIZATION' })
}
function art(value: unknown): value is SourceArt {
  return (
    exact(value, ['rawId', 'path', 'sha256', 'rotation', 'frame', 'width', 'height']) &&
    path(value.path) &&
    sha(value.sha256) &&
    integer(value.rawId, 0, 0xffffffff) &&
    integer(value.rotation, 0, 7) &&
    integer(value.frame, 0, 4095) &&
    integer(value.width, 1, 16384) &&
    integer(value.height, 1, 16384)
  )
}
function template(value: unknown, prototype: number, basic: number): value is SourceTemplate {
  return (
    exact(value, ['prototypeId', 'basicPrototypeId', 'sourceFacts', 'runtime', 'inventoryArt']) &&
    value.prototypeId === prototype &&
    value.basicPrototypeId === basic &&
    file(value.sourceFacts) &&
    file(value.runtime) &&
    art(value.inventoryArt) &&
    value.inventoryArt.rotation === 0 &&
    value.inventoryArt.frame === 0
  )
}

/** Read only the original ART metadata needed by insertion/permission. This
 * does not decode pixels or certify rendering; conversion validates RLE. */
export function originalStartupArtFrame(
  input: Uint8Array,
  rotation: number,
  frame: number,
): Readonly<{ width: number; height: number }> {
  if (
    !(input instanceof Uint8Array) ||
    input.length < 132 ||
    input.length > 64 * 1024 * 1024 ||
    !integer(rotation, 0, 7) ||
    !integer(frame, 0, 4095)
  )
    invalid('invalid source ART input')
  const bytes = Buffer.from(input),
    flags = bytes.readUInt32LE(0),
    count = bytes.readInt32LE(32),
    rotations = flags & 1 ? 1 : 8
  if (
    flags & ~0x3f ||
    bytes.readUInt32LE(8) !== 8 ||
    !integer(count, 1, 4096) ||
    rotation >= rotations ||
    frame >= count
  )
    invalid('unsupported source ART header/selected frame')
  const palettes = [12, 16, 20, 24].filter(offset => bytes.readUInt32LE(offset) !== 0).length
  if (!palettes) invalid('source ART has no palette')
  const table = 132 + palettes * 1024,
    total = count * rotations,
    payload = table + total * 28
  if (payload > bytes.length) invalid('truncated source ART frame table')
  let size = 0,
    selected: Readonly<{ width: number; height: number }> | undefined
  for (let index = 0; index < total; index++) {
    const offset = table + index * 28,
      width = bytes.readUInt32LE(offset),
      height = bytes.readUInt32LE(offset + 4),
      stored = bytes.readUInt32LE(offset + 8)
    if (!integer(width, 1, 16384) || !integer(height, 1, 16384) || width * height > 16 * 1024 * 1024 || stored === 0)
      invalid('invalid source ART dimensions/payload')
    size += stored
    if (size > bytes.length - payload) invalid('truncated source ART pixels')
    if (index === rotation * count + frame) selected = Object.freeze({ width, height })
  }
  if (!selected || payload + size !== bytes.length) invalid('unsupported source ART boundary')
  return selected
}

/** Explicit source-backed fresh-world opt-in. Load before any generated items
 * enter the strict source registry, and before capturing fixed ownership. */
export async function loadOriginalStartup(
  value: unknown,
  reader: OriginalStartupReader,
): Promise<OriginalStartupContent | null> {
  if (value === null || value === undefined) return null
  if (
    !exact(value, [
      'format',
      'version',
      'actorId',
      'sourceProfile',
      'socialModule',
      'starter',
      'templates',
      'permissionArt',
    ]) ||
    value.format !== 'openarcanum-original-startup' ||
    value.version !== 1 ||
    value.actorId !== '16086.json' ||
    typeof value.sourceProfile !== 'string' ||
    !/^[a-z][a-z0-9._:-]{0,127}$/.test(value.sourceProfile) ||
    !file(value.socialModule) ||
    !file(value.starter) ||
    !exact(value.templates, ['gold', 'clothing', 'fallbackClothing']) ||
    !template(value.templates.gold, 9076, 9056) ||
    !template(value.templates.clothing, 8069, 8049) ||
    !template(value.templates.fallbackClothing, 8130, 8110) ||
    !art(value.permissionArt)
  )
    invalid('invalid module declaration')
  const descriptor = structuredClone(value) as unknown as OriginalStartupDocument
  const checkedBytes = async (source: SourceFile, maximum = 32 * 1024 * 1024) => {
    const bytes = await reader.readBytes(source.path)
    if (!(bytes instanceof Uint8Array) || bytes.length > maximum) invalid(`missing/changed input ${source.path}`)
    const captured = Buffer.from(bytes)
    if (hash(captured) !== source.sha256) invalid(`missing/changed input ${source.path}`)
    return captured
  }
  const checkedJson = async (source: SourceFile): Promise<unknown> => {
    const bytes = await checkedBytes(source),
      captured = await reader.readJson(source.path)
    let parsed: unknown
    try {
      parsed = JSON.parse(Buffer.from(bytes).toString('utf8'))
    } catch {
      invalid(`input is not JSON: ${source.path}`)
    }
    if (JSON.stringify(captured) !== JSON.stringify(parsed))
      invalid(`JSON capture differs from source bytes: ${source.path}`)
    return parsed
  }
  const social = await checkedJson(descriptor.socialModule)
  if (
    !exact(social, ['format', 'version', 'catalog', 'sha256']) ||
    social.format !== 'openarcanum-original-social-module' ||
    social.version !== 1 ||
    !path(social.catalog) ||
    !sha(social.sha256)
  )
    invalid('invalid source social module')
  const catalog = readOriginalSocialCatalog(
    await checkedBytes({ path: social.catalog, sha256: social.sha256 }),
    social,
    reader.world,
  )
  // Capture decoded catalog JSON as well as its checked byte identity.
  await checkedJson({ path: social.catalog, sha256: social.sha256 })
  const stats = deriveReviewedOriginalOrdinaryStats(catalog, descriptor.actorId)
  if (
    stats.profile !== 'source-human-pc64' ||
    stats.stats[0] !== 8 ||
    originalSocialActor(catalog, descriptor.actorId).fields.SCRIPTS_IDX !== null
  )
    invalid('unsupported source starting carrying/hook profile')
  const readArt = async (source: SourceArt) => {
    const dimensions = originalStartupArtFrame(
      await checkedBytes(source, 64 * 1024 * 1024),
      source.rotation,
      source.frame,
    )
    if (dimensions.width !== source.width || dimensions.height !== source.height)
      invalid(`source ART dimensions differ: ${source.path}`)
    return dimensions
  }
  await readArt(descriptor.permissionArt)
  const starter = await checkedJson(descriptor.starter)
  if (!record(starter) || starter.sourceProfile !== descriptor.sourceProfile) invalid('starter module profile differs')
  const content = await loadOriginalStartingInventory(starter, catalog, {
    readBytes: async filename => {
      const bytes = await reader.readBytes(filename)
      return bytes instanceof Uint8Array ? Buffer.from(bytes) : undefined
    },
    artExists: async rawId => {
      if (rawId !== descriptor.permissionArt.rawId) invalid('clothing permission ART identity differs')
      return true
    },
  })
  if (!content || content.clothingPermission !== 0) invalid('reviewed primary clothing is unavailable')
  const result: Record<string, unknown> = {}
  for (const name of ['gold', 'clothing', 'fallbackClothing'] as const) {
    const declaration = descriptor.templates[name],
      facts = await checkedJson(declaration.sourceFacts),
      raw = await checkedJson(declaration.runtime)
    if (
      !exact(facts, ['format', 'version', 'prototypeId', 'basicPrototypeId', 'sourceSha256', 'fields']) ||
      facts.format !==
        (name === 'gold' ? 'openarcanum-original-starting-gold' : 'openarcanum-original-starting-clothing') ||
      facts.version !== 1 ||
      facts.prototypeId !== declaration.prototypeId ||
      facts.basicPrototypeId !== declaration.basicPrototypeId ||
      !sha(facts.sourceSha256) ||
      !record(facts.fields) ||
      facts.fields.ITEM_INV_AID !== declaration.inventoryArt.rawId
    )
      invalid(`template source identity differs: ${name}`)
    const dimensions = await readArt(declaration.inventoryArt)
    result[name] = {
      prototypeId: declaration.prototypeId,
      basicPrototypeId: declaration.basicPrototypeId,
      sourceSha256: facts.sourceSha256,
      fields: facts.fields,
      raw,
      inventoryArt: {
        rawId: declaration.inventoryArt.rawId,
        sourceSha256: declaration.inventoryArt.sha256,
        ...dimensions,
      },
    }
  }
  const capturedContent = Object.freeze({ ...content, identity: hash(JSON.stringify([content.identity, descriptor])) })
  const templates = captureOriginalStartingInventoryEcsTemplates(
    capturedContent,
    result as unknown as OriginalStartingInventoryEcsTemplates,
  )
  // Original source-human ST8 and the reviewed 500-stone Strength unit.
  return Object.freeze({
    content: capturedContent,
    templates,
    runtimePaths: Object.freeze({
      gold: descriptor.templates.gold.runtime.path,
      clothing: descriptor.templates.clothing.runtime.path,
      fallbackClothing: descriptor.templates.fallbackClothing.runtime.path,
    }),
    carryCapacity: stats.stats[0] * 500,
  })
}
