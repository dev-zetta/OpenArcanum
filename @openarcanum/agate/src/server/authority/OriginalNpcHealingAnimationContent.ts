// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import { resolveOriginalVisualArt } from '@openarcanum/original-formats/art/OriginalVisualArt'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import AssetLoader, { assertConstructedAssetLoader } from '../../shared/assets/AssetLoader'
import Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import { ORIGINAL_ART_DIRECTIONS } from '../../shared/ai/OriginalLocomotion'
import { assertActiveContentIdentity, readCapturedContentBytes, readCapturedContentJson } from './ContentIdentity'
import {
  assertOriginalNpcEquipmentContent,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentContentBindings,
} from './OriginalNpcEquipmentContent'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningOwn,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  pinAuthorityRawPlanningAccessor,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

const profile = 'source-npc17102-healing-animation-v1' as const,
  sourceAid = 0xd0102010,
  actionMask = 31 << 6,
  rotationMask = 7 << 11,
  frameMask = 31 << 14,
  mutableMask = actionMask | rotationMask | frameMask,
  apply = Reflect.apply,
  freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  prototypeOf = Object.getPrototypeOf,
  mapGet = Map.prototype.get,
  loadJson = AssetLoader.prototype.loadJsonFile,
  managerAssetLoader = descriptor(Manager.prototype, 'assetLoader')!.get!,
  loaderMethods = (['loadFile', 'loadFileFromDisk', 'isFileExists', 'findInArchives'] as const).map(key => ({
    key,
    value: AssetLoader.prototype[key],
  }))
const hash = (value: Uint8Array | string): string => createHash('sha256').update(value).digest('hex')
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC healing animation content: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_HEALING_ANIMATION_CONTENT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function integer(value: unknown, low: number, high: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= low && value <= high
}
function plain(value: unknown): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !types.isProxy(value) &&
    [Object.prototype, null].includes(prototypeOf(value))
  )
}
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    plain(value) &&
      Reflect.ownKeys(value).length === keys.length &&
      keys.every(key => {
        const d = descriptor(value, key)
        return d && Object.hasOwn(d, 'value')
      }),
    'exact own DATA declaration required',
  )
}
function safePath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    !/[\\:\x00-\x1f\x7f]/.test(value) &&
    value.split('/').every(part => part && part === part.trim() && part !== '.' && part !== '..')
  )
}
interface SourceRef {
  readonly path: string
  readonly sha256: string
  readonly sourceEntry: string
}
function sourceRef(value: unknown): SourceRef {
  exact(value, ['path', 'sha256', 'sourceEntry'])
  check(
    safePath(value.path) &&
      safePath(value.sourceEntry) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256),
    'bounded original byte supplier required',
  )
  return freeze({ path: value.path, sha256: value.sha256, sourceEntry: value.sourceEntry })
}
function canonicalLoader(loader: AssetLoader): void {
  assertConstructedAssetLoader(loader)
  check(
    prototypeOf(loader) === AssetLoader.prototype &&
      loaderMethods.every(
        row =>
          descriptor(loader, row.key) === undefined && descriptor(AssetLoader.prototype, row.key)?.value === row.value,
      ),
    'canonical constructed AssetLoader methods required',
  )
}
export interface OriginalNpcHealingAnimationContentReader {
  readonly profile: 'active-authority-npc-healing-animation-reader-v1'
  dispose(): void
}
interface ReaderBinding {
  readonly loader: AssetLoader
  readonly capture: unknown
}
const readers = new WeakMap<object, ReaderBinding>()
function disposeReader(this: OriginalNpcHealingAnimationContentReader): void {
  readers.delete(this)
}
export function captureOriginalNpcHealingAnimationContentReader(
  capture: unknown,
  loader: AssetLoader,
): OriginalNpcHealingAnimationContentReader {
  canonicalLoader(loader)
  assertActiveContentIdentity(capture, loader, loadJson)
  const reader: OriginalNpcHealingAnimationContentReader = freeze({
    profile: 'active-authority-npc-healing-animation-reader-v1',
    dispose: disposeReader,
  })
  readers.set(reader, { loader, capture })
  return reader
}
function readerBinding(reader: OriginalNpcHealingAnimationContentReader, expected?: AssetLoader): ReaderBinding {
  const b = reader && typeof reader === 'object' && !types.isProxy(reader) ? readers.get(reader) : undefined
  check(b && (expected === undefined || b.loader === expected), 'foreign or disposed active reader')
  canonicalLoader(b.loader)
  assertActiveContentIdentity(b.capture, b.loader, loadJson)
  return b
}
async function bytes(
  reader: OriginalNpcHealingAnimationContentReader,
  row: SourceRef,
  maximum: number,
): Promise<Uint8Array> {
  const b = readerBinding(reader),
    value = await readCapturedContentBytes(b.capture, b.loader, row.path)
  readerBinding(reader, b.loader)
  check(
    value instanceof Uint8Array && value.byteLength <= maximum && hash(value) === row.sha256,
    'source bytes/hash differ: ' + row.path,
  )
  return Uint8Array.from(value)
}
export interface OriginalNpcHealingAnimationBindings extends OriginalNpcEquipmentContentBindings {
  readonly metadata: OriginalNpcEquipmentContent
}
export interface OriginalNpcHealingAnimationFrame {
  readonly frame: number
  readonly width: number
  readonly height: number
  readonly hotspot: Readonly<{ x: number; y: number }>
  readonly motion: Readonly<{ x: number; y: number }>
  readonly rawHeaderWords: readonly number[]
}
/** Immutable byte-backed artwork. It grants no live AID write, frame advance,
 * queue, target, skill permission or client rendering acknowledgement. */
export interface OriginalNpcHealingAnimationClip {
  readonly action: 0 | 12
  readonly requestedAid: number
  readonly resourcePath: string
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly sourceByteLength: number
  readonly rawHeaderWords: readonly number[]
  readonly sourceFlags: number
  readonly rawFps: number
  readonly frameIntervalMs: number
  readonly actionFrame: number
  readonly frameCount: number
  readonly storedRotations: 8
  readonly palette: number
  readonly paletteSlots: readonly number[]
  readonly rotations: readonly Readonly<{
    rotation: number
    direction: string
    frames: readonly OriginalNpcHealingAnimationFrame[]
  }>[]
}
export interface OriginalNpcHealingAnimationContent {
  readonly profile: typeof profile
  readonly identity: string
  readonly sourcePath: string
  readonly prototypeId: 17102
  readonly sourceAid: number
  dispose(): void
}
interface ContentBinding extends OriginalNpcHealingAnimationBindings {
  readonly shape: AuthorityRawPlanningData
  readonly sourceCurrent: () => void
  readonly standing: OriginalNpcHealingAnimationClip
  readonly skill: OriginalNpcHealingAnimationClip
}
const contents = new WeakMap<object, ContentBinding>()
function disposeContent(this: OriginalNpcHealingAnimationContent): void {
  const b = contents.get(this)
  if (!b) return
  contents.delete(this)
  disposeAuthorityRawPlanningData(b.shape)
}
function current(content: OriginalNpcHealingAnimationContent): ContentBinding {
  const b = content && typeof content === 'object' && !types.isProxy(content) ? contents.get(content) : undefined
  check(b, 'foreign or disposed animation content')
  b.sourceCurrent()
  check(contents.get(content) === b, 'animation content disposed during Source review')
  return b
}
export function assertOriginalNpcHealingAnimationContentBindings(
  content: OriginalNpcHealingAnimationContent,
  expected: OriginalNpcHealingAnimationBindings,
): void {
  const b = current(content)
  check(
    b.sources === expected.sources &&
      b.manager === expected.manager &&
      b.map === expected.map &&
      b.actor === expected.actor &&
      b.metadata === expected.metadata,
    'animation content belongs to another Source tuple',
  )
}
export function assertOriginalNpcHealingAnimationContentSource(content: OriginalNpcHealingAnimationContent): void {
  current(content)
}
function actionClip(b: ContentBinding, action: unknown): OriginalNpcHealingAnimationClip {
  check(action === 0 || action === 12, 'only captured Standing0 and skill12 artwork is admitted')
  return action === 0 ? b.standing : b.skill
}
export function readOriginalNpcHealingAnimationClip(
  content: OriginalNpcHealingAnimationContent,
  action: 0 | 12,
): OriginalNpcHealingAnimationClip {
  return actionClip(current(content), action)
}
function word(raw: unknown): asserts raw is number {
  check(integer(raw, 0, 0xffffffff), 'unsigned native ART word required')
}
function matchingWord(content: OriginalNpcHealingAnimationContent, raw: number): void {
  word(raw)
  check(
    (raw & ~mutableMask) >>> 0 === (content.sourceAid & ~mutableMask) >>> 0,
    'captured UniqueNpc body/equipment/palette required',
  )
}
/** Native502220 is file existence, not frame-range validation. Only the two
 * captured successful filename resolutions are represented here. Other words
 * explicitly return native failure0x10; this is not a general ART registry. */
export function validateOriginalNpcHealingAnimationWord(
  content: OriginalNpcHealingAnimationContent,
  raw: number,
): 0 | 0x10 {
  current(content)
  word(raw)
  const action = (raw >>> 6) & 31
  return (raw & ~mutableMask) >>> 0 === (content.sourceAid & ~mutableMask) >>> 0 && (action === 0 || action === 12)
    ? 0
    : 0x10
}
export function readOriginalNpcHealingAnimationWord(
  content: OriginalNpcHealingAnimationContent,
  raw: number,
): Readonly<{
  currentAid: number
  action: 0 | 12
  rotation: number
  frame: number
  clip: OriginalNpcHealingAnimationClip
}> {
  const b = current(content)
  matchingWord(content, raw)
  const action = (raw >>> 6) & 31,
    clip = actionClip(b, action),
    rotation = (raw >>> 11) & 7,
    frame = (raw >>> 14) & 31
  check(frame < clip.frameCount, 'current word frame is outside captured ART')
  return freeze({ currentAid: raw, action: clip.action, rotation, frame, clip })
}
/** Native503E50 familyD: preserve current rotation/frame and all other bits. */
export function withOriginalNpcHealingAnimationAction(
  content: OriginalNpcHealingAnimationContent,
  raw: number,
  action: 0 | 12,
): number {
  const b = current(content)
  matchingWord(content, raw)
  actionClip(b, action)
  return ((raw & 0xfffff83f) | (action << 6)) >>> 0
}
/** Native502930 familyD: negative ->7, values>=8 ->0 (not modulo). */
export function withOriginalNpcHealingAnimationRotation(
  content: OriginalNpcHealingAnimationContent,
  raw: number,
  rotation: number,
): number {
  current(content)
  matchingWord(content, raw)
  check(integer(rotation, -0x80000000, 0x7fffffff), 'native signed rotation required')
  return ((raw & ~rotationMask) | ((rotation < 0 ? 7 : rotation >= 8 ? 0 : rotation) << 11)) >>> 0
}
/** Native502C40 familyD: negative selects last; positive overflow selects0.
 * An action's signed actionFrame sentinel is preserved in the clip, separately. */
export function withOriginalNpcHealingAnimationFrame(
  content: OriginalNpcHealingAnimationContent,
  raw: number,
  frame: number,
): number {
  const b = current(content)
  matchingWord(content, raw)
  check(integer(frame, -0x80000000, 0x7fffffff), 'native signed frame required')
  const clip = actionClip(b, (raw >>> 6) & 31)
  return ((raw & 0xfff83fff) | ((frame < 0 ? clip.frameCount - 1 : frame >= clip.frameCount ? 0 : frame) << 14)) >>> 0
}
function observe<T>(shape: AuthorityRawPlanningData, body: () => T): T {
  assertAuthorityRawPlanningData(shape)
  let value: T | undefined,
    fault: unknown,
    failed = false
  try {
    value = body()
  } catch (error) {
    fault = error
    failed = true
  }
  try {
    assertAuthorityRawPlanningData(shape)
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Healing animation Source review and DATA close failed')
    throw error
  }
  if (failed) throw fault
  return value as T
}
/** Full raw ART is decoded once under its existing64MiB decoded-data bound;
 * only immutable scalar header/frame metadata escapes this function. Pixels,
 * raw buffers and palette arrays are not retained by the content owner. */
async function loadClip(
  reader: OriginalNpcHealingAnimationContentReader,
  declaration: unknown,
  action: 0 | 12,
  missing: Uint8Array,
  names: ReadonlyMap<number, string>,
  live: () => void,
): Promise<OriginalNpcHealingAnimationClip> {
  exact(declaration, ['source'])
  const row = sourceRef(declaration.source),
    requestedAid = ((sourceAid & ~actionMask) | (action << 6)) >>> 0,
    resolved = resolveOriginalVisualArt(requestedAid, {
      mes: new Map([['art/unique_npc/unique_npc.mes', names]]),
      missingArt: missing,
    }),
    name = action === 0 ? 'Stand' : 'Pickpocket',
    resource = 'UniqueNpc/HumanTownsperson/None/Unarmed/' + name
  check(
    resolved.sourceEntry.toLowerCase() === row.sourceEntry.toLowerCase() &&
      resolved.resourcePath === resource &&
      resolved.visual.type === 'UniqueNpc' &&
      resolved.visual.name === 'HumanTownsperson' &&
      resolved.visual.shield === 'None' &&
      resolved.visual.weapon === 'Unarmed' &&
      resolved.visual.animation === name &&
      resolved.visual.variant === 1,
    'native UniqueNpc filename/palette/action normalization differs',
  )
  const raw = await bytes(reader, row, 4 * 1024 * 1024)
  live()
  const decoded = parseArt(raw, row.sourceEntry)
  check(
    decoded.storedRotations === 8 &&
      integer(decoded.header.framesPerRotation, 1, 32) &&
      integer(decoded.header.fps, 1, 0x7fffffff) &&
      decoded.palettes.some(p => p.slot === 1),
    'complete eight-rotation native palette1 ART required',
  )
  const rotations = ORIGINAL_ART_DIRECTIONS.map((direction, rotation) => {
    const frames = decoded.frames.filter(frame => frame.rotation === rotation)
    check(
      frames.length === decoded.header.framesPerRotation && frames.every((frame, index) => frame.frame === index),
      'dense original rotation frames required',
    )
    return freeze({
      rotation,
      direction,
      frames: freeze(
        frames.map(frame =>
          freeze({
            frame: frame.frame,
            width: frame.width,
            height: frame.height,
            hotspot: freeze({ ...frame.hotspot }),
            motion: freeze({ ...frame.motion }),
            rawHeaderWords: freeze([...frame.rawHeaderWords]),
          }),
        ),
      ),
    })
  })
  live()
  return freeze({
    action,
    requestedAid,
    resourcePath: resource,
    sourceEntry: resolved.sourceEntry,
    sourceSha256: row.sha256,
    sourceByteLength: raw.byteLength,
    rawHeaderWords: freeze([...decoded.header.rawWords]),
    sourceFlags: decoded.header.flags,
    rawFps: decoded.header.fps,
    frameIntervalMs: (1000 / decoded.header.fps) >>> 0,
    actionFrame: decoded.header.actionFrame,
    frameCount: decoded.header.framesPerRotation,
    storedRotations: 8,
    palette: 1,
    paletteSlots: freeze(decoded.palettes.map(p => p.slot)),
    rotations: freeze(rotations),
  })
}
/** The selected MOB/PRO identity and its genuine equipment metadata provide
 * Source provenance only. No NPC movement/stat-family enrollment is borrowed. */
export async function loadOriginalNpcHealingAnimationContent(
  supplied: OriginalNpcHealingAnimationBindings & { readonly reader: OriginalNpcHealingAnimationContentReader },
): Promise<OriginalNpcHealingAnimationContent> {
  exact(supplied, ['sources', 'manager', 'map', 'actor', 'metadata', 'reader'])
  const o = freeze({ ...supplied }),
    shape = createAuthorityRawPlanningData()
  try {
    check(
      o.manager instanceof Manager && o.actor instanceof Entity && !types.isProxy(o.manager) && !types.isProxy(o.actor),
      'genuine Source Manager/NPC required',
    )
    const read = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(shape, value, key)
    check(
      prototypeOf(o.manager) === Manager.prototype && descriptor(o.manager, 'assetLoader') === undefined,
      'genuine Manager loader getter without own shadow required',
    )
    pinAuthorityRawPlanningAccessor(shape, Manager.prototype, 'assetLoader', managerAssetLoader)
    // Refuse an own accessor without invoking the genuine prototype getter.
    readAuthorityRawPlanningOwn(shape, o.manager, 'assetLoader')
    const gameEngine = read(o.manager, 'gameEngine'),
      loader = read(gameEngine, 'assetLoader') as AssetLoader
    readerBinding(o.reader, loader)
    assertOriginalNpcEquipmentContent(o.metadata, {
      sources: o.sources,
      manager: o.manager,
      map: o.map,
      actor: o.actor,
    })
    const source = o.metadata.actorSource,
      path = read(o.actor, 'sourcePath'),
      base = read(o.actor, 'base'),
      rawVisual = source.raw.Visual as unknown as Record<string, unknown>,
      rawClasses = rawVisual?.classes,
      expected = plain(rawClasses) ? rawClasses.current : undefined,
      rawAid = source.fields.CURRENT_AID
    check(
      source.type === 'Npc' &&
        source.typeId === 16 &&
        source.prototypeId === 17102 &&
        source.sourcePath === path &&
        read(base, 'type') === 'Npc' &&
        read(base, 'prototype') === 17102 &&
        integer(rawAid, -0x80000000, 0xffffffff) &&
        rawAid >>> 0 === sourceAid &&
        plain(expected) &&
        expected.type === 'UniqueNpc' &&
        expected.name === 'HumanTownsperson' &&
        expected.rawId === sourceAid,
      'genuine Source17102 UniqueNpc D0102010 required',
    )
    const prototype = apply(mapGet, read(o.manager, 'prototypes'), ['17102']) as Entity | undefined
    check(prototype instanceof Entity && !types.isProxy(prototype), 'genuine canonical17102 PRO required')
    const visual = read(o.actor, 'visual'),
      currentVisual = read(read(visual, 'classes'), 'current'),
      canonicalVisual = read(prototype, 'visual'),
      canonicalCurrent = read(read(canonicalVisual, 'classes'), 'current')
    for (const key of [
      'type',
      'artIdentityVersion',
      'name',
      'shield',
      'weapon',
      'animation',
      'stage',
      'frame',
      'variant',
      'rawId',
      'resourcePath',
      'palette',
      'flipped',
    ] as const) {
      check(read(currentVisual, key) === expected[key], 'Source Visual selector differs: ' + key)
      read(canonicalCurrent, key)
    }
    read(o.actor, 'manager')
    read(o.actor, 'map')
    read(prototype, 'manager')
    read(o.manager, 'prototypes')
    read(visual, 'getCurrent')
    read(canonicalVisual, 'getCurrent')
    const sourceCurrent = (): void => {
        observe(shape, () =>
          assertOriginalNpcEquipmentContent(o.metadata, {
            sources: o.sources,
            manager: o.manager,
            map: o.map,
            actor: o.actor,
          }),
        )
        check(
          read(o.actor, 'manager') === o.manager &&
            read(o.actor, 'map') === o.map &&
            read(o.manager, 'gameEngine') === gameEngine &&
            read(gameEngine, 'assetLoader') === loader &&
            apply(mapGet, read(o.manager, 'prototypes'), ['17102']) === prototype,
          'Source animation allocation/loader changed',
        )
        assertAuthorityRawPlanningData(shape)
      },
      live = (): void => {
        readerBinding(o.reader, loader)
        sourceCurrent()
      }
    live()
    const b = readerBinding(o.reader),
      rule = await readCapturedContentJson(b.capture, b.loader, 'rules/OriginalNpcHealingAnimation.json')
    live()
    exact(rule, [
      'format',
      'version',
      'profile',
      'actorId',
      'sourceSha256',
      'prototypeSha256',
      'names',
      'missingArt',
      'animations',
    ])
    check(
      rule.format === 'openarcanum-original-npc-healing-animation' &&
        rule.version === 1 &&
        rule.profile === profile &&
        rule.actorId === path &&
        rule.sourceSha256 === source.mobile.sha256 &&
        rule.prototypeSha256 === source.prototype.sha256,
      'selected Source MOB/PRO declaration differs',
    )
    exact(rule.animations, ['standing', 'skill'])
    const missingRef = sourceRef(rule.missingArt),
      namesRef = sourceRef(rule.names)
    check(
      missingRef.sourceEntry.toLowerCase() === 'art/missing.dat' &&
        namesRef.sourceEntry.toLowerCase() === 'art/unique_npc/unique_npc.mes',
      'exact native filename suppliers required',
    )
    const missing = await bytes(o.reader, missingRef, 1024 * 1024)
    live()
    const namesBytes = await bytes(o.reader, namesRef, 4 * 1024 * 1024)
    live()
    const names = parseOriginalMes(namesBytes)
    const standing = await loadClip(o.reader, rule.animations.standing, 0, missing, names, live),
      skill = await loadClip(o.reader, rule.animations.skill, 12, missing, names, live)
    live()
    const content: OriginalNpcHealingAnimationContent = freeze({
      profile,
      identity: hash(JSON.stringify([rule, standing, skill])),
      sourcePath: path as string,
      prototypeId: 17102,
      sourceAid,
      dispose: disposeContent,
    })
    contents.set(content, {
      sources: o.sources,
      manager: o.manager,
      map: o.map,
      actor: o.actor,
      metadata: o.metadata,
      shape,
      sourceCurrent,
      standing,
      skill,
    })
    return content
  } catch (error) {
    disposeAuthorityRawPlanningData(shape)
    throw error
  }
}
