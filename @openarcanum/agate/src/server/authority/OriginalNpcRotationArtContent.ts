// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import AssetLoader, { assertConstructedAssetLoader } from '../../shared/assets/AssetLoader'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import { resolveOriginalVisualArt } from '@openarcanum/original-formats/art/OriginalVisualArt'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { ORIGINAL_ART_DIRECTIONS } from '../../shared/ai/OriginalLocomotion'
import { assertActiveContentIdentity, readCapturedContentBytes, readCapturedContentJson } from './ContentIdentity'
import {
  assertOriginalNpcEquipmentContent,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentContentBindings,
} from './OriginalNpcEquipmentContent'
import { assertOriginalNpcMotionRotationWord, type OriginalNpcMotionContent } from './OriginalNpcMotionContent'
import { validateOriginalArtAtlasStage } from './OriginalArtAtlasValidation'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

const freeze = Object.freeze,
  own = Object.getOwnPropertyDescriptor,
  profile = 'source-npc-standing-rotation-art-v1' as const,
  loadJson = AssetLoader.prototype.loadJsonFile,
  rotationMask = 0x3800,
  loaderMethods = (['loadFile', 'loadFileFromDisk', 'isFileExists', 'findInArchives'] as const).map(key => ({
    key,
    value: AssetLoader.prototype[key],
  }))
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC rotation ART: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_ROTATION_ART',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact ordinary DATA required',
  )
  for (const key of keys) {
    const d = own(value, key)
    check(d && Object.hasOwn(d, 'value'), 'own DATA field required: ' + key)
  }
}
function array(value: unknown, min: number, max: number): asserts value is unknown[] {
  check(
    Array.isArray(value) &&
      !types.isProxy(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      value.length >= min &&
      value.length <= max &&
      Reflect.ownKeys(value).length === value.length + 1,
    'bounded dense array required',
  )
  for (let i = 0; i < value.length; i++) {
    const d = own(value, String(i))
    check(d && Object.hasOwn(d, 'value'), 'own array DATA required')
  }
}
function path(value: unknown): asserts value is string {
  check(
    typeof value === 'string' &&
      value.length > 0 &&
      value.length <= 1024 &&
      !/[\\:\x00-\x1f\x7f]/.test(value) &&
      value.split('/').every(p => p && p !== '.' && p !== '..'),
    'relative content path required',
  )
}
function word(value: unknown): asserts value is number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
    'native DWORD required',
  )
}
interface FileRef {
  readonly path: string
  readonly bytes: number
  readonly sha256: string
}
interface SourceRef extends FileRef {
  readonly sourceEntry: string
}
function ref(value: unknown, source = false): FileRef | SourceRef {
  exact(value, source ? ['path', 'bytes', 'sha256', 'sourceEntry'] : ['path', 'bytes', 'sha256'])
  path(value.path)
  check(
    typeof value.bytes === 'number' &&
      Number.isInteger(value.bytes) &&
      value.bytes > 0 &&
      value.bytes <= 16 * 1024 * 1024 &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256),
    'bounded content hash/extent required',
  )
  if (source) path(value.sourceEntry)
  return freeze({
    path: value.path,
    bytes: value.bytes,
    sha256: value.sha256,
    ...(source ? { sourceEntry: value.sourceEntry as string } : {}),
  })
}
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
interface Reader {
  readonly loader: AssetLoader
  readonly capture: unknown
}
export interface OriginalNpcRotationArtReader {
  readonly profile: 'active-npc-rotation-art-reader-v1'
  dispose(): void
}
const readers = new WeakMap<object, Reader>()
function disposeReader(this: OriginalNpcRotationArtReader): void {
  readers.delete(this)
}
function reader(value: OriginalNpcRotationArtReader): Reader {
  const r = value && typeof value === 'object' && !types.isProxy(value) ? readers.get(value) : undefined
  check(r, 'genuine active rotation reader required')
  assertConstructedAssetLoader(r.loader)
  check(
    Object.getPrototypeOf(r.loader) === AssetLoader.prototype &&
      loaderMethods.every(
        row => own(r.loader, row.key) === undefined && own(AssetLoader.prototype, row.key)?.value === row.value,
      ),
    'canonical AssetLoader required',
  )
  assertActiveContentIdentity(r.capture, r.loader, loadJson)
  return r
}
export function captureOriginalNpcRotationArtReader(
  capture: unknown,
  loader: AssetLoader,
): OriginalNpcRotationArtReader {
  assertConstructedAssetLoader(loader)
  assertActiveContentIdentity(capture, loader, loadJson)
  const result: OriginalNpcRotationArtReader = freeze({
    profile: 'active-npc-rotation-art-reader-v1',
    dispose: disposeReader,
  })
  readers.set(result, { loader, capture })
  reader(result)
  return result
}
async function bytes(r: OriginalNpcRotationArtReader, file: FileRef): Promise<Uint8Array> {
  const b = reader(r),
    value = await readCapturedContentBytes(b.capture, b.loader, file.path)
  check(reader(r) === b, 'rotation reader changed')
  check(
    value instanceof Uint8Array && value.byteLength === file.bytes && hash(value) === file.sha256,
    'content bytes/hash differ: ' + file.path,
  )
  return Uint8Array.from(value)
}
async function json(r: OriginalNpcRotationArtReader, file: FileRef): Promise<unknown> {
  const raw = await bytes(r, file),
    b = reader(r),
    value = await readCapturedContentJson(b.capture, b.loader, file.path)
  check(reader(r) === b, 'rotation reader changed')
  check(
    JSON.stringify(value) === JSON.stringify(JSON.parse(Buffer.from(raw).toString('utf8'))),
    'captured JSON differs from bytes',
  )
  return value
}
/** Captured, read-only ART suppliers shared with combat-clip admission. These
 * functions confer no current-word or animation-callback mutation authority. */
export function assertOriginalNpcArtReader(value: OriginalNpcRotationArtReader): void {
  reader(value)
}
export const readOriginalNpcArtBytes = bytes,
  readOriginalNpcArtJson = json
export async function readOriginalNpcArtDeclaration(
  value: OriginalNpcRotationArtReader,
  filename: string,
): Promise<unknown> {
  path(filename)
  const r = reader(value),
    raw = await readCapturedContentBytes(r.capture, r.loader, filename)
  check(
    raw instanceof Uint8Array && raw.byteLength > 0 && raw.byteLength <= 2 * 1024 * 1024,
    'bounded ART declaration required',
  )
  const parsed = JSON.parse(Buffer.from(raw).toString('utf8')),
    captured = await readCapturedContentJson(r.capture, r.loader, filename)
  check(
    reader(value) === r && JSON.stringify(captured) === JSON.stringify(parsed),
    'captured ART declaration differs from bytes',
  )
  return parsed
}
export interface OriginalNpcRotationArtContent {
  readonly profile: typeof profile
  readonly identity: string
  readonly sourcePath: string
  readonly sourceAid: number
  readonly resourcePath: string
  readonly palette: number
  dispose(): void
}
interface Bindings extends OriginalNpcEquipmentContentBindings {
  readonly metadata: OriginalNpcEquipmentContent
}
export interface OriginalNpcStandingArtClip {
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly resourcePath: string
  readonly rawFps: number
  readonly actionFrame: number
  readonly sourceFlags: number
  readonly framesPerRotation: 1
  readonly motions: readonly (readonly (readonly [number, number])[])[]
}
interface Content extends Bindings {
  readonly shape: AuthorityRawPlanningData
  readonly sourceCurrent: () => void
  readonly clip: OriginalNpcStandingArtClip
}
const contents = new WeakMap<object, Content>()
function disposeContent(this: OriginalNpcRotationArtContent): void {
  const b = contents.get(this)
  if (b) {
    contents.delete(this)
    disposeAuthorityRawPlanningData(b.shape)
  }
}
function current(content: OriginalNpcRotationArtContent): Content {
  const b = content && typeof content === 'object' && !types.isProxy(content) ? contents.get(content) : undefined
  check(b, 'genuine standing rotation content required')
  b.sourceCurrent()
  check(contents.get(content) === b, 'rotation content retired during Source read')
  return b
}
export function assertOriginalNpcRotationArtBindings(content: OriginalNpcRotationArtContent, expected: Bindings): void {
  const b = current(content)
  for (const key of ['sources', 'manager', 'map', 'actor', 'metadata'] as const)
    check(b[key] === expected[key], 'rotation content belongs to another Source ' + key)
}
export function assertOriginalNpcRotationArtActor(
  content: OriginalNpcRotationArtContent,
  expected: Omit<Bindings, 'sources'>,
): void {
  const b = current(content)
  for (const key of ['manager', 'map', 'actor', 'metadata'] as const)
    check(b[key] === expected[key], 'rotation content belongs to another actor ' + key)
}
export type OriginalActorRotationContent = OriginalNpcMotionContent | OriginalNpcRotationArtContent
/** Existing movement artwork and standing-only artwork keep distinct private
 * owners. Neither a profile string nor a copied declaration grants a word. */
export function assertOriginalActorRotationWord(content: OriginalActorRotationContent, raw: number): void {
  if (!contents.has(content)) {
    assertOriginalNpcMotionRotationWord(content as OriginalNpcMotionContent, raw)
    return
  }
  current(content as OriginalNpcRotationArtContent)
  word(raw)
  check(
    (raw & ~rotationMask) >>> 0 === (content.sourceAid & ~rotationMask) >>> 0,
    'only captured standing rotation bits may change',
  )
}
export function assertOriginalNpcRotationArtSource(content: OriginalNpcRotationArtContent): void {
  current(content)
}
/** Read only the complete standing clip already admitted from actual ART and
 * all eight atlases. It confers no animation or current-word writer. */
export function readOriginalNpcStandingArtClip(content: OriginalNpcRotationArtContent): OriginalNpcStandingArtClip {
  return current(content).clip
}

/** Immutable Source/ART admission only. It grants no NPC role, current-word
 * mutation, animation cell or execution callback. Each target must also be
 * enrolled by its actual Native World and the initial Server declaration. */
export async function loadOriginalNpcRotationArtContent(
  supplied: Bindings & { readonly reader: OriginalNpcRotationArtReader },
): Promise<OriginalNpcRotationArtContent> {
  exact(supplied, ['sources', 'manager', 'map', 'actor', 'metadata', 'reader'])
  const o = freeze({ ...supplied }),
    shape = createAuthorityRawPlanningData()
  try {
    const r = reader(o.reader)
    check(o.manager.assetLoader === r.loader, 'rotation reader belongs to another Manager')
    const sourceBindings = { sources: o.sources, manager: o.manager, map: o.map, actor: o.actor }
    assertOriginalNpcEquipmentContent(o.metadata, sourceBindings)
    const source = o.metadata.actorSource,
      aid = source.fields.CURRENT_AID
    check(
      typeof aid === 'number' && Number.isInteger(aid) && aid >= -0x80000000 && aid <= 0xffffffff,
      'captured Source current AID required',
    )
    const sourceAid = aid >>> 0,
      family = sourceAid >>> 28
    check(
      source.typeId === 16 &&
        source.type === 'Npc' &&
        [2, 12, 13].includes(family) &&
        ((sourceAid >>> 6) & 31) === 0 &&
        ((sourceAid >>> 14) & 31) === 0,
      'standing Source NPC ART required',
    )
    const read = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(shape, value, key),
      visual = read(o.actor, 'visual'),
      selectors = read(read(visual, 'classes'), 'current'),
      expected = (source.raw.Visual as any)?.classes?.current
    check(expected && typeof expected === 'object', 'captured Source Visual selectors required')
    read(o.actor, 'manager')
    read(o.actor, 'map')
    read(o.actor, 'sourcePath')
    read(o.actor, 'base')
    read(visual, 'getCurrent')
    for (const key of [
      'type',
      'artIdentityVersion',
      'rawId',
      'resourcePath',
      'race',
      'gender',
      'armor',
      'name',
      'shield',
      'weapon',
      'animation',
      'stage',
      'frame',
      'variant',
      'palette',
      'flipped',
    ]) {
      // UniqueNpc MOBs can inherit irrelevant Critter selectors from their
      // genuine PRO. Pin those values, while comparing only fields actually
      // projected by this original ART family.
      const actual = read(selectors, key)
      if (Object.hasOwn(expected, key)) check(actual === expected[key], 'Source Visual selector differs: ' + key)
    }
    const sourceCurrent = () => {
        assertAuthorityRawPlanningData(shape)
        assertOriginalNpcEquipmentContent(o.metadata, sourceBindings)
        assertAuthorityRawPlanningData(shape)
      },
      live = () => {
        check(reader(o.reader) === r, 'rotation reader changed')
        sourceCurrent()
      }
    live()
    const rule = await readCapturedContentJson(r.capture, r.loader, 'rules/OriginalNpcRotation.json')
    live()
    exact(rule, ['format', 'version', 'actors'])
    check(
      rule.format === 'openarcanum-original-npc-rotation' && rule.version === 1,
      'rotation declaration identity required',
    )
    array(rule.actors, 1, 128)
    const declarations = rule.actors.map(row => {
      exact(row, ['actorId', 'sourceSha256', 'prototypeSha256', 'missingArt', 'names', 'standing'])
      path(row.actorId)
      return row
    })
    check(new Set(declarations.map(row => row.actorId)).size === declarations.length, 'unique rotation actors required')
    const matches = declarations.filter(row => row.actorId === source.sourcePath)
    check(matches.length === 1, 'one explicitly declared Source rotation actor required')
    const declaration = matches[0]!
    check(
      declaration.sourceSha256 === source.mobile.sha256 && declaration.prototypeSha256 === source.prototype.sha256,
      'rotation MOB/PRO source identities differ',
    )
    const missingRef = ref(declaration.missingArt, true) as SourceRef
    check(missingRef.sourceEntry.toLowerCase() === 'art/missing.dat', 'native missing.dat required')
    const missing = await bytes(o.reader, missingRef)
    live()
    array(declaration.names, family === 13 ? 1 : 0, family === 13 ? 1 : 0)
    const mes = new Map<string, ReadonlyMap<number, string>>()
    if (family === 13) {
      const namesRef = ref(declaration.names[0], true) as SourceRef
      check(
        namesRef.sourceEntry.toLowerCase() === 'art/unique_npc/unique_npc.mes',
        'native UniqueNpc name table required',
      )
      mes.set('art/unique_npc/unique_npc.mes', parseOriginalMes(await bytes(o.reader, namesRef)))
      live()
    }
    exact(declaration.standing, ['source', 'meta', 'stages'])
    const artRef = ref(declaration.standing.source, true) as SourceRef,
      resolved = resolveOriginalVisualArt(sourceAid, { mes, missingArt: missing }),
      resource = resolved.resourcePath,
      palette = resolved.visual.variant
    check(
      typeof palette === 'number' &&
        Number.isInteger(palette) &&
        palette >= 0 &&
        palette <= 3 &&
        resource.endsWith('/Stand') &&
        artRef.sourceEntry.toLowerCase() === resolved.sourceEntry.toLowerCase() &&
        resolved.visual.type === expected.type &&
        palette === expected.variant,
      'native standing resolution/palette differs',
    )
    const raw = await bytes(o.reader, artRef)
    live()
    const decoded = parseArt(raw, artRef.sourceEntry)
    check(
      decoded.storedRotations === 8 &&
        decoded.header.flags === 0 &&
        decoded.header.framesPerRotation === 1 &&
        decoded.palettes.some(p => p.slot === palette),
      'complete eight-direction static standing ART required',
    )
    const metaRef = ref(declaration.standing.meta),
      meta = await json(o.reader, metaRef)
    live()
    exact(meta, [
      'frameRate',
      'triggerFrame',
      'animated',
      'imageExtension',
      'paletteSlots',
      'frameCount',
      'stageCount',
      'sourceFlags',
    ])
    check(
      metaRef.path === 'Gfx/2D/' + resource + '/Meta.json' &&
        meta.frameRate === decoded.header.fps &&
        meta.triggerFrame === decoded.header.actionFrame &&
        meta.animated === false &&
        meta.imageExtension === 'png' &&
        JSON.stringify(meta.paletteSlots) === JSON.stringify(decoded.palettes.map(p => p.slot)) &&
        meta.frameCount === 1 &&
        meta.stageCount === 8 &&
        meta.sourceFlags === 0,
      'converted standing Meta differs from original ART',
    )
    array(declaration.standing.stages, 8, 8)
    const motions: OriginalNpcStandingArtClip['motions'][number][] = []
    for (let rotation = 0; rotation < 8; rotation++) {
      const row = declaration.standing.stages[rotation]
      exact(row, ['rotation', 'stage', 'texture'])
      check(row.rotation === rotation, 'ordered standing rotations required')
      const stageRef = ref(row.stage),
        textureRef = ref(row.texture),
        prefix = 'Gfx/2D/' + resource + '/' + palette + '/' + ORIGINAL_ART_DIRECTIONS[rotation]
      check(
        stageRef.path === prefix + '/Stage.json' && textureRef.path === prefix + '/Sprite.png',
        'canonical standing atlas paths required',
      )
      const stage = await json(o.reader, stageRef),
        texture = await bytes(o.reader, textureRef)
      live()
      motions.push(validateOriginalArtAtlasStage(stage, texture, decoded, resource, palette, rotation))
    }
    live()
    const content: OriginalNpcRotationArtContent = freeze({
      profile,
      identity: hash(JSON.stringify([declaration, sourceAid, resolved.provenance])),
      sourcePath: source.sourcePath,
      sourceAid,
      resourcePath: resource,
      palette,
      dispose: disposeContent,
    })
    const clip: OriginalNpcStandingArtClip = freeze({
      sourceEntry: artRef.sourceEntry,
      sourceSha256: artRef.sha256,
      resourcePath: resource,
      rawFps: decoded.header.fps,
      actionFrame: decoded.header.actionFrame,
      sourceFlags: decoded.header.flags,
      framesPerRotation: 1,
      motions: freeze(motions),
    })
    contents.set(content, {
      sources: o.sources,
      manager: o.manager,
      map: o.map,
      actor: o.actor,
      metadata: o.metadata,
      shape,
      sourceCurrent,
      clip,
    })
    return content
  } catch (error) {
    disposeAuthorityRawPlanningData(shape)
    throw error
  }
}
