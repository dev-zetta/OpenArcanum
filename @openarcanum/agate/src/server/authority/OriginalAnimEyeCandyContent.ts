// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import AssetLoader, { assertConstructedAssetLoader } from '../../shared/assets/AssetLoader'
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'
import { assertActiveContentIdentity, readCapturedContentBytes, readCapturedContentJson } from './ContentIdentity'
import {
  parseOriginalAnimEyeCandy,
  originalDamageEyeCandyVisual,
  type OriginalDamageEyeCandyVisual,
} from '@openarcanum/original-formats/mes/OriginalAnimEyeCandy'
import {
  createOriginalEyeCandyArtId,
  decodeOriginalEyeCandyArtId,
} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'
import {
  loadOriginalEyeCandyResources,
  type OriginalScriptEyeCandyArt,
  type ScriptEyeCandySource,
  type OriginalEyeCandyArtMetadata,
} from './OriginalScriptEyeCandyContent'
import type { ScriptEyeCandyCatalog, ScriptEyeCandyDefinition } from '../../shared/render/ScriptEyeCandy'

export interface OriginalAnimEyeCandyDocument {
  readonly format: 'openarcanum-original-anim-eye-candy'
  readonly version: 1
  readonly profile: 'native-damage-eye-candy-v1'
  readonly rules: ScriptEyeCandySource
  readonly names: ScriptEyeCandySource
  readonly sound: ScriptEyeCandySource
  readonly art: readonly OriginalScriptEyeCandyArt[]
}
export interface OriginalDamageEyeCandyNativeFacts extends OriginalDamageEyeCandyVisual {
  readonly requestedPalette: 1
  readonly nativeScale: 4
  readonly foreWord: number
}
export interface OriginalAnimEyeCandyContent {
  readonly identity: string
  readonly sources: readonly ScriptEyeCandySource[]
  definition(index: number): ScriptEyeCandyDefinition | null
  projection(): ScriptEyeCandyCatalog
  dispose(): void
}
const contents = new WeakMap<
  object,
  {
    readonly catalog: ScriptEyeCandyCatalog
    readonly native: readonly OriginalDamageEyeCandyNativeFacts[]
    readonly artMetadata: readonly OriginalEyeCandyArtMetadata[]
  }
>()
const sourceLoaders = new WeakMap<object, WeakRef<AssetLoader>>(),
  loadFile = AssetLoader.prototype.loadFile,
  loadJson = AssetLoader.prototype.loadJsonFile
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error('Anim EyeCandy content: ' + detail), { code: 'INVALID_ANIM_EYE_CANDY_CONTENT' })
}
function record(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'ordinary document required',
  )
  check(
    Reflect.ownKeys(value).length === keys.length &&
      keys.every(key => {
        const field = Object.getOwnPropertyDescriptor(value, key)
        return field && Object.hasOwn(field, 'value')
      }),
    'exact data fields required',
  )
}
export function assertOriginalAnimEyeCandyContent(
  value: unknown,
  loader?: AssetLoader,
): asserts value is OriginalAnimEyeCandyContent {
  check(value && typeof value === 'object' && contents.has(value), 'foreign or disposed content')
  if (loader) {
    canonicalLoader(loader)
    check(sourceLoaders.get(value)?.deref() === loader, 'content belongs to another initial Source loader')
  }
}
function canonicalLoader(loader: AssetLoader): void {
  assertConstructedAssetLoader(loader)
  check(
    !types.isProxy(loader) &&
      Object.getPrototypeOf(loader) === AssetLoader.prototype &&
      Object.getOwnPropertyDescriptor(loader, 'loadFile') === undefined &&
      AssetLoader.prototype.loadFile === loadFile,
    'actual canonical Source AssetLoader required',
  )
}
/** The real Server loads this only inside its initial Source capture window.
 * Generic importer content cannot substitute for this loader-bound capability. */
export async function loadCapturedOriginalAnimEyeCandyContent(
  capture: unknown,
  loader: AssetLoader,
): Promise<OriginalAnimEyeCandyContent> {
  const live = () => {
    canonicalLoader(loader)
    assertActiveContentIdentity(capture, loader, loadJson)
  }
  live()
  const raw = await readCapturedContentBytes(capture, loader, 'rules/OriginalAnimEyeCandy.json')
  live()
  check(types.isUint8Array(raw) && raw.byteLength <= 1024 * 1024, 'bounded native damage declaration required')
  const document = await readCapturedContentJson(capture, loader, 'rules/OriginalAnimEyeCandy.json')
  live()
  check(
    entitySourceDocumentIdentity(document) ===
      entitySourceDocumentIdentity(JSON.parse(Buffer.from(raw).toString('utf8'))),
    'captured damage declaration differs from its bytes',
  )
  const content = await loadOriginalAnimEyeCandyContent(document, {
    async readBytes(name) {
      live()
      const bytes = await readCapturedContentBytes(capture, loader, name)
      live()
      check(types.isUint8Array(bytes), 'captured damage supplier bytes required')
      return bytes
    },
  })
  try {
    live()
    sourceLoaders.set(content, new WeakRef(loader))
    return content
  } catch (error) {
    content.dispose()
    throw error
  }
}
/** Separate native list/brand: damage IDs0..10 never alias Script or Spell IDs.
 * This verifies visual resources, not allocation, sound playback or goal45. */
export async function loadOriginalAnimEyeCandyContent(
  value: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalAnimEyeCandyContent> {
  record(value, ['format', 'version', 'profile', 'rules', 'names', 'sound', 'art'])
  check(
    value.format === 'openarcanum-original-anim-eye-candy' &&
      value.version === 1 &&
      value.profile === 'native-damage-eye-candy-v1',
    'unsupported content profile',
  )
  record(value.rules, ['path', 'sha256', 'sourceEntry'])
  check(
    typeof value.rules.sourceEntry === 'string' && value.rules.sourceEntry.toLowerCase() === 'rules/animeyecandy.mes',
    'wrong native list supplier',
  )
  let native: readonly OriginalDamageEyeCandyNativeFacts[] | undefined
  const resources = await loadOriginalEyeCandyResources(
    {
      profile: value.profile,
      requiredEmptySound: null,
      rules: value.rules,
      names: value.names,
      sound: value.sound,
      art: value.art,
      parseRules: bytes => {
        const index = parseOriginalAnimEyeCandy(bytes)
        check(index.loadedEntries === 11, 'damage profile requires the native eleven-row prefix')
        const visuals = index.entries.map(originalDamageEyeCandyVisual)
        check(visuals.length === 11 && visuals.every(row => row !== null), 'all eleven damage visuals required')
        native = Object.freeze(
          visuals.map(row => {
            check(row, 'missing damage visual')
            return Object.freeze({
              ...row,
              requestedPalette: 1 as const,
              nativeScale: 4 as const,
              foreWord: createOriginalEyeCandyArtId({
                number: row.number,
                frame: 0,
                rotation: 0,
                translucent: row.blend === 'add' ? 1 : 0,
                layer: 0,
                palette: 1,
                scale: 4,
              }),
            })
          }),
        )
        return Object.freeze(
          native.map(row =>
            Object.freeze({ id: row.id, number: row.number, scale: 100 as const, back: false, blend: row.blend }),
          ),
        )
      },
    },
    reader,
  )
  check(native, 'native damage facts are absent')
  const cap: OriginalAnimEyeCandyContent = Object.freeze({
    identity: resources.catalog.identity,
    sources: resources.sources,
    definition(index: number) {
      const binding = contents.get(cap)
      check(binding, 'disposed content')
      check(Number.isSafeInteger(index) && index >= 0 && index < 11, 'index outside native list')
      return binding.catalog.definitions.find(row => row.id === index) ?? null
    },
    projection() {
      const binding = contents.get(cap)
      check(binding, 'disposed content')
      return binding.catalog
    },
    dispose() {
      contents.delete(cap)
    },
  })
  contents.set(cap, Object.freeze({ catalog: resources.catalog, native, artMetadata: resources.artMetadata }))
  return cap
}
export function readOriginalDamageEyeCandyNativeFacts(
  value: unknown,
  index: number,
): OriginalDamageEyeCandyNativeFacts {
  assertOriginalAnimEyeCandyContent(value)
  check(Number.isSafeInteger(index) && index >= 0 && index < 11, 'index outside native list')
  return contents.get(value)!.native[index]!
}
/**5030B0 header facts from the verified source ART, independent of the word's
 * current frame/scale. No slot or actor permission follows from this query. */
export function readOriginalDamageEyeCandyArtMetadata(
  value: unknown,
  word: number,
): OriginalEyeCandyArtMetadata | null {
  assertOriginalAnimEyeCandyContent(value)
  const art = decodeOriginalEyeCandyArtId(word)
  return (
    contents
      .get(value)!
      .artMetadata.find(row => row.number === art.number && art.layer === (row.kind === 'fore' ? 0 : 1)) ?? null
  )
}
