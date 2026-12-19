import { decodeCritterArtId } from '@openarcanum/original-formats/art/CritterArtId'
// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { validateOriginalArtAtlasStage, OriginalArtAtlasValidationError } from './OriginalArtAtlasValidation'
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
import type AuthorityOriginalPcMotionInputs from './AuthorityOriginalPcMotionInputs'
import type AuthorityOriginalCurrentAid from './AuthorityOriginalCurrentAid'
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
const profile = 'selected-source-pc16086-walk-run-content-v1' as const
const rootResource = 'Critter/Human/Male/Underwear/None/Unarmed'
function fail(detail: string): never {
  throw Object.assign(new Error(`Original PC motion content: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_PC_MOTION_CONTENT',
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

export interface OriginalPcMotionContentReader {
  readonly profile: 'active-authority-pc-motion-reader-v1'
  dispose(): void
}
interface ReaderBinding {
  readonly loader: AssetLoader
  readonly capture: unknown
}
const readers = new WeakMap<object, ReaderBinding>()
function disposeReader(this: OriginalPcMotionContentReader): void {
  readers.delete(this)
}
/** An arbitrary callback or Object.create(AssetLoader.prototype) is not this
 * reader. Only the exact constructed loader in an active identity capture is
 * admitted. The content factory additionally joins that loader to its Manager. */
export function captureOriginalPcMotionContentReader(
  capture: unknown,
  loader: AssetLoader,
): OriginalPcMotionContentReader {
  canonicalLoader(loader)
  assertActiveContentIdentity(capture, loader, loadJson)
  const reader: OriginalPcMotionContentReader = Object.freeze({
    profile: 'active-authority-pc-motion-reader-v1',
    dispose: disposeReader,
  })
  readers.set(reader, { loader, capture })
  return reader
}
function readerBinding(reader: OriginalPcMotionContentReader, expected?: AssetLoader): ReaderBinding {
  const binding = readers.get(reader)
  check(binding && (expected === undefined || binding.loader === expected), 'foreign or disposed captured reader')
  canonicalLoader(binding.loader)
  assertActiveContentIdentity(binding.capture, binding.loader, loadJson)
  return binding
}
async function bytes(reader: OriginalPcMotionContentReader, row: FileRef, maximum: number): Promise<Uint8Array> {
  const binding = readerBinding(reader),
    value = await readCapturedContentBytes(binding.capture, binding.loader, row.path)
  readerBinding(reader, binding.loader)
  check(
    value instanceof Uint8Array && value.byteLength <= maximum && hash(value) === row.sha256,
    'source bytes/hash differ: ' + row.path,
  )
  return Uint8Array.from(value)
}
async function json(reader: OriginalPcMotionContentReader, row: FileRef): Promise<unknown> {
  const raw = await bytes(reader, row, 1024 * 1024),
    binding = readerBinding(reader)
  const parsed = JSON.parse(Buffer.from(raw).toString('utf8')),
    value = await readCapturedContentJson(binding.capture, binding.loader, row.path)
  readerBinding(reader, binding.loader)
  check(sameJson(parsed, value), 'captured JSON differs from the verified bytes: ' + row.path)
  return value
}
export interface OriginalPcMotionContentBindings {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly currentAid: AuthorityOriginalCurrentAid
}
export interface OriginalPcMotionContent {
  readonly profile: typeof profile
  readonly identity: string
  readonly sourcePath: '16086.json'
  readonly prototypeId: 16086
  dispose(): void
}
export interface OriginalPcCombatStandArt {
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly resolvedResourcePath: string
  readonly rawFps: number
  readonly sourceFlags: 0
  readonly actionFrame: number
  readonly framesPerRotation: number
}
export type OriginalPcDeathAnimation = 7 | 17 | 18 | 19
export interface OriginalPcDeathArt extends OriginalPcCombatStandArt {
  readonly animation: OriginalPcDeathAnimation
}
export type OriginalPcAttackAnimation = 20 | 21
export interface OriginalPcAttackArt extends OriginalPcCombatStandArt {
  readonly animation: OriginalPcAttackAnimation
}
export interface OriginalPcVaultArt extends Omit<OriginalPcCombatStandArt, 'sourceFlags'> {
  readonly sourceFlags: 2
  readonly animation: 13
}
interface VaultClip {
  readonly art: OriginalPcVaultArt
  readonly motions: readonly (readonly (readonly [number, number])[])[]
}
interface AttackClip {
  readonly art: OriginalPcAttackArt
  readonly motions: readonly (readonly (readonly [number, number])[])[]
}
interface DeathClip {
  readonly art: OriginalPcDeathArt
  readonly motions: readonly (readonly (readonly [number, number])[])[]
}
interface ContentBinding extends OriginalPcMotionContentBindings {
  readonly clips: Readonly<Record<OriginalMovementMode, OriginalLocomotionClip>>
  readonly movementActionFrames: Readonly<Record<OriginalMovementMode, number>>
  readonly combatMotion: boolean
  readonly unarmedStand?: OriginalPcCombatStandArt
  readonly combatStand?: OriginalPcCombatStandArt
  readonly standMotions?: readonly (readonly (readonly [number, number])[])[]
  readonly stunned?: OriginalPcCombatStandArt
  readonly stunMotions?: readonly (readonly (readonly [number, number])[])[]
  readonly getUp?: OriginalPcCombatStandArt
  readonly getUpMotions?: readonly (readonly (readonly [number, number])[])[]
  readonly death?: Readonly<Record<OriginalPcDeathAnimation, DeathClip>>
  readonly attack?: Readonly<Record<OriginalPcAttackAnimation, AttackClip>>
  readonly daggerAttack: Readonly<Partial<Record<OriginalPcAttackAnimation, AttackClip>>>
  readonly vault?: VaultClip
}
const contents = new WeakMap<object, ContentBinding>()
function disposeContent(this: OriginalPcMotionContent): void {
  contents.delete(this)
}
/** Private pairing only: no stat/provider/AID read, actor permission or mutable
 * Stand assumption. Future motion operations must authenticate current inputs
 * independently; immutable content remains the same asset after pose changes. */
export function assertOriginalPcMotionContentBindings(
  content: OriginalPcMotionContent,
  expected: OriginalPcMotionContentBindings,
): void {
  const binding = contents.get(content)
  check(
    binding &&
      binding.manager === expected.manager &&
      binding.map === expected.map &&
      binding.player === expected.player &&
      binding.currentAid === expected.currentAid,
    'content belongs to another source world or was disposed',
  )
}
export function readOriginalPcMotionClip(
  content: OriginalPcMotionContent,
  gait: OriginalMovementMode,
  weapon: 0 | 1 = 0,
): OriginalLocomotionClip {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  check(gait === 'walk' || gait === 'run', 'unadmitted gait')
  check(weapon === 0 || (weapon === 1 && binding.combatMotion), 'PC weapon selection has no captured motion fallback')
  return binding.clips[gait]
}
/** A metadata lookup only. A caller still needs the genuine PC CurrentAid
 * writer and Source invocation before changing the actor's current word. */
export function readOriginalPcCombatStandArt(content: OriginalPcMotionContent, aid: number): OriginalPcCombatStandArt {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  check(
    int(aid, 0, 0xffffffff) && (aid & ~0x7f800) >>> 0 === 0x28000001,
    'only the captured PC Default/Stand body, weapon and palette are admitted',
  )
  const clip = binding.combatStand
  check(clip && ((aid >>> 14) & 31) < clip.framesPerRotation, 'PC combat stand or requested frame is unavailable')
  return clip
}
/** The exit branch of4B3F80 reads Unarmed/Stand. Default/Stand is a
 * different original ART and cannot stand in for its metadata or pixels. */
export function readOriginalPcUnarmedStandArt(content: OriginalPcMotionContent, aid: number): OriginalPcCombatStandArt {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  check(int(aid, 0, 0xffffffff) && (aid & ~0x7f800) >>> 0 === 0x28000000, 'only captured PC Unarmed/Stand is admitted')
  const clip = binding.unarmedStand
  check(clip && ((aid >>> 14) & 31) < clip.framesPerRotation, 'PC Unarmed/Stand or requested frame is unavailable')
  return clip
}
/** Exact captured raw-frame delta. No supplied motion DTO can obtain this read. */
export function readOriginalPcCombatStandDelta(
  content: OriginalPcMotionContent,
  aid: number,
): readonly [number, number] {
  readOriginalPcCombatStandArt(content, aid)
  const delta = contents.get(content)!.standMotions?.[(aid >>> 11) & 7]?.[(aid >>> 14) & 31]
  check(delta, 'captured PC Stand frame delta unavailable')
  return delta
}
/** Actual original animation23 metadata. This read grants no player writer. */
export function readOriginalPcStunArt(content: OriginalPcMotionContent, aid: number): OriginalPcCombatStandArt {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  check(
    int(aid, 0, 0xffffffff) && (aid & ~0x7f800) >>> 0 === 0x280005c1,
    'only the captured PC Default/Stunned body, weapon and palette are admitted',
  )
  const clip = binding.stunned
  check(clip && ((aid >>> 14) & 31) < clip.framesPerRotation, 'PC Stunned or requested frame is unavailable')
  return clip
}
export function readOriginalPcStunDelta(content: OriginalPcMotionContent, aid: number): readonly [number, number] {
  readOriginalPcStunArt(content, aid)
  const delta = contents.get(content)!.stunMotions?.[(aid >>> 11) & 7]?.[(aid >>> 14) & 31]
  check(delta, 'captured PC Stunned frame delta unavailable')
  return delta
}
/** Original animation8 has its own source, pixels and raw motion. Reading it
 * grants no knockdown/GetUp invocation or CurrentAid/physical-pose writer. */
export function readOriginalPcGetUpArt(content: OriginalPcMotionContent, aid: number): OriginalPcCombatStandArt {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  check(
    int(aid, 0, 0xffffffff) && (aid & ~0x7f800) >>> 0 === 0x28000200,
    'only the captured PC Unarmed/GetUp body, weapon and palette are admitted',
  )
  const clip = binding.getUp
  check(clip && ((aid >>> 14) & 31) < clip.framesPerRotation, 'PC GetUp or requested frame is unavailable')
  return clip
}
export function readOriginalPcGetUpDelta(content: OriginalPcMotionContent, aid: number): readonly [number, number] {
  readOriginalPcGetUpArt(content, aid)
  const delta = contents.get(content)!.getUpMotions?.[(aid >>> 11) & 7]?.[(aid >>> 14) & 31]
  check(delta, 'captured PC GetUp frame delta unavailable')
  return delta
}
/** Immutable ART evidence only. Fatal damage and the death31 dispatcher must
 * still authenticate their own invocation and CurrentAid writer. Death clears
 * the weapon selection; it must not borrow Default/Stand or Stunned assets. */
export function readOriginalPcDeathArt(content: OriginalPcMotionContent, aid: number): OriginalPcDeathArt {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  check(int(aid, 0, 0xffffffff), 'unsigned PC death AID required')
  const animation = (aid >>> 6) & 31
  check(
    (animation === 7 || animation === 17 || animation === 18 || animation === 19) &&
      (aid & ~0x7f800) >>> 0 === (0x28000000 | (animation << 6)),
    'only the captured PC Unarmed death body, weapon and palette are admitted',
  )
  const clip = binding.death?.[animation]
  check(
    clip && ((aid >>> 14) & 31) < clip.art.framesPerRotation,
    'PC death animation or requested frame is unavailable',
  )
  return clip.art
}
export function readOriginalPcDeathDelta(content: OriginalPcMotionContent, aid: number): readonly [number, number] {
  const art = readOriginalPcDeathArt(content, aid),
    delta = contents.get(content)!.death?.[art.animation].motions[(aid >>> 11) & 7]?.[(aid >>> 14) & 31]
  check(delta, 'captured PC death frame delta unavailable')
  return delta
}
export function hasOriginalPcDaggerAttackArt(content: OriginalPcMotionContent): boolean {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  return binding.daggerAttack[20] !== undefined
}
/** The loaded source table decides whether low strikes share the high clip. */
function readPcAttackClip(content: OriginalPcMotionContent, aid: number): AttackClip {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  check(int(aid, 0, 0xffffffff), 'unsigned PC attack AID required')
  const animation = (aid >>> 6) & 31,
    weapon = aid & 15
  check(
    (animation === 20 || animation === 21) &&
      (weapon === 1 || weapon === 2) &&
      (aid & ~0x7f800) >>> 0 === (0x28000000 | weapon | (animation << 6)),
    'captured PC attack body, weapon and palette required',
  )
  const clip = weapon === 2 ? binding.daggerAttack[animation] : binding.attack?.[animation]
  check(
    clip && ((aid >>> 14) & 31) < clip.art.framesPerRotation,
    'PC attack animation or requested frame is unavailable',
  )
  return clip
}
export function readOriginalPcAttackArt(content: OriginalPcMotionContent, aid: number): OriginalPcAttackArt {
  const clip = readPcAttackClip(content, aid),
    animation = ((aid >>> 6) & 31) as OriginalPcAttackAnimation
  return clip.art.animation === animation ? clip.art : Object.freeze({ ...clip.art, animation })
}
export function readOriginalPcAttackDelta(content: OriginalPcMotionContent, aid: number): readonly [number, number] {
  const delta = readPcAttackClip(content, aid).motions[(aid >>> 11) & 7]?.[(aid >>> 14) & 31]
  check(delta, 'captured PC attack frame delta unavailable')
  return delta
}
/** Vault13 retains the raw weapon0/1 word while original filename resolution
 * selects the same no-weapon/no-shield ART. All four verified palettes share
 * motion metadata; the CurrentAid writer retains its own palette policy. */
export function readOriginalPcVaultArt(content: OriginalPcMotionContent, aid: number): OriginalPcVaultArt {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  check(
    int(aid, 0, 0xffffffff) && (aid & ~0x7f831) >>> 0 === (0x28000000 | (13 << 6)),
    'only the captured PC Vault body and weapon0/1 are admitted',
  )
  const decoded = decodeCritterArtId(aid)
  check(
    decoded.resolvedFields.animation === 13 &&
      decoded.resolvedFields.weapon === 0 &&
      decoded.resolvedFields.shield === 0,
    'actual Vault filename normalization required',
  )
  const clip = binding.vault
  check(
    clip && ((aid >>> 14) & 31) < clip.art.framesPerRotation,
    'PC Vault animation or requested frame is unavailable',
  )
  return clip.art
}
/** Actual parsed Walk/Run metadata, including actionFrame. Vault's original
 * Door fallback selects Walk before calling the same jump updater. */
export function readOriginalPcMovementArt(
  content: OriginalPcMotionContent,
  aid: number,
): Readonly<{ rawFps: number; actionFrame: number; framesPerRotation: number }> {
  const binding = contents.get(content)
  check(binding, 'foreign or disposed content')
  check(
    int(aid, 0, 0xffffffff) && (aid & ~0x7ffc1) >>> 0 === 0x28000000,
    'captured PC movement body/equipment required',
  )
  const animation = (aid >>> 6) & 31
  check(animation === 1 || animation === 6, 'captured Walk/Run metadata required')
  const gait = animation === 1 ? 'walk' : 'run',
    clip = readOriginalPcMotionClip(content, gait, (aid & 1) as 0 | 1),
    count = clip.motions[(aid >>> 11) & 7]!.length
  check(((aid >>> 14) & 31) < count, 'PC movement frame exceeds its captured clip')
  return Object.freeze({
    rawFps: clip.rawFps,
    actionFrame: binding.movementActionFrames[gait],
    framesPerRotation: count,
  })
}
export function readOriginalPcVaultDelta(content: OriginalPcMotionContent, aid: number): readonly [number, number] {
  readOriginalPcVaultArt(content, aid)
  const delta = contents.get(content)!.vault?.motions[(aid >>> 11) & 7]?.[(aid >>> 14) & 31]
  check(delta, 'captured PC Vault frame delta unavailable')
  return delta
}
function validateStage(
  value: unknown,
  decoded: DecodedArt,
  resource: string,
  rotation: number,
  texture: Uint8Array,
  palette = 0,
): readonly (readonly [number, number])[] {
  try {
    return validateOriginalArtAtlasStage(value, texture, decoded, resource, palette, rotation)
  } catch (error) {
    if (error instanceof OriginalArtAtlasValidationError) fail(error.message)
    throw error
  }
}

/** Explicit opt-in content only; not a Server movement/clock/AID grant. All raw
 * suppliers and converted JSON are read through the actual authority loader
 * before its capture finishes. No ordinary Sogg policy is broadened. */
export async function loadOriginalPcMotionContent(
  supplied: OriginalPcMotionContentBindings & {
    readonly reader: OriginalPcMotionContentReader
    readonly inputs: AuthorityOriginalPcMotionInputs
    readonly lightContent: OriginalObjectLightContent
  },
): Promise<OriginalPcMotionContent> {
  const options = Object.freeze({
    manager: supplied.manager,
    map: supplied.map,
    player: supplied.player,
    currentAid: supplied.currentAid,
    reader: supplied.reader,
    inputs: supplied.inputs,
    lightContent: supplied.lightContent,
  })
  // Loader-only dependency: Aid can consume the sealed content brand without
  // a runtime Aid -> Content -> Inputs -> Aid initialization cycle. No caller
  // supplies these genuine input readers or mutable authority callbacks.
  const { readAuthorityOriginalPcMotionInputs, assertAuthorityOriginalPcMotionInputBindings } = await import(
    './AuthorityOriginalPcMotionInputs'
  )
  check(
    options.manager instanceof Manager &&
      options.player instanceof Entity &&
      !types.isProxy(options.manager) &&
      !types.isProxy(options.player),
    'genuine Manager/PC required',
  )
  const loader = options.manager.assetLoader
  readerBinding(options.reader, loader)
  assertAuthorityOriginalPcMotionInputBindings(
    options.inputs,
    options.manager,
    options.map,
    options.player,
    options.currentAid,
  )
  const initial = readAuthorityOriginalPcMotionInputs(options.inputs)
  check(
    initial.sourcePath === '16086.json' && initial.bodyType === 0 && initial.currentAid === 0x28002000,
    'initial reviewed ordinary source PC required',
  )
  assertOriginalObjectLightContent(options.lightContent)
  const owners = options.lightContent.owners.filter(
    owner => owner.kind === 'controlled-prototype' && owner.prototypeId === 16086,
  )
  check(owners.length === 1 && owners[0]!.mapId === options.map.id, 'one source controlled PRO owner required')
  const owner = owners[0]!
  assertOriginalObjectLightOwnerSource(owner, options.player as unknown as Entity, options.manager)
  check(owner.type === 'Pc' && owner.currentAid === 0x28002000, 'selected source PC16086 identity required')
  const live = (): void => {
    readerBinding(options.reader, loader)
    check(options.manager.assetLoader === loader, 'Manager loader changed')
    assertAuthorityOriginalPcMotionInputBindings(
      options.inputs,
      options.manager,
      options.map,
      options.player,
      options.currentAid,
    )
    assertOriginalObjectLightOwnerSource(owner, options.player as unknown as Entity, options.manager)
  }
  const binding = readerBinding(options.reader),
    rule = await readCapturedContentJson(binding.capture, binding.loader, 'rules/OriginalPcMotion.json')
  live()
  exact(rule, ['format', 'version', 'profile', 'actorId', 'prototypeSha256', 'missingArt', 'clips'])
  check(
    rule.format === 'openarcanum-original-pc-motion' &&
      int(rule.version, 1, 10) &&
      rule.profile === profile &&
      rule.actorId === '16086.json' &&
      rule.prototypeSha256 === owner.envelope.prototype.sourceSha256,
    'explicit controlled native PRO motion declaration required',
  )
  const version5Clips = [
    'walk',
    'run',
    'combatStand',
    'stunned',
    'fallDown',
    'decapitation',
    'blownOut',
    'severedLeg',
    'unarmedStand',
  ]
  const version9Clips = [...version5Clips, 'attack', 'attackLow', 'getUp', 'vault', 'daggerAttack']
  exact(
    rule.clips,
    rule.version === 10
      ? [...version9Clips, 'daggerAttackLow']
      : rule.version === 9
        ? version9Clips
        : rule.version === 8
          ? [...version5Clips, 'attack', 'attackLow', 'getUp', 'vault']
          : rule.version === 7
            ? [...version5Clips, 'attack', 'attackLow', 'getUp']
            : rule.version === 6
              ? [...version5Clips, 'attack', 'attackLow']
              : rule.version === 5
                ? version5Clips
                : rule.version === 4
                  ? ['walk', 'run', 'combatStand', 'stunned', 'fallDown', 'decapitation', 'blownOut', 'severedLeg']
                  : rule.version === 3
                    ? ['walk', 'run', 'combatStand', 'stunned']
                    : rule.version === 2
                      ? ['walk', 'run', 'combatStand']
                      : ['walk', 'run'],
  )
  const missing = file(rule.missingArt, true) as SourceRef
  check(missing.sourceEntry === 'art/missing.dat', 'original missing.dat required')
  const missingBytes = await bytes(options.reader, missing, 1024 * 1024)
  live()
  const clips = {} as Record<OriginalMovementMode, OriginalLocomotionClip>,
    movementActionFrames = {} as Record<OriginalMovementMode, number>,
    evidence: unknown[] = [
      ['prototype', owner.envelope.prototype],
      ['rule', rule],
      ['missing', missing],
    ]
  let combatMotion = rule.version >= 2
  for (const [gait, animation] of [
    ['walk', 1],
    ['run', 6],
  ] as const) {
    const row = rule.clips[gait]
    exact(row, ['source', 'meta', 'stages'])
    const source = file(row.source, true) as SourceRef,
      requested = ((owner.currentAid & ~(31 << 6)) | (animation << 6)) >>> 0,
      resolved = resolveOriginalVisualArt(requested, { mes: new Map(), missingArt: missingBytes }),
      resource = `${rootResource}/${gait === 'walk' ? 'Walk' : 'Run'}`
    check(
      resolved.resourcePath === resource &&
        source.sourceEntry.toLowerCase() === resolved.sourceEntry.toLowerCase() &&
        resolved.visual.animation === (gait === 'walk' ? 'Walk' : 'Run'),
      'source resolver gait/body/fallback differs',
    )
    if (rule.version >= 2) {
      // The canonical AID retains weapon1. Only its visual resolves to these
      // same weapon0 assets: missing-art fallback for Walk, action clearing
      // for Run. Prove both from this world's original missing.dat rather than
      // cloning a clip or clearing the actor's equipment selection.
      const combatRequested = (requested | 1) >>> 0,
        combat = resolveOriginalVisualArt(combatRequested, { mes: new Map(), missingArt: missingBytes })
      combatMotion &&=
        combat.resourcePath === resource &&
        combat.sourceEntry.toLowerCase() === source.sourceEntry.toLowerCase() &&
        combat.visual.weapon === 'Unarmed' &&
        combat.visual.animation === resolved.visual.animation
      evidence.push(['combatMotion', gait, combatRequested, combat.provenance])
    }
    const raw = await bytes(options.reader, source, 4 * 1024 * 1024)
    live()
    const decoded = parseArt(raw, source.sourceEntry)
    check(
      decoded.header.flags === 2 &&
        decoded.storedRotations === 8 &&
        int(decoded.header.framesPerRotation, 1, 32) &&
        int(decoded.header.fps, 1, 0xffffffff) &&
        decoded.palettes.some(palette => palette.slot === 0),
      'ordinary eight-rotation ART required',
    )
    const metaRef = file(row.meta),
      meta = await json(options.reader, metaRef)
    live()
    check(metaRef.path === `Gfx/2D/${resource}/Meta.json`, 'canonical Meta path required')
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
        meta.animated === true &&
        meta.imageExtension === 'png' &&
        sameJson(
          meta.paletteSlots,
          decoded.palettes.map(palette => palette.slot),
        ) &&
        meta.frameCount === decoded.header.framesPerRotation &&
        meta.stageCount === 8 &&
        meta.sourceFlags === 2,
      'Meta differs from parsed source ART',
    )
    check(
      Array.isArray(row.stages) &&
        !types.isProxy(row.stages) &&
        Object.getPrototypeOf(row.stages) === Array.prototype &&
        row.stages.length === 8 &&
        Reflect.ownKeys(row.stages).length === 9,
      'eight dense source stages required',
    )
    const motions = []
    for (let rotation = 0; rotation < 8; rotation++) {
      const stage = row.stages[rotation]
      exact(stage, ['rotation', 'stage', 'texture'])
      check(stage.rotation === rotation, 'ordered physical rotations required')
      const stageRef = file(stage.stage),
        textureRef = file(stage.texture),
        prefix = `Gfx/2D/${resource}/0/${ORIGINAL_ART_DIRECTIONS[rotation]}`
      check(
        stageRef.path === prefix + '/Stage.json' && textureRef.path === prefix + '/Sprite.png',
        'canonical physical stage paths required',
      )
      const value = await json(options.reader, stageRef),
        texture = await bytes(options.reader, textureRef, 16 * 1024 * 1024)
      live()
      motions.push(validateStage(value, decoded, resource, rotation, texture))
      evidence.push([gait, rotation, stageRef, textureRef])
    }
    clips[gait] = Object.freeze({ rawFps: decoded.header.fps, motions: Object.freeze(motions) })
    movementActionFrames[gait] = decoded.header.actionFrame
    evidence.push([gait, requested, source, metaRef, resolved.provenance])
  }
  let combatStand: OriginalPcCombatStandArt | undefined, unarmedStand: OriginalPcCombatStandArt | undefined
  const standMotions: (readonly (readonly [number, number])[])[] = []
  let stunned: OriginalPcCombatStandArt | undefined,
    stunMotions: readonly (readonly (readonly [number, number])[])[] | undefined
  let getUp: OriginalPcCombatStandArt | undefined,
    getUpMotions: readonly (readonly (readonly [number, number])[])[] | undefined
  let vault: VaultClip | undefined
  const daggerAttack: Partial<Record<OriginalPcAttackAnimation, AttackClip>> = {}
  const death = {} as Record<OriginalPcDeathAnimation, DeathClip>
  const attack = {} as Record<OriginalPcAttackAnimation, AttackClip>
  type FrameClip = readonly [
    string,
    0 | 8 | 13 | 23 | OriginalPcDeathAnimation | OriginalPcAttackAnimation,
    string,
    0 | 1 | 2,
  ]
  const deathClips: readonly FrameClip[] = [
    ['combatStand', 0, 'Stand', 1],
    ['stunned', 23, 'Stunned', 1],
    ['fallDown', 7, 'FallDown', 0],
    ['decapitation', 17, 'Decapitation', 0],
    ['blownOut', 18, 'BlownOut', 0],
    ['severedLeg', 19, 'SeveredLeg', 0],
  ]
  const version5Stationary: readonly FrameClip[] = [...deathClips, ['unarmedStand', 0, 'Stand', 0]]
  const version6Stationary: readonly FrameClip[] = [
    ...version5Stationary,
    ['attack', 20, 'Attack', 1],
    ['attackLow', 21, 'AttackLow', 1],
  ]
  const version9Stationary: readonly FrameClip[] = [
    ...version6Stationary,
    ['getUp', 8, 'GetUp', 0],
    ['vault', 13, 'Vault', 0],
    ['daggerAttack', 20, 'Attack', 2],
  ]
  const frameClips: readonly FrameClip[] =
    rule.version === 10
      ? [...version9Stationary, ['daggerAttackLow', 21, 'AttackLow', 2]]
      : rule.version === 9
        ? version9Stationary
        : rule.version === 8
          ? [...version6Stationary, ['getUp', 8, 'GetUp', 0], ['vault', 13, 'Vault', 0]]
          : rule.version === 7
            ? [...version6Stationary, ['getUp', 8, 'GetUp', 0]]
            : rule.version === 6
              ? version6Stationary
              : rule.version === 5
                ? version5Stationary
                : rule.version === 4
                  ? deathClips
                  : rule.version === 3
                    ? [
                        ['combatStand', 0, 'Stand', 1],
                        ['stunned', 23, 'Stunned', 1],
                      ]
                    : rule.version === 2
                      ? [['combatStand', 0, 'Stand', 1]]
                      : []
  for (const [clipKey, animation, animationName, weapon] of frameClips) {
    const motions: (readonly (readonly [number, number])[])[] = []
    const row = rule.clips[clipKey]
    exact(row, ['source', 'meta', 'stages'])
    const source = file(row.source, true) as SourceRef,
      requested = ((owner.currentAid & ~((31 << 6) | 7)) | weapon | (animation << 6)) >>> 0,
      resolved = resolveOriginalVisualArt(requested, { mes: new Map(), missingArt: missingBytes }),
      resource = `Critter/Human/Male/Underwear/None/${weapon === 2 ? 'Dagger' : weapon === 1 ? 'Default' : 'Unarmed'}/${animationName}`
    check(
      resolved.resourcePath === resource &&
        source.sourceEntry.toLowerCase() === resolved.sourceEntry.toLowerCase() &&
        resolved.visual.animation === animationName,
      'source resolver PC stationary animation differs',
    )
    if (weapon === 2 && rule.version === 9) {
      const low = resolveOriginalVisualArt(((requested & ~(31 << 6)) | (21 << 6)) >>> 0, {
        mes: new Map(),
        missingArt: missingBytes,
      })
      check(
        low.resourcePath === resource && low.sourceEntry.toLowerCase() === source.sourceEntry.toLowerCase(),
        'PC dagger AttackLow must resolve to the same captured Attack ART',
      )
    }
    const raw = await bytes(options.reader, source, 4 * 1024 * 1024)
    live()
    const decoded = parseArt(raw, source.sourceEntry)
    const expectedFlags = animation === 13 ? 2 : 0
    check(
      decoded.header.flags === expectedFlags &&
        decoded.storedRotations === 8 &&
        int(decoded.header.framesPerRotation, 1, 32) &&
        int(decoded.header.fps, 1, 0xffffffff) &&
        sameJson(
          decoded.palettes.map(p => p.slot),
          [0, 1, 2, 3],
        ),
      'ordinary four-palette eight-rotation PC animation ART required',
    )
    if (animation === 13 || animation === 20 || animation === 21)
      check(
        int(decoded.header.actionFrame, 0, decoded.header.framesPerRotation - 1),
        animation === 13
          ? 'PC Vault action frame must address a source frame'
          : 'PC attack action frame must address a source frame',
      )
    const metaRef = file(row.meta),
      meta = await json(options.reader, metaRef)
    live()
    check(metaRef.path === `Gfx/2D/${resource}/Meta.json`, 'canonical PC combat Meta path required')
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
        meta.animated === (expectedFlags === 2) &&
        meta.imageExtension === 'png' &&
        sameJson(meta.paletteSlots, [0, 1, 2, 3]) &&
        meta.frameCount === decoded.header.framesPerRotation &&
        meta.stageCount === 8 &&
        meta.sourceFlags === expectedFlags,
      'PC combat Meta differs from parsed ART',
    )
    check(
      Array.isArray(row.stages) &&
        !types.isProxy(row.stages) &&
        Object.getPrototypeOf(row.stages) === Array.prototype &&
        row.stages.length === 32 &&
        Reflect.ownKeys(row.stages).length === 33,
      '32 dense PC combat stages required',
    )
    for (let palette = 0; palette < 4; palette++)
      for (let rotation = 0; rotation < 8; rotation++) {
        const stage = row.stages[palette * 8 + rotation]
        exact(stage, ['palette', 'rotation', 'stage', 'texture'])
        check(
          stage.palette === palette && stage.rotation === rotation,
          'ordered PC combat palettes and rotations required',
        )
        const stageRef = file(stage.stage),
          textureRef = file(stage.texture),
          prefix = `Gfx/2D/${resource}/${palette}/${ORIGINAL_ART_DIRECTIONS[rotation]}`
        check(
          stageRef.path === prefix + '/Stage.json' && textureRef.path === prefix + '/Sprite.png',
          'canonical PC combat stage paths required',
        )
        const value = await json(options.reader, stageRef),
          texture = await bytes(options.reader, textureRef, 16 * 1024 * 1024)
        live()
        const motion = validateStage(value, decoded, resource, rotation, texture, palette)
        if (palette === 0)
          motions.push(Object.freeze(motion.map(delta => Object.freeze([...delta]) as readonly [number, number])))
        else check(sameJson(motion, motions[rotation]), 'PC stationary palettes disagree on raw motion')
        evidence.push([clipKey, palette, rotation, stageRef, textureRef])
      }
    const base = Object.freeze({
      sourceEntry: source.sourceEntry,
      sourceSha256: source.sha256,
      resolvedResourcePath: resource,
      rawFps: decoded.header.fps,
      actionFrame: decoded.header.actionFrame,
      framesPerRotation: decoded.header.framesPerRotation,
    })
    if (animation === 13)
      vault = Object.freeze({
        art: Object.freeze({ ...base, sourceFlags: 2, animation }),
        motions: Object.freeze(motions),
      })
    else {
      const clip = Object.freeze({ ...base, sourceFlags: 0 })
      if (animation === 0) {
        if (weapon === 0) unarmedStand = clip
        else {
          combatStand = clip
          standMotions.push(...motions)
        }
      } else if (animation === 23) {
        stunned = clip
        stunMotions = Object.freeze(motions)
      } else if (animation === 8) {
        getUp = clip
        getUpMotions = Object.freeze(motions)
      } else if (animation === 20 || animation === 21) {
        const strike = Object.freeze({ art: Object.freeze({ ...clip, animation }), motions: Object.freeze(motions) })
        if (weapon === 2) {
          check(
            motions.every(rotation => rotation.every(([x, y]) => x === 0 && y === 0)),
            'PC dagger attack must remain in place',
          )
          daggerAttack[animation] = strike
          if (rule.version === 9) daggerAttack[21] = strike
        } else attack[animation] = strike
      } else
        death[animation] = Object.freeze({
          art: Object.freeze({ ...clip, animation }),
          motions: Object.freeze(motions),
        })
    }
    evidence.push([clipKey, requested, source, metaRef, resolved.provenance])
  }
  readAuthorityOriginalPcMotionInputs(options.inputs)
  live()
  const content: OriginalPcMotionContent = Object.freeze({
    profile,
    identity: hash(JSON.stringify(evidence)),
    sourcePath: '16086.json',
    prototypeId: 16086,
    dispose: disposeContent,
  })
  contents.set(content, {
    manager: options.manager,
    map: options.map,
    player: options.player,
    currentAid: options.currentAid,
    clips: Object.freeze(clips),
    movementActionFrames: Object.freeze(movementActionFrames),
    combatMotion,
    combatStand,
    unarmedStand,
    standMotions: Object.freeze(standMotions),
    stunned,
    stunMotions,
    getUp,
    getUpMotions,
    vault,
    death: rule.version >= 4 ? Object.freeze(death) : undefined,
    attack: rule.version >= 6 ? Object.freeze(attack) : undefined,
    daggerAttack: Object.freeze(daggerAttack),
  })
  return content
}

/** 503E50 preserves the raw weapon selector in CurrentAid. Filename
 * normalization maps animations6..19 to no_weapon/no_shield; that read must
 * never rewrite the actor word or broaden the separate death writer. */
function pcKnockdownAssetWord(aid: number): number {
  check(int(aid, 0, 0xffffffff), 'unsigned PC knockdown AID required')
  const animation = (aid >>> 6) & 31
  check(
    (animation === 7 || animation === 8) && (aid & ~0x7f801) >>> 0 === (0x28000000 | (animation << 6)),
    'only the captured PC knockdown body and weapon0/1 are admitted',
  )
  const decoded = decodeCritterArtId(aid)
  check(
    decoded.resolvedFields.animation === animation &&
      decoded.resolvedFields.weapon === 0 &&
      decoded.resolvedFields.shield === 0,
    'actual knockdown filename normalization required',
  )
  return (aid & ~1) >>> 0
}
export function readOriginalPcKnockdownArt(content: OriginalPcMotionContent, aid: number): OriginalPcCombatStandArt {
  const word = pcKnockdownAssetWord(aid)
  return ((word >>> 6) & 31) === 7 ? readOriginalPcDeathArt(content, word) : readOriginalPcGetUpArt(content, word)
}
export function readOriginalPcKnockdownDelta(content: OriginalPcMotionContent, aid: number): readonly [number, number] {
  const word = pcKnockdownAssetWord(aid)
  return ((word >>> 6) & 31) === 7 ? readOriginalPcDeathDelta(content, word) : readOriginalPcGetUpDelta(content, word)
}
