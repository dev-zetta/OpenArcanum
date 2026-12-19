// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { readOwnedRegistryGenerationMetadata, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
const contentOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  contentOwnedRegistryGet = registryMapGet
import AssetLoader, { assertConstructedAssetLoader } from '../../shared/assets/AssetLoader'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import {
  ORIGINAL_ART_DIRECTIONS,
  type OriginalLocomotionClip,
  type OriginalMovementMode,
} from '../../shared/ai/OriginalLocomotion'
import { parseArt, type DecodedArt } from '@openarcanum/original-formats/art/BinaryArt'
import { resolveOriginalVisualArt } from '@openarcanum/original-formats/art/OriginalVisualArt'
import { assertActiveContentIdentity, readCapturedContentBytes, readCapturedContentJson } from './ContentIdentity'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import {
  assertOriginalObjectLightContent,
  assertOriginalObjectLightOwnerSource,
  type OriginalObjectLightContent,
} from './OriginalObjectLightContent'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'

const loadJson = AssetLoader.prototype.loadJsonFile
const loaderMethods = (['loadFile', 'loadFileFromDisk', 'isFileExists', 'findInArchives'] as const).map(key => ({
  key,
  value: AssetLoader.prototype[key],
}))
function canonicalLoader(loader: AssetLoader): void {
  assertConstructedAssetLoader(loader)
  check(
    Object.getPrototypeOf(loader) === AssetLoader.prototype &&
      loaderMethods.every(
        row =>
          Object.getOwnPropertyDescriptor(loader, row.key) === undefined &&
          Object.getOwnPropertyDescriptor(AssetLoader.prototype, row.key)?.value === row.value,
      ),
    'canonical AssetLoader methods required',
  )
}
const hash = (value: Uint8Array | string): string => createHash('sha256').update(value).digest('hex')
const profile = 'selected-source-npc17106-walk-run-content-v1' as const
const genericProfile = 'source-critter-walk-run-content-v1' as const
const motionMask = (31 << 6) | (7 << 11) | (31 << 14)
function fail(detail: string): never {
  throw Object.assign(new Error(`Original NPC motion content: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_MOTION_CONTENT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value !== null &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain declaration required',
  )
  check(
    Reflect.ownKeys(value).length === keys.length &&
      keys.every(key => {
        const row = Object.getOwnPropertyDescriptor(value, key)
        return row && Object.hasOwn(row, 'value')
      }),
    'exact own declaration fields required',
  )
}
const int = (value: unknown, low: number, high: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= low && value <= high
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part !== '.' && part !== '..')
interface FileRef {
  readonly path: string
  readonly sha256: string
}
interface SourceRef extends FileRef {
  readonly sourceEntry: string
}
function file(value: unknown, source = false): FileRef | SourceRef {
  exact(value, source ? ['path', 'sha256', 'sourceEntry'] : ['path', 'sha256'])
  check(
    safePath(value.path) && typeof value.sha256 === 'string' && /^[a-f0-9]{64}$/.test(value.sha256),
    'bounded file identity required',
  )
  if (source) check(safePath(value.sourceEntry), 'bounded original source entry required')
  return Object.freeze({
    path: value.path,
    sha256: value.sha256,
    ...(source ? { sourceEntry: value.sourceEntry as string } : {}),
  })
}
function sameJson(left: unknown, right: unknown): boolean {
  const canonical = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(canonical)
      : value && typeof value === 'object'
        ? Object.fromEntries(
            Object.keys(value)
              .sort()
              .map(key => [key, canonical((value as Record<string, unknown>)[key])]),
          )
        : value
  return JSON.stringify(canonical(left)) === JSON.stringify(canonical(right))
}

export interface OriginalNpcMotionContentReader {
  readonly profile: 'active-authority-npc-motion-reader-v1'
  dispose(): void
}
interface ReaderBinding {
  readonly loader: AssetLoader
  readonly capture: unknown
}
const readers = new WeakMap<object, ReaderBinding>()
function disposeReader(this: OriginalNpcMotionContentReader): void {
  readers.delete(this)
}
/** An arbitrary callback or Object.create(AssetLoader.prototype) is not this
 * reader. Only the exact constructed loader in an active identity capture is
 * admitted. The content factory additionally joins that loader to its Manager. */
export function captureOriginalNpcMotionContentReader(
  capture: unknown,
  loader: AssetLoader,
): OriginalNpcMotionContentReader {
  canonicalLoader(loader)
  assertActiveContentIdentity(capture, loader, loadJson)
  const reader: OriginalNpcMotionContentReader = Object.freeze({
    profile: 'active-authority-npc-motion-reader-v1',
    dispose: disposeReader,
  })
  readers.set(reader, { loader, capture })
  return reader
}
function readerBinding(reader: OriginalNpcMotionContentReader, expected?: AssetLoader): ReaderBinding {
  const binding = readers.get(reader)
  check(binding && (expected === undefined || binding.loader === expected), 'foreign or disposed captured reader')
  canonicalLoader(binding.loader)
  assertActiveContentIdentity(binding.capture, binding.loader, loadJson)
  return binding
}
async function bytes(reader: OriginalNpcMotionContentReader, row: FileRef, maximum: number): Promise<Uint8Array> {
  const binding = readerBinding(reader),
    value = await readCapturedContentBytes(binding.capture, binding.loader, row.path)
  readerBinding(reader, binding.loader)
  check(
    value instanceof Uint8Array && value.byteLength <= maximum && hash(value) === row.sha256,
    'source bytes/hash differ: ' + row.path,
  )
  return Uint8Array.from(value)
}
async function json(reader: OriginalNpcMotionContentReader, row: FileRef): Promise<unknown> {
  const raw = await bytes(reader, row, 1024 * 1024),
    binding = readerBinding(reader)
  const parsed = JSON.parse(Buffer.from(raw).toString('utf8')),
    value = await readCapturedContentJson(binding.capture, binding.loader, row.path)
  readerBinding(reader, binding.loader)
  check(sameJson(parsed, value), 'captured JSON differs from the verified bytes: ' + row.path)
  return value
}
export interface OriginalNpcMotionContentBindings {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly actor: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly catalog: OriginalSocialCatalog
}
export interface OriginalNpcMotionContent {
  readonly profile: typeof profile | typeof genericProfile
  readonly identity: string
  readonly sourcePath: string
  readonly prototypeId: 17106 | 17262
  readonly sourceAid: number
  readonly bodyType: 0 | 3
  readonly palette: 0 | 1
  dispose(): void
}
interface ContentBinding extends OriginalNpcMotionContentBindings {
  readonly clips: Readonly<Record<OriginalMovementMode, OriginalLocomotionClip>>
  readonly standingFrames?: number
  readonly standingFps?: number
  readonly sourceCurrent: () => void
}
const contents = new WeakMap<object, ContentBinding>()
function disposeContent(this: OriginalNpcMotionContent): void {
  contents.delete(this)
}
/** Private pairing only: no stat/provider/AID read, actor permission or mutable
 * Stand assumption. Future motion operations must authenticate current inputs
 * independently; immutable content remains the same asset after pose changes. */
export function assertOriginalNpcMotionContentBindings(
  content: OriginalNpcMotionContent,
  expected: OriginalNpcMotionContentBindings,
): void {
  const binding = contents.get(content)
  check(
    binding &&
      binding.manager === expected.manager &&
      binding.map === expected.map &&
      binding.player === expected.player &&
      binding.actor === expected.actor &&
      binding.scripts === expected.scripts &&
      binding.catalog === expected.catalog,
    'content belongs to another source world or was disposed',
  )
}
export function readOriginalNpcMotionClip(
  content: OriginalNpcMotionContent,
  gait: OriginalMovementMode,
): OriginalLocomotionClip {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  check(gait === 'walk' || gait === 'run', 'unadmitted gait')
  return binding.clips[gait]
}
export function assertOriginalNpcMotionContentSource(content: OriginalNpcMotionContent): void {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  binding.sourceCurrent()
}
/** Reached idle rotation requires a complete raw-ART-backed Standing family.
 * Metadata alone or a copied content object never grants another facing. */
export function assertOriginalNpcMotionStandingWord(content: OriginalNpcMotionContent, raw: number): void {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  binding.sourceCurrent()
  check(
    binding.standingFrames !== undefined && binding.standingFrames > 0,
    'byte-backed Standing rotation proof required',
  )
  check(
    Number.isInteger(raw) &&
      raw >= 0 &&
      raw <= 0xffffffff &&
      (raw & ~0x3800) >>> 0 === (content.sourceAid & ~0x3800) >>> 0,
    'captured source idle Standing word required',
  )
}
/** 42BD40/5030B0 consumes the actual Standing ART rate after selecting frame0.
 * Keep that rate separate from Walk/Run and from a guessed render timer. This
 * immutable asset read grants no current-word write or Queue capability.
 * Missing ART remains unsupported; the native failed-query fallback100 is not
 * a replacement for evidence in this captured-success profile. */
export function readOriginalNpcMotionStandingTiming(
  content: OriginalNpcMotionContent,
  raw: number,
): Readonly<{ rawFps: number; frameIntervalMs: number }> {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  assertOriginalNpcMotionStandingWord(content, raw)
  check(contents.get(content) === binding, 'Standing source content expired during review')
  const rawFps = binding.standingFps
  check(
    typeof rawFps === 'number' && Number.isInteger(rawFps) && rawFps >= 1 && rawFps <= 0xffffffff,
    'byte-backed Standing rate required',
  )
  // Positive native unsigned division; a rate above1000 yields zero here.
  // The common scheduler separately maps a zero delay to its native minimum.
  return Object.freeze({ rawFps, frameIntervalMs: (1000 / rawFps) >>> 0 })
}
/** A retarget at a genuine segment center can retain Walk/Run frameN while
 * goal35 turns. Validate that exact frame in the selected rotation's original
 * clip; replacing it with Standing would change the native current word. */
export function assertOriginalNpcMotionRotationWord(content: OriginalNpcMotionContent, raw: number): void {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  binding.sourceCurrent()
  check(
    Number.isInteger(raw) &&
      raw >= 0 &&
      raw <= 0xffffffff &&
      (raw & ~motionMask) >>> 0 === (content.sourceAid & ~motionMask) >>> 0,
    'captured source rotation word required',
  )
  const animation = (raw >>> 6) & 31,
    rotation = (raw >>> 11) & 7,
    frame = (raw >>> 14) & 31
  if (animation === 0) {
    assertOriginalNpcMotionStandingWord(content, raw)
    return
  }
  check(animation === 1 || animation === 6, 'rotation requires Standing, Walk or Run')
  const clip = binding.clips[animation === 1 ? 'walk' : 'run']
  check(frame < clip.motions[rotation]!.length, 'byte-backed current gait rotation frame required')
}
function validateStage(
  value: unknown,
  decoded: DecodedArt,
  resource: string,
  rotation: number,
  texture: Uint8Array,
  palette: number,
): readonly (readonly [number, number])[] {
  exact(value, ['frames', 'meta'])
  exact(value.meta, ['image', 'size', 'scale'])
  exact(value.meta.size, ['w', 'h'])
  check(
    value.meta.image === 'Sprite.png' &&
      value.meta.scale === '1' &&
      int(value.meta.size.w, 1, 4096) &&
      int(value.meta.size.h, 1, 4096),
    'bounded atlas geometry required',
  )
  check(
    texture.byteLength >= 33 &&
      Buffer.from(texture.subarray(0, 8)).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
      Buffer.from(texture.subarray(12, 16)).toString('ascii') === 'IHDR' &&
      new DataView(texture.buffer, texture.byteOffset).getUint32(16) === value.meta.size.w &&
      new DataView(texture.buffer, texture.byteOffset).getUint32(20) === value.meta.size.h &&
      texture[24] === 8 &&
      texture[25] === 3,
    'source palette PNG header/extent differs',
  )
  const direction = ORIGINAL_ART_DIRECTIONS[rotation]!,
    frames = decoded.frames.filter(frame => frame.rotation === rotation),
    atlasWidth = value.meta.size.w,
    atlasHeight = value.meta.size.h
  check(
    value.frames &&
      typeof value.frames === 'object' &&
      !types.isProxy(value.frames) &&
      Reflect.ownKeys(value.frames).length === frames.length,
    'complete source frame keys required',
  )
  const stageFrames = value.frames
  return Object.freeze(
    frames.map(frame => {
      const key = `${resource}/${palette}/${direction}/${frame.frame}`,
        descriptor = Object.getOwnPropertyDescriptor(stageFrames, key)
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'contiguous source frame key required')
      const row: unknown = descriptor.value
      exact(row, ['frame', 'center', 'delta', 'sourceSize', 'trimmed', 'rotated'])
      exact(row.frame, ['x', 'y', 'w', 'h'])
      exact(row.center, ['x', 'y'])
      exact(row.delta, ['x', 'y'])
      exact(row.sourceSize, ['w', 'h'])
      check(
        row.trimmed === false &&
          row.rotated === false &&
          row.frame.w === frame.width &&
          row.frame.h === frame.height &&
          row.sourceSize.w === frame.width &&
          row.sourceSize.h === frame.height &&
          row.center.x === frame.hotspot.x &&
          row.center.y === frame.hotspot.y &&
          row.delta.x === frame.motion.x &&
          row.delta.y === frame.motion.y &&
          int(row.frame.x, 0, 4095) &&
          int(row.frame.y, 0, 4095) &&
          row.frame.x + frame.width <= atlasWidth &&
          row.frame.y + frame.height <= atlasHeight,
        'Stage motion/geometry differs from parsed ART',
      )
      return Object.freeze([frame.motion.x, frame.motion.y]) as readonly [number, number]
    }),
  )
}

/** Each admitted source MOB retains its checked body/equipment/palette identity.
 * Clips grant immutable artwork only, never an NPC goal or live writer. The
 * legacy declaration remains Human-only; the generic declaration is bounded by
 * per-allocation captured MOB/PRO identity and the two reviewed stat families. */
export async function loadOriginalNpcMotionContent(
  supplied: OriginalNpcMotionContentBindings & {
    readonly reader: OriginalNpcMotionContentReader
    readonly lightContent: OriginalObjectLightContent
  },
): Promise<OriginalNpcMotionContent> {
  const o = Object.freeze({ ...supplied })
  check(
    o.manager instanceof Manager &&
      o.actor instanceof Entity &&
      o.player instanceof Entity &&
      o.scripts instanceof AuthorityScripts &&
      !types.isProxy(o.manager) &&
      !types.isProxy(o.actor) &&
      !types.isProxy(o.player),
    'genuine source allocations required',
  )
  const loader = o.manager.assetLoader
  assertOriginalSocialCatalog(o.catalog)
  assertOriginalObjectLightContent(o.lightContent)
  readerBinding(o.reader, loader)
  const actor = o.actor,
    sourcePath = actor.sourcePath,
    source = originalSocialActor(o.catalog, sourcePath),
    derived = deriveReviewedOriginalOrdinaryStats(o.catalog, sourcePath),
    owners = o.lightContent.owners.filter(row => row.sourcePath === sourcePath),
    lease = Manager.prototype.captureEntityAllocation.call(o.manager, actor as unknown as Entity)
  const human =
      source.prototype === 17106 &&
      derived.profile === 'source-human-lukan84-64' &&
      derived.effectIds.length === 2 &&
      derived.effectIds[0] === 84 &&
      derived.effectIds[1] === 64,
    halfOgre =
      source.prototype === 17262 &&
      derived.profile === 'source-halfogre-hench85-71' &&
      derived.effectIds.length === 2 &&
      derived.effectIds[0] === 85 &&
      derived.effectIds[1] === 71
  check(
    source.role === 'source' && source.type === 'Npc' && (human || halfOgre),
    'reviewed source NPC body/stat family required',
  )
  check(owners.length === 1, 'one exact source NPC light owner required')
  const owner = owners[0]!
  check(
    owner.kind === 'source' &&
      owner.type === 'Npc' &&
      owner.typeId === 16 &&
      owner.prototypeId === source.prototype &&
      (owner.currentAid & ~motionMask) >>> 0 === (human ? 0x28100010 : 0x2b200000) &&
      ((owner.currentAid >>> 6) & 31) === 0 &&
      ((owner.currentAid >>> 14) & 31) === 0 &&
      owner.mapId === o.map.id &&
      owner.converted.prototype !== null,
    'exact captured Human Villager or HalfOgre Leather idle source pose required',
  )
  const prototypeId = source.prototype as 17106 | 17262,
    sourceAid = owner.currentAid,
    palette = (human ? 1 : 0) as 0 | 1,
    bodyType = (human ? 0 : 3) as 0 | 3
  // Capture only the genuine loader Visual/PRO selector graph. Runtime motion
  // never writes it, and later checks do not follow a replaced edge.
  const fields: { object: object; key: PropertyKey; descriptor: PropertyDescriptor | undefined }[] = [],
    nodes: { object: object; prototype: object | null }[] = [],
    seen = new Map<object, Set<PropertyKey>>()
  const inspect = (object: object, key: PropertyKey, depth = 0): void => {
      check(depth <= 16 && fields.length < 2048 && nodes.length < 128, 'bounded source Visual graph required')
      let keys = seen.get(object)
      if (!keys) {
        keys = new Set()
        seen.set(object, keys)
        nodes.push({ object, prototype: Object.getPrototypeOf(object) })
      }
      if (keys.has(key)) return
      keys.add(key)
      const descriptor = Object.getOwnPropertyDescriptor(object, key)
      check(!descriptor || Object.hasOwn(descriptor, 'value'), 'source Visual DATA selector required')
      fields.push({ object, key, descriptor })
      const parent = Object.getPrototypeOf(object)
      if (parent) inspect(parent, key, depth + 1)
      if (key !== '_prototype') inspect(object, '_prototype', depth + 1)
      const inherited = Object.getOwnPropertyDescriptor(object, '_prototype')?.value
      if (inherited && typeof inherited === 'object') inspect(inherited, key, depth + 1)
    },
    pin = (object: object, key: PropertyKey): unknown => {
      inspect(object, key)
      return Reflect.get(object, key)
    },
    object = (value: unknown): object => {
      check(value !== null && typeof value === 'object', 'actual Visual graph required')
      return value
    }
  const prototype = Map.prototype.get.call(o.manager.prototypes, String(prototypeId)) as Entity | undefined
  check(prototype instanceof Entity && prototype.manager === o.manager, 'canonical source NPC PRO required')
  for (const key of ['manager', 'id', 'sourcePath', 'base', 'visual', 'prototype'] as const) pin(actor, key)
  for (const key of ['manager', 'base', 'visual'] as const) pin(prototype, key)
  const visual = object(pin(actor, 'visual')),
    canonicalVisual = object(pin(prototype, 'visual')),
    current = object(pin(object(pin(visual, 'classes')), 'current')),
    canonical = object(pin(object(pin(canonicalVisual, 'classes')), 'current')),
    expected = owner.converted.currentArt
  check(
    expected &&
      expected.type === 'Critter' &&
      expected.rawId === sourceAid &&
      expected.race === (human ? 'Human' : 'HalfOgre') &&
      expected.gender === 'Male' &&
      expected.armor === (human ? 'Villager' : 'Leather') &&
      expected.shield === 'None' &&
      expected.weapon === 'Unarmed' &&
      expected.animation === 'Stand' &&
      expected.frame === 0 &&
      expected.variant === palette,
    'captured source NPC current ART required',
  )
  const rootResource = [
    'Critter',
    expected.race,
    expected.gender,
    expected.armor,
    expected.shield,
    expected.weapon,
  ].join('/')
  for (const key of ['getCurrent'] as const) {
    pin(visual, key)
    pin(canonicalVisual, key)
  }
  for (const key of [
    'type',
    'artIdentityVersion',
    'rawId',
    'resourcePath',
    'race',
    'gender',
    'armor',
    'shield',
    'weapon',
    'animation',
    'stage',
    'frame',
    'variant',
    'palette',
    'flipped',
  ] as const) {
    check(pin(current, key) === expected[key], 'source NPC Visual selector differs: ' + key)
    pin(canonical, key)
  }
  const sourceCurrent = (): void => {
    assertOriginalSocialCatalog(o.catalog)
    for (const row of fields) {
      const a = row.descriptor,
        b = Object.getOwnPropertyDescriptor(row.object, row.key)
      check(
        a === undefined
          ? b === undefined
          : b !== undefined &&
              a.value === b.value &&
              a.get === b.get &&
              a.set === b.set &&
              a.writable === b.writable &&
              a.configurable === b.configurable &&
              a.enumerable === b.enumerable,
        'immutable source Visual selector changed',
      )
    }
    for (const row of nodes)
      check(Object.getPrototypeOf(row.object) === row.prototype, 'immutable source Visual prototype changed')
    check(
      Map.prototype.get.call(o.manager.prototypes, String(prototypeId)) === prototype,
      'canonical source NPC PRO changed',
    )
    check(
      lease.isCurrent() &&
        (contentOwnedRegistryMetadata(o.manager.entities)
          ? contentOwnedRegistryGet(o.manager.entities, actor.id)
          : Map.prototype.get.call(o.manager.entities, actor.id)) === actor &&
        actor.manager === o.manager &&
        actor.map === o.map &&
        actor.sourcePath === sourcePath &&
        actor.base.type === 'Npc' &&
        actor.base.prototype === prototypeId &&
        readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map,
      'NPC motion source allocation or world changed',
    )
    assertOriginalObjectLightOwnerSource(owner, actor as unknown as Entity, o.manager)
  }
  const live = (): void => {
    readerBinding(o.reader, loader)
    check(o.manager.assetLoader === loader, 'Manager loader changed')
    sourceCurrent()
  }
  live()
  const r = readerBinding(o.reader),
    rule = await readCapturedContentJson(r.capture, r.loader, 'rules/OriginalNpcMotion.json')
  live()
  exact(rule, ['format', 'version', 'profile', 'actors'])
  check(
    rule.format === 'openarcanum-original-npc-motion' &&
      rule.version === 1 &&
      (rule.profile === profile || rule.profile === genericProfile) &&
      Array.isArray(rule.actors) &&
      !types.isProxy(rule.actors) &&
      Object.getPrototypeOf(rule.actors) === Array.prototype &&
      rule.actors.length >= 1 &&
      rule.actors.length <= (rule.profile === profile ? 3 : 128) &&
      Reflect.ownKeys(rule.actors).length === rule.actors.length + 1,
    'explicit bounded NPC motion declaration required',
  )
  check(
    rule.profile !== profile || (human && sourceAid === 0x28103010),
    'legacy selected declaration retains its original Human17106 admission',
  )
  const rows = rule.actors.map(row => {
    exact(row, ['actorId', 'sourceSha256', 'prototypeSha256', 'missingArt', 'clips'])
    check(safePath(row.actorId), 'source actor path required')
    return row
  })
  check(new Set(rows.map(row => row.actorId)).size === rows.length, 'unique NPC motion declarations required')
  const selected = rows.filter(row => row.actorId === sourcePath)
  check(selected.length === 1, 'declared source NPC required')
  const row = selected[0]!
  check(
    row.sourceSha256 === owner.envelope.record.sourceSha256 &&
      row.prototypeSha256 === owner.envelope.prototype.sourceSha256,
    'NPC source MOB/PRO motion declaration differs',
  )
  const hasStanding = row.clips !== null && typeof row.clips === 'object' && Object.hasOwn(row.clips, 'standing')
  exact(row.clips, hasStanding ? ['walk', 'run', 'standing'] : ['walk', 'run'])
  const missing = file(row.missingArt, true) as SourceRef
  check(missing.sourceEntry === 'art/missing.dat', 'original missing.dat required')
  const missingBytes = await bytes(o.reader, missing, 1024 * 1024)
  live()
  const clips = {} as Record<OriginalMovementMode, OriginalLocomotionClip>,
    evidence: unknown[] = [owner.envelope.record, owner.envelope.prototype, rule, missing]
  let standingFrames: number | undefined, standingFps: number | undefined
  const requests: readonly (readonly [OriginalMovementMode | 'standing', number])[] = [
    ['walk', 1],
    ['run', 6],
    ...(hasStanding ? [['standing', 0] as const] : []),
  ]
  for (const [gait, animation] of requests) {
    const declaration = row.clips[gait]
    exact(declaration, ['source', 'meta', 'stages'])
    const sourceFile = file(declaration.source, true) as SourceRef,
      requested = ((owner.currentAid & ~(31 << 6)) | (animation << 6)) >>> 0,
      resolved = resolveOriginalVisualArt(requested, { mes: new Map(), missingArt: missingBytes }),
      animationName = gait === 'walk' ? 'Walk' : gait === 'run' ? 'Run' : 'Stand',
      resource = `${rootResource}/${animationName}`
    check(
      resolved.resourcePath === resource &&
        sourceFile.sourceEntry.toLowerCase() === resolved.sourceEntry.toLowerCase() &&
        resolved.visual.variant === palette &&
        resolved.visual.animation === animationName,
      'source NPC gait/body/palette/fallback differs',
    )
    const raw = await bytes(o.reader, sourceFile, 4 * 1024 * 1024)
    live()
    const decoded = parseArt(raw, sourceFile.sourceEntry)
    check(
      decoded.header.flags === (gait === 'standing' ? 0 : 2) &&
        decoded.storedRotations === 8 &&
        (gait === 'standing' ? decoded.header.framesPerRotation === 1 : int(decoded.header.framesPerRotation, 1, 32)) &&
        int(decoded.header.fps, 1, 0xffffffff) &&
        decoded.palettes.some(row => row.slot === palette),
      'ordinary source-palette eight-rotation ART required',
    )
    const metaRef = file(declaration.meta),
      meta = await json(o.reader, metaRef)
    live()
    check(metaRef.path === `Gfx/2D/${resource}/Meta.json`, 'canonical NPC Meta path required')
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
      meta.frameRate === decoded.header.fps &&
        meta.triggerFrame === decoded.header.actionFrame &&
        meta.animated === (gait !== 'standing') &&
        meta.imageExtension === 'png' &&
        sameJson(
          meta.paletteSlots,
          decoded.palettes.map(palette => palette.slot),
        ) &&
        meta.frameCount === decoded.header.framesPerRotation &&
        meta.stageCount === 8 &&
        meta.sourceFlags === (gait === 'standing' ? 0 : 2),
      'NPC Meta differs from parsed source ART',
    )
    check(
      Array.isArray(declaration.stages) &&
        !types.isProxy(declaration.stages) &&
        Object.getPrototypeOf(declaration.stages) === Array.prototype &&
        declaration.stages.length === 8 &&
        Reflect.ownKeys(declaration.stages).length === 9,
      'eight dense NPC source stages required',
    )
    const motions = []
    for (let rotation = 0; rotation < 8; rotation++) {
      const stage = declaration.stages[rotation]
      exact(stage, ['rotation', 'stage', 'texture'])
      check(stage.rotation === rotation, 'ordered physical rotations required')
      const stageRef = file(stage.stage),
        textureRef = file(stage.texture),
        prefix = `Gfx/2D/${resource}/${palette}/${ORIGINAL_ART_DIRECTIONS[rotation]}`
      check(
        stageRef.path === prefix + '/Stage.json' && textureRef.path === prefix + '/Sprite.png',
        'canonical source-palette stage paths required',
      )
      const value = await json(o.reader, stageRef),
        texture = await bytes(o.reader, textureRef, 16 * 1024 * 1024)
      live()
      motions.push(validateStage(value, decoded, resource, rotation, texture, palette))
      evidence.push([gait, rotation, stageRef, textureRef])
    }
    if (gait === 'standing') {
      standingFrames = decoded.header.framesPerRotation
      standingFps = decoded.header.fps
    } else clips[gait] = Object.freeze({ rawFps: decoded.header.fps, motions: Object.freeze(motions) })
    evidence.push([gait, requested, sourceFile, metaRef, resolved.provenance])
  }
  live()
  const content: OriginalNpcMotionContent = Object.freeze({
    profile: rule.profile,
    identity: hash(JSON.stringify(evidence)),
    sourcePath,
    prototypeId,
    sourceAid,
    bodyType,
    palette,
    dispose: disposeContent,
  })
  contents.set(content, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    actor: o.actor,
    scripts: o.scripts,
    catalog: o.catalog,
    clips: Object.freeze(clips),
    ...(standingFrames === undefined ? {} : { standingFrames, standingFps }),
    sourceCurrent,
  })
  return content
}
