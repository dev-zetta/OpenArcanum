// SPDX-License-Identifier: GPL-3.0-or-later
/** Explicit original NPC combat clips, validated against native ART bytes.
 * This immutable catalog grants no goal, combat flag or word-writing port. */
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { resolveOriginalVisualArt } from '@openarcanum/original-formats/art/OriginalVisualArt'
import { ORIGINAL_ART_DIRECTIONS } from '../../shared/ai/OriginalLocomotion'
import { validateOriginalArtAtlasStage } from './OriginalArtAtlasValidation'
import type { OriginalNpcEquipmentContent, OriginalNpcEquipmentContentBindings } from './OriginalNpcEquipmentContent'
import {
  assertOriginalNpcArtReader,
  readOriginalNpcArtBytes,
  readOriginalNpcArtJson,
  readOriginalNpcArtDeclaration,
  loadOriginalNpcRotationArtContent,
  assertOriginalNpcRotationArtActor,
  assertOriginalNpcRotationArtBindings,
  assertOriginalNpcRotationArtSource,
  assertOriginalActorRotationWord,
  readOriginalNpcStandingArtClip,
  type OriginalNpcRotationArtContent,
  type OriginalNpcRotationArtReader,
} from './OriginalNpcRotationArtContent'

const profile = 'source-npc-combat-art-v1' as const,
  freeze = Object.freeze,
  own = Object.getOwnPropertyDescriptor,
  rotationFrameMask = 0x7f800,
  roleMask = 15 | (31 << 6)
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC combat ART: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_NPC_COMBAT_ART' })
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
function uint(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
    'native DWORD required',
  )
  return value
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
interface FileRef {
  readonly path: string
  readonly bytes: number
  readonly sha256: string
}
interface SourceRef extends FileRef {
  readonly sourceEntry: string
}
function ref(value: unknown, source: true): SourceRef
function ref(value: unknown, source?: false): FileRef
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
interface Bindings extends OriginalNpcEquipmentContentBindings {
  readonly metadata: OriginalNpcEquipmentContent
}
export interface OriginalNpcCombatArtClip {
  readonly requestedAid: number
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly resourcePath: string
  readonly rawFps: number
  readonly actionFrame: number
  readonly sourceFlags: number
  readonly framesPerRotation: number
  readonly motions: readonly (readonly (readonly [number, number])[])[]
}
type Clip = Omit<OriginalNpcCombatArtClip, 'requestedAid'>
export interface OriginalNpcCombatArtContent {
  readonly profile: typeof profile
  readonly identity: string
  readonly sourcePath: string
  readonly sourceAid: number
  readonly resourcePath: string
  readonly palette: number
  dispose(): void
}
interface Content {
  readonly standing: OriginalNpcRotationArtContent
  readonly clips: ReadonlyMap<number, Clip>
}
const contents = new WeakMap<object, Content>()
/** Brand-only dispatch: never consult a supplied profile/getter. */
export function isOriginalNpcCombatArtContent(value: unknown): value is OriginalNpcCombatArtContent {
  return !!value && typeof value === 'object' && !types.isProxy(value) && contents.has(value)
}
function current(value: OriginalNpcCombatArtContent): Content {
  check(isOriginalNpcCombatArtContent(value), 'genuine active combat content required')
  const b = contents.get(value)!
  assertOriginalNpcRotationArtSource(b.standing)
  check(contents.get(value) === b, 'combat content retired during Source read')
  return b
}
function dispose(this: OriginalNpcCombatArtContent): void {
  const b = contents.get(this)
  if (b) {
    contents.delete(this)
    b.standing.dispose()
  }
}
export function assertOriginalNpcCombatArtBindings(content: OriginalNpcCombatArtContent, expected: Bindings): void {
  assertOriginalNpcRotationArtBindings(current(content).standing, expected)
}
export function assertOriginalNpcCombatArtActor(
  content: OriginalNpcCombatArtContent,
  expected: Omit<Bindings, 'sources'>,
): void {
  assertOriginalNpcRotationArtActor(current(content).standing, expected)
}
export function assertOriginalNpcCombatArtSource(content: OriginalNpcCombatArtContent): void {
  current(content)
}
function selected(content: OriginalNpcCombatArtContent, aid: number): Clip {
  const b = current(content),
    word = uint(aid)
  if ((word & ~rotationFrameMask) >>> 0 === (content.sourceAid & ~rotationFrameMask) >>> 0)
    return readOriginalNpcStandingArtClip(b.standing)
  const clip = b.clips.get((word & ~rotationFrameMask) >>> 0)
  check(clip, 'requested word requires an uncaptured original combat clip')
  return clip
}
/**502220 file existence ignores frame bits; frame admission below does not. */
export function validateOriginalNpcCombatArt(content: OriginalNpcCombatArtContent, aid: number): 0 {
  selected(content, aid)
  return 0
}
export function readOriginalNpcCombatArtClip(
  content: OriginalNpcCombatArtContent,
  aid: number,
): OriginalNpcCombatArtClip {
  const clip = selected(content, aid)
  check(((aid >>> 14) & 31) < clip.framesPerRotation, 'requested frame exceeds original combat clip')
  return freeze({ requestedAid: aid, ...clip })
}
// This admitted reaction uses the retail Stun clip as presentation only.
export function readOriginalNpcHitArtClip(
  content: OriginalNpcCombatArtContent,
  standingAid: number,
): OriginalNpcCombatArtClip | null {
  const aid = ((standingAid & ~(roleMask | (31 << 14))) | (23 << 6)) >>> 0
  const clip = current(content).clips.get((aid & ~rotationFrameMask) >>> 0)
  return clip ? freeze({ requestedAid: aid, ...clip }) : null
}
export function assertOriginalNpcCombatArtWord(content: OriginalNpcCombatArtContent, aid: number): void {
  const b = current(content),
    word = uint(aid)
  // Retain the standing owner's original, narrower proof independently.
  if ((word & ~0x3800) >>> 0 === (content.sourceAid & ~0x3800) >>> 0) {
    assertOriginalActorRotationWord(b.standing, word)
    return
  }
  readOriginalNpcCombatArtClip(content, word)
}

/** Cold admission consumes the same captured reader and actual Source tuple
 * as standing rotation. All role resolution is recomputed from missing.dat
 * and MES; a declaration cannot substitute another body/palette or clip. */
export async function loadOriginalNpcCombatArtContent(
  supplied: Bindings & { readonly reader: OriginalNpcRotationArtReader },
): Promise<OriginalNpcCombatArtContent> {
  exact(supplied, ['sources', 'manager', 'map', 'actor', 'metadata', 'reader'])
  const o = freeze({ ...supplied })
  assertOriginalNpcArtReader(o.reader)
  let standing: OriginalNpcRotationArtContent | undefined
  try {
    standing = await loadOriginalNpcRotationArtContent(o)
    const live = () => {
      assertOriginalNpcArtReader(o.reader)
      assertOriginalNpcRotationArtBindings(standing!, o)
    }
    const rule = await readOriginalNpcArtDeclaration(o.reader, 'rules/OriginalNpcCombatArt.json')
    live()
    exact(rule, ['format', 'version', 'actors'])
    check(
      rule.format === 'openarcanum-original-npc-combat-art' && rule.version === 1,
      'combat declaration identity required',
    )
    array(rule.actors, 1, 128)
    const declarations = rule.actors.map(row => {
      exact(row, ['actorId', 'sourceSha256', 'prototypeSha256', 'missingArt', 'names', 'clips'])
      path(row.actorId)
      return row
    })
    check(new Set(declarations.map(row => row.actorId)).size === declarations.length, 'unique combat actors required')
    const matches = declarations.filter(row => row.actorId === standing!.sourcePath)
    check(matches.length === 1, 'one explicitly declared Source combat actor required')
    const d = matches[0]!,
      source = o.metadata.actorSource,
      family = standing.sourceAid >>> 28
    check(
      d.sourceSha256 === source.mobile.sha256 && d.prototypeSha256 === source.prototype.sha256,
      'combat MOB/PRO source identities differ',
    )
    const missingRef = ref(d.missingArt, true)
    check(missingRef.sourceEntry.toLowerCase() === 'art/missing.dat', 'native missing.dat required')
    const missing = await readOriginalNpcArtBytes(o.reader, missingRef)
    live()
    array(d.names, family === 13 ? 1 : 0, family === 13 ? 1 : 0)
    // Monster name-table support will be admitted with its own reviewed slice.
    check(family === 2 || family === 13, 'combat catalog supports captured Critter/UniqueNpc families')
    const mes = new Map<string, ReadonlyMap<number, string>>()
    if (family === 13) {
      const names = ref(d.names[0], true)
      check(names.sourceEntry.toLowerCase() === 'art/unique_npc/unique_npc.mes', 'native UniqueNpc names required')
      mes.set('art/unique_npc/unique_npc.mes', parseOriginalMes(await readOriginalNpcArtBytes(o.reader, names)))
      live()
    }
    array(d.clips, 1, 60)
    const clips = new Map<number, Clip>()
    for (const raw of d.clips) {
      exact(raw, ['weapon', 'animation', 'source', 'meta', 'stages'])
      check(
        typeof raw.weapon === 'number' &&
          Number.isInteger(raw.weapon) &&
          raw.weapon >= 0 &&
          raw.weapon <= 14 &&
          typeof raw.animation === 'number' &&
          ([0, 7, 8, 14, 20, 21, 23].includes(raw.animation) ||
            (raw.weapon === 0 && [17, 18, 19].includes(raw.animation))),
        'explicit standing/throw/attack or unarmed knockdown/recovery/death role required',
      )
      const aid = ((standing.sourceAid & ~roleMask) | raw.weapon | (raw.animation << 6)) >>> 0,
        key = (aid & ~rotationFrameMask) >>> 0
      check(!clips.has(key), 'duplicate combat role')
      const resolved = resolveOriginalVisualArt(aid, { mes, missingArt: missing }),
        artRef = ref(raw.source, true),
        palette = standing.palette,
        resource = resolved.resourcePath
      check(
        artRef.sourceEntry.toLowerCase() === resolved.sourceEntry.toLowerCase() && resolved.visual.variant === palette,
        'combat role resolves to different native ART/palette',
      )
      const art = parseArt(await readOriginalNpcArtBytes(o.reader, artRef), artRef.sourceEntry, {
        trailingData: 'preserve',
      })
      live()
      check(
        art.storedRotations === 8 &&
          art.header.flags === 0 &&
          art.header.framesPerRotation >= 1 &&
          art.header.framesPerRotation <= 32 &&
          art.header.fps >= 1 &&
          art.header.fps <= 1000 &&
          art.palettes.some(p => p.slot === palette),
        'ordinary complete native combat ART required',
      )
      const metaRef = ref(raw.meta),
        meta = await readOriginalNpcArtJson(o.reader, metaRef)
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
          meta.frameRate === art.header.fps &&
          meta.triggerFrame === art.header.actionFrame &&
          meta.animated === false &&
          meta.imageExtension === 'png' &&
          JSON.stringify(meta.paletteSlots) === JSON.stringify(art.palettes.map(p => p.slot)) &&
          meta.frameCount === art.header.framesPerRotation &&
          meta.stageCount === 8 &&
          meta.sourceFlags === 0,
        'converted combat Meta differs from original ART',
      )
      array(raw.stages, 8, 8)
      const motions: (readonly (readonly [number, number])[])[] = []
      for (let rotation = 0; rotation < 8; rotation++) {
        const row = raw.stages[rotation]
        exact(row, ['rotation', 'stage', 'texture'])
        check(row.rotation === rotation, 'ordered combat rotations required')
        const stageRef = ref(row.stage),
          textureRef = ref(row.texture),
          prefix = 'Gfx/2D/' + resource + '/' + palette + '/' + ORIGINAL_ART_DIRECTIONS[rotation]
        check(
          stageRef.path === prefix + '/Stage.json' && textureRef.path === prefix + '/Sprite.png',
          'canonical combat atlas paths required',
        )
        const stage = await readOriginalNpcArtJson(o.reader, stageRef),
          texture = await readOriginalNpcArtBytes(o.reader, textureRef)
        live()
        motions.push(validateOriginalArtAtlasStage(stage, texture, art, resource, palette, rotation))
      }
      clips.set(
        key,
        freeze({
          sourceEntry: artRef.sourceEntry,
          sourceSha256: artRef.sha256,
          resourcePath: resource,
          rawFps: art.header.fps,
          actionFrame: art.header.actionFrame,
          sourceFlags: art.header.flags,
          framesPerRotation: art.header.framesPerRotation,
          motions: freeze(motions),
        }),
      )
    }
    live()
    const content: OriginalNpcCombatArtContent = freeze({
      profile,
      identity: createHash('sha256')
        .update(JSON.stringify([profile, standing.identity, d]))
        .digest('hex'),
      sourcePath: standing.sourcePath,
      sourceAid: standing.sourceAid,
      resourcePath: standing.resourcePath,
      palette: standing.palette,
      dispose,
    })
    contents.set(content, { standing, clips })
    return content
  } catch (error) {
    standing?.dispose()
    throw error
  }
}
