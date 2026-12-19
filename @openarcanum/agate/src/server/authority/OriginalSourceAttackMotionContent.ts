// SPDX-License-Identifier: GPL-3.0-or-later
/** Reviewed Source17208/17092 byte-backed motion ART. No actor, goal, equipment,
 * movement/current-word write, frame receipt or readiness is granted here. */
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { validateOriginalArtAtlasStage, OriginalArtAtlasValidationError } from './OriginalArtAtlasValidation'
import { parseArt, type DecodedArt } from '@openarcanum/original-formats/art/BinaryArt'
import { decodeCritterArtId, type CritterArtFields } from '@openarcanum/original-formats/art/CritterArtId'
import {
  resolveOriginalVisualArt,
  applyOriginalVisualArtPresentation,
} from '@openarcanum/original-formats/art/OriginalVisualArt'
import AssetLoader, { assertConstructedAssetLoader } from '../../shared/assets/AssetLoader'
import Manager, {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
} from '../../shared/entity/Manager'
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'
import { registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { assertOriginalNpcEquipmentContent, type OriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import type { OriginalGroundSources } from './OriginalGroundSources'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalSourceAttackInputs from './AuthorityOriginalSourceAttackInputs'
import { assertActiveContentIdentity, readCapturedContentBytes, readCapturedContentJson } from './ContentIdentity'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

const apply = Reflect.apply,
  get = Object.getOwnPropertyDescriptor,
  ownKeys = Reflect.ownKeys,
  hasOwn = Object.hasOwn,
  prototype = Object.getPrototypeOf,
  freeze = Object.freeze,
  define = Object.defineProperty,
  create = Object.create,
  isArray = Array.isArray,
  isInteger = Number.isInteger,
  isFiniteNumber = Number.isFinite,
  isProxy = types.isProxy,
  NativeWeakMap = WeakMap,
  NativeWeakRef = WeakRef,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set,
  weakDelete = WeakMap.prototype.delete,
  deref = WeakRef.prototype.deref,
  NativeMap = Map,
  mapGet = Map.prototype.get,
  mapSet = Map.prototype.set,
  mapHas = Map.prototype.has,
  nativeString = String,
  stringLower = String.prototype.toLowerCase,
  stringEnds = String.prototype.endsWith,
  parseJson = JSON.parse,
  stringify = JSON.stringify,
  bufferFrom = Buffer.from,
  alloc = Buffer.alloc,
  sourceDocument = Manager.prototype.sourceDocumentIdentity,
  metadataAssert = assertOriginalNpcEquipmentContent,
  registryGet = registryMapGet,
  loadJson = AssetLoader.prototype.loadJsonFile
const direction = freeze([
    'North',
    'NorthEast',
    'East',
    'SouthEast',
    'South',
    'SouthWest',
    'West',
    'NorthWest',
  ] as const),
  loaderKeys = freeze(['loadFile', 'loadFileFromDisk', 'isFileExists', 'findInArchives'] as const),
  loaderMethods = freeze([
    AssetLoader.prototype.loadFile,
    AssetLoader.prototype.loadFileFromDisk,
    AssetLoader.prototype.isFileExists,
    AssetLoader.prototype.findInArchives,
  ]),
  tupleKeys = freeze(['reader', 'manager', 'map', 'actor', 'sources', 'metadata'] as const),
  actorKeys = freeze([
    'manager',
    'id',
    'sourcePath',
    'map',
    'base',
    'critter',
    'npc',
    'spell',
    'visual',
    'prototype',
    'components',
  ] as const),
  worldKeys = freeze([
    'manager',
    'map',
    'player',
    'scripts',
    'resources',
    'references',
    'ownership',
    'catalog',
  ] as const),
  roleNames = freeze([
    'UnarmedStand',
    'UnarmedWalk',
    'UnarmedRun',
    'BowStand',
    'BowWalk',
    'BowRun',
    'DefaultStand',
    'DefaultThrow',
    'DefaultAttack',
    'DefaultAttackLow',
    'BowThrow',
    'BowAttack',
    'BowAttackLow',
  ] as const),
  roleWeapons = freeze([0, 0, 0, 8, 8, 8, 1, 1, 1, 1, 8, 8, 8]),
  roleAnimations = freeze([0, 1, 6, 0, 1, 6, 0, 14, 20, 21, 14, 20, 21])
const humanRoleNames = freeze([
    'UnarmedStand',
    'UnarmedWalk',
    'UnarmedRun',
    'DefaultStand',
    'DefaultThrow',
    'DefaultAttack',
    'DefaultAttackLow',
  ] as const),
  humanRoleWeapons = freeze([0, 0, 0, 1, 1, 1, 1]),
  humanRoleAnimations = freeze([0, 1, 6, 0, 14, 20, 21])
const meleeRoleNames = freeze([
    ...roleNames,
    'DaggerStand',
    'DaggerWalk',
    'DaggerRun',
    'DaggerThrow',
    'DaggerAttack',
    'DaggerAttackLow',
  ]),
  meleeRoleWeapons = freeze([...roleWeapons, 2, 2, 2, 2, 2, 2]),
  meleeRoleAnimations = freeze([...roleAnimations, 0, 1, 6, 14, 20, 21])
const RULE = 'rules/OriginalSourceAttackMotion17208Assets.json',
  HUMAN_RULE = 'rules/OriginalSourceAttackMotion17092Assets.json',
  PROFILE = 'source17208-attack-motion-art-v1' as const,
  HUMAN_PROFILE = 'source17092-attack-motion-art-v1' as const
function fail(detail: string): never {
  throw Object.assign(new Error('Original Source attack motion content: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK_MOTION_CONTENT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function append<T>(rows: T[], value: T): void {
  define(rows, nativeString(rows.length), {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
function data(value: unknown, key: PropertyKey): unknown {
  check(value !== null && typeof value === 'object' && !isProxy(value), 'own DATA object required')
  const row = get(value, key)
  check(row && hasOwn(row, 'value'), 'own DATA field required: ' + nativeString(key))
  return row.value
}
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value !== null &&
      typeof value === 'object' &&
      !isProxy(value) &&
      (prototype(value) === Object.prototype || prototype(value) === null),
    'plain JSON record required',
  )
  const names = ownKeys(value)
  check(names.length === keys.length, 'exact JSON fields required')
  for (let i = 0; i < keys.length; i++) data(value, keys[i]!)
  return value as Record<string, unknown>
}
function list(value: unknown, minimum: number, maximum: number): readonly unknown[] {
  check(isArray(value) && !isProxy(value) && prototype(value) === Array.prototype, 'plain dense JSON array required')
  const size = data(value, 'length')
  check(
    typeof size === 'number' &&
      isInteger(size) &&
      size >= minimum &&
      size <= maximum &&
      ownKeys(value).length === size + 1,
    'bounded dense JSON array required',
  )
  for (let i = 0; i < size; i++) data(value, nativeString(i))
  return value
}
function uint(value: unknown): number {
  check(typeof value === 'number' && isInteger(value) && value >= 0 && value <= 0xffffffff, 'native DWORD required')
  return value >>> 0
}
function int(value: unknown, minimum: number, maximum: number): number {
  check(
    typeof value === 'number' && isInteger(value) && value >= minimum && value <= maximum,
    'bounded integer required',
  )
  return value
}
function safe(value: unknown): value is string {
  if (typeof value !== 'string' || !value || value.length > 1024 || /[\\:\x00-\x1f\x7f]/.test(value)) return false
  const parts = value.split('/')
  for (let i = 0; i < parts.length; i++) if (!parts[i] || parts[i] === '.' || parts[i] === '..') return false
  return true
}
function digest(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}
function hash(value: Uint8Array | string): string {
  return createHash('sha256').update(value).digest('hex')
}
function sameJson(a: unknown, b: unknown): boolean {
  return entitySourceDocumentIdentity(a) === entitySourceDocumentIdentity(b)
}
interface FileRef {
  readonly path: string
  readonly bytes: number
  readonly sha256: string
}
function file(value: unknown): FileRef {
  const row = record(value, ['path', 'bytes', 'sha256'])
  check(safe(row.path) && digest(row.sha256), 'bounded content file required')
  return freeze({ path: row.path, bytes: int(row.bytes, 1, 16 * 1024 * 1024), sha256: row.sha256 })
}
function canonical(loader: AssetLoader): void {
  assertConstructedAssetLoader(loader)
  check(!isProxy(loader) && prototype(loader) === AssetLoader.prototype, 'canonical constructed AssetLoader required')
  for (let i = 0; i < loaderKeys.length; i++) {
    const key = loaderKeys[i]!,
      method = get(AssetLoader.prototype, key)
    check(
      get(loader, key) === undefined && method && hasOwn(method, 'value') && method.value === loaderMethods[i],
      'canonical AssetLoader method required',
    )
  }
}
export interface OriginalSourceAttackMotionContentReader {
  readonly profile: 'active-source-attack-motion-reader-v1'
  dispose(): void
}
interface Reader {
  readonly loader: AssetLoader
  readonly capture: unknown
}
const readers = new NativeWeakMap<object, Reader>()
function reader(owner: OriginalSourceAttackMotionContentReader): Reader {
  const row = apply(weakGet, readers, [owner]) as Reader | undefined
  check(row, 'unminted or disposed captured reader')
  canonical(row.loader)
  assertActiveContentIdentity(row.capture, row.loader, loadJson)
  return row
}
function disposeReader(this: OriginalSourceAttackMotionContentReader): void {
  apply(weakDelete, readers, [this])
}
export function captureOriginalSourceAttackMotionContentReader(
  capture: unknown,
  loader: AssetLoader,
): OriginalSourceAttackMotionContentReader {
  canonical(loader)
  assertActiveContentIdentity(capture, loader, loadJson)
  const value = freeze({ profile: 'active-source-attack-motion-reader-v1' as const, dispose: disposeReader })
  apply(weakSet, readers, [value, freeze({ loader, capture })])
  return value
}
async function bytes(owner: OriginalSourceAttackMotionContentReader, row: FileRef): Promise<Uint8Array> {
  const bound = reader(owner),
    value = await readCapturedContentBytes(bound.capture, bound.loader, row.path)
  check(reader(owner) === bound, 'captured reader replaced')
  check(
    value instanceof Uint8Array && value.byteLength === row.bytes && hash(value) === row.sha256,
    'content bytes/hash differ: ' + row.path,
  )
  return Uint8Array.from(value)
}
async function json(owner: OriginalSourceAttackMotionContentReader, row: FileRef): Promise<unknown> {
  const raw = await bytes(owner, row),
    bound = reader(owner),
    value = await readCapturedContentJson(bound.capture, bound.loader, row.path)
  check(reader(owner) === bound, 'captured reader replaced')
  check(
    sameJson(parseJson(bufferFrom(raw).toString('utf8')), value),
    'captured JSON differs from verified bytes: ' + row.path,
  )
  return value
}
export interface OriginalSourceAttackMotionContent {
  readonly profile: typeof PROFILE | typeof HUMAN_PROFILE
  readonly identity: string
  readonly sourcePath: string
  readonly initialCurrentAid: number
  dispose(): void
}
export interface OriginalSourceAttackMotionClip {
  readonly requestedAid: number
  readonly requestedFields: Readonly<CritterArtFields>
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly resolvedResourcePath: string
  readonly rawFps: number
  readonly sourceFlags: number
  readonly actionFrame: number
  readonly framesPerRotation: number
  /** All8 original rotations, native frame order and signed source deltas. */
  readonly motions: readonly (readonly (readonly [number, number])[])[]
}
interface Asset {
  readonly key: string
  readonly entry: string
  readonly resource: string
  readonly sourceSha: string
  readonly rawFps: number
  readonly sourceFlags: number
  readonly actionFrame: number
  readonly frames: number
  readonly motions: OriginalSourceAttackMotionClip['motions']
}
interface Initial {
  readonly manager: WeakRef<Manager>
  readonly map: WeakRef<AuthorityMap>
  readonly actor: WeakRef<AuthorityEntity>
  readonly sources: WeakRef<OriginalGroundSources>
  readonly metadata: WeakRef<OriginalNpcEquipmentContent>
  readonly loader: WeakRef<AssetLoader>
  readonly header: AuthorityRawPlanningData
  readonly document: string
  readonly sourcePath: string
}
interface Bound {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly inputs: WeakRef<AuthorityOriginalSourceAttackInputs>
  readonly owners: Readonly<Record<string, WeakRef<object>>>
}
interface Content {
  readonly initial: Initial
  readonly aid: number
  readonly fields: Readonly<CritterArtFields>
  readonly missing: Uint8Array
  readonly assets: ReadonlyMap<string, Asset>
  readonly roles: ReadonlyMap<string, string>
  bound: Bound | undefined
  closed: boolean
  busy: boolean
  binding: boolean
}
const contents = new NativeWeakMap<object, Content>()
type WorldOwners = ReturnType<
  typeof import('./AuthorityOriginalSpellWorld').readAuthorityOriginalSourceAttackInputOwners
>
interface InputMethods {
  owners(world: AuthorityOriginalSpellWorld): WorldOwners
  metadata(
    inputs: AuthorityOriginalSourceAttackInputs,
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    sources: OriginalGroundSources,
    metadata: OriginalNpcEquipmentContent,
  ): void
  full(inputs: AuthorityOriginalSourceAttackInputs, world: AuthorityOriginalSpellWorld): void
}
let inputMethods: InputMethods | undefined
function methods(): InputMethods {
  if (!inputMethods) {
    const w = require('./AuthorityOriginalSpellWorld') as {
        readAuthorityOriginalSourceAttackInputOwners: InputMethods['owners']
      },
      i = require('./AuthorityOriginalSourceAttackInputs') as {
        assertAuthorityOriginalSourceAttackInputContentBindings: InputMethods['metadata']
        assertAuthorityOriginalSourceAttackInputBindings: InputMethods['full']
      }
    check(
      typeof w.readAuthorityOriginalSourceAttackInputOwners === 'function' &&
        typeof i.assertAuthorityOriginalSourceAttackInputContentBindings === 'function' &&
        typeof i.assertAuthorityOriginalSourceAttackInputBindings === 'function',
      'defining World/Input content identity facets unavailable',
    )
    inputMethods = freeze({
      owners: w.readAuthorityOriginalSourceAttackInputOwners,
      metadata: i.assertAuthorityOriginalSourceAttackInputContentBindings,
      full: i.assertAuthorityOriginalSourceAttackInputBindings,
    })
  }
  return inputMethods
}
function content(owner: OriginalSourceAttackMotionContent): Content {
  const row = apply(weakGet, contents, [owner]) as Content | undefined
  check(row && !row.closed, 'unminted or disposed motion content')
  return row
}
function initial(row: Content): Readonly<{
  manager: Manager
  map: AuthorityMap
  actor: AuthorityEntity
  sources: OriginalGroundSources
  metadata: OriginalNpcEquipmentContent
  loader: AssetLoader
}> {
  const o = row.initial,
    manager = apply(deref, o.manager, []) as Manager | undefined,
    map = apply(deref, o.map, []) as AuthorityMap | undefined,
    actor = apply(deref, o.actor, []) as AuthorityEntity | undefined,
    sources = apply(deref, o.sources, []) as OriginalGroundSources | undefined,
    metadata = apply(deref, o.metadata, []) as OriginalNpcEquipmentContent | undefined,
    loader = apply(deref, o.loader, []) as AssetLoader | undefined
  check(manager && map && actor && sources && metadata && loader, 'initial content source owner expired')
  return { manager, map, actor, sources, metadata, loader }
}
function observe<T>(raw: AuthorityRawPlanningData, body: () => T): T {
  assertAuthorityRawPlanningData(raw)
  let value: T | undefined,
    error: unknown,
    failed = false
  try {
    value = body()
  } catch (fault) {
    failed = true
    error = fault
  }
  try {
    assertAuthorityRawPlanningData(raw)
  } catch (fault) {
    if (failed) throw new AggregateError([error, fault], 'Source content supplier and independent DATA close failed')
    throw fault
  }
  if (failed) throw error
  return value as T
}
function source(row: Content): ReturnType<typeof initial> {
  const o = initial(row),
    raw = row.initial.header
  observe(raw, () => metadataAssert(o.metadata, { sources: o.sources, manager: o.manager, map: o.map, actor: o.actor }))
  check(
    observe(raw, () => apply(sourceDocument, o.manager, [o.actor])) === row.initial.document,
    'initial loader document changed',
  )
  observe(raw, () => canonical(o.loader))
  return o
}
function compareWorld(bound: Bound, world: AuthorityOriginalSpellWorld): void {
  const current = apply(methods().owners, undefined, [world]) as WorldOwners
  for (let i = 0; i < worldKeys.length; i++) {
    const key = worldKeys[i]!
    check(current[key] === apply(deref, bound.owners[key]!, []), 'motion World owner tuple changed')
  }
}
function withContent<T>(owner: OriginalSourceAttackMotionContent, body: (row: Content) => T): T {
  const row = content(owner)
  check(!row.busy, 'motion content read is nonreentrant')
  row.busy = true
  const raw = createAuthorityRawPlanningData()
  let stamp: ReturnType<typeof captureManagerPlanningAllocation> | undefined
  try {
    const o = initial(row),
      bound = row.bound,
      registry = readAuthorityRawPlanningOwn(raw, o.manager, 'entities') as Manager['entities'],
      id = readAuthorityRawPlanningOwn(raw, o.actor, 'id')
    check(typeof id === 'string' && registryGet(registry, id) === o.actor, 'current source allocation is unavailable')
    stamp = captureManagerPlanningAllocation(o.manager, o.actor as never, registry)
    let value: T | undefined,
      failed = false,
      fault: unknown
    const close = (body: () => void) => {
      try {
        body()
      } catch (error) {
        fault = failed
          ? new AggregateError([fault, error], 'Motion content operation and independent close failed')
          : error
        failed = true
      }
    }
    try {
      if (bound) {
        const world = apply(deref, bound.world, []) as AuthorityOriginalSpellWorld | undefined,
          inputs = apply(deref, bound.inputs, []) as AuthorityOriginalSourceAttackInputs | undefined
        check(world && inputs, 'bound motion input owner expired')
        apply(methods().metadata, undefined, [inputs, world, o.actor, o.sources, o.metadata])
        compareWorld(bound, world)
      }
      source(row)
      value = body(row)
    } catch (error) {
      failed = true
      fault = error
    }
    if (bound)
      close(() => {
        const world = apply(deref, bound.world, []) as AuthorityOriginalSpellWorld | undefined,
          inputs = apply(deref, bound.inputs, []) as AuthorityOriginalSourceAttackInputs | undefined
        check(world && inputs, 'bound motion input owner expired')
        observe(row.initial.header, () => apply(methods().full, undefined, [inputs, world]))
        apply(methods().metadata, undefined, [inputs, world, o.actor, o.sources, o.metadata])
        compareWorld(bound, world)
      })
    close(() =>
      check(content(owner) === row && row.bound === bound, 'motion content retired or rebound during suppliers'),
    )
    close(() => assertAuthorityRawPlanningData(row.initial.header))
    close(() => assertAuthorityRawPlanningData(raw))
    close(() => assertManagerPlanningAllocation(o.manager, stamp!, o.actor as never, registry))
    if (failed) throw fault
    return value as T
  } finally {
    if (stamp) {
      const manager = apply(deref, row.initial.manager, []) as Manager | undefined
      if (manager) disposeManagerPlanningAllocation(manager, stamp)
    }
    disposeAuthorityRawPlanningData(raw)
    row.busy = false
  }
}
function disposeContent(this: OriginalSourceAttackMotionContent): void {
  const row = apply(weakGet, contents, [this]) as Content | undefined
  if (!row) return
  row.closed = true
  row.bound = undefined
  apply(weakDelete, contents, [this])
  disposeAuthorityRawPlanningData(row.initial.header)
}
export function bindOriginalSourceAttackMotionContent(
  owner: OriginalSourceAttackMotionContent,
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
): void {
  const row = content(owner)
  check(!row.bound && !row.binding && !row.busy, 'motion content can bind only once and is nonreentrant')
  row.binding = true
  try {
    const o = initial(row)
    // Private Input tuple/brand BEFORE any full Source supplier.
    apply(methods().metadata, undefined, [inputs, world, o.actor, o.sources, o.metadata])
    const before = apply(methods().owners, undefined, [world]) as WorldOwners
    check(before.manager === o.manager && before.map === o.map, 'motion content belongs to another World')
    withContent(owner, () => {
      observe(row.initial.header, () => apply(methods().full, undefined, [inputs, world]))
      return undefined
    })
    apply(methods().metadata, undefined, [inputs, world, o.actor, o.sources, o.metadata])
    const after = apply(methods().owners, undefined, [world]) as WorldOwners,
      owners = create(null) as Record<string, WeakRef<object>>
    for (let i = 0; i < worldKeys.length; i++) {
      const key = worldKeys[i]!
      check(after[key] === before[key], 'motion World owner tuple changed during binding')
      define(owners, key, {
        __proto__: null,
        value: new NativeWeakRef(after[key]),
        enumerable: true,
      } as PropertyDescriptor)
    }
    check(content(owner) === row && !row.bound, 'motion content retired or rebound during suppliers')
    assertAuthorityRawPlanningData(row.initial.header)
    row.bound = freeze({ world: new NativeWeakRef(world), inputs: new NativeWeakRef(inputs), owners: freeze(owners) })
  } finally {
    row.binding = false
  }
}
/** Defining immutable owner tuple only; no Source read or operation grant. */
export function assertOriginalSourceAttackMotionContentInitialBindings(
  owner: OriginalSourceAttackMotionContent,
  manager: Manager,
  map: AuthorityMap,
  actor: AuthorityEntity,
  sources: OriginalGroundSources,
  metadata: OriginalNpcEquipmentContent,
): void {
  const row = content(owner),
    o = initial(row)
  check(
    o.manager === manager && o.map === map && o.actor === actor && o.sources === sources && o.metadata === metadata,
    'motion content belongs to another initial Source owner tuple',
  )
}
export function assertOriginalSourceAttackMotionContentBindings(
  owner: OriginalSourceAttackMotionContent,
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
): void {
  const row = content(owner),
    bound = row.bound
  check(
    bound && apply(deref, bound.world, []) === world && apply(deref, bound.inputs, []) === inputs,
    'motion content is not paired to these actual World/Input owners',
  )
  withContent(owner, () => undefined)
}
/** Callback-free retained lifetime/identity fence. The clip reader still
 * performs its full Source and allocation close independently. */
export function assertOriginalSourceAttackMotionContentPlanningMetadata(
  owner: OriginalSourceAttackMotionContent,
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
): void {
  const row = content(owner),
    bound = row.bound
  check(
    bound &&
      !row.busy &&
      !row.binding &&
      apply(deref, bound.world, []) === world &&
      apply(deref, bound.inputs, []) === inputs,
    'motion content requires its exact idle bound World/Input pair',
  )
  const o = initial(row)
  apply(methods().metadata, undefined, [inputs, world, o.actor, o.sources, o.metadata])
  assertAuthorityRawPlanningData(row.initial.header)
  check(content(owner) === row && row.bound === bound, 'motion content retired during metadata close')
}
/** Bound Native reader, distinct from pre-startup asset inspection. */
export function readBoundOriginalSourceAttackMotionClip(
  owner: OriginalSourceAttackMotionContent,
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  requestedAid: number,
): OriginalSourceAttackMotionClip {
  assertOriginalSourceAttackMotionContentPlanningMetadata(owner, world, inputs)
  return readOriginalSourceAttackMotionClip(owner, requestedAid)
}
/** Native502220 file existence over the same sealed source role. Frame bits
 * do not select another file and are deliberately not range-checked here.
 * Unknown roles are unsupported, not invented missing-file verdicts. */
export function validateOriginalSourceAttackMotionArt(
  owner: OriginalSourceAttackMotionContent,
  requestedAid: number,
): 0 {
  return withContent(owner, row => {
    const word = uint(requestedAid),
      fields = decodeCritterArtId(word).fields,
      before = row.fields
    check(
      fields.type === before.type &&
        fields.body === before.body &&
        fields.gender === before.gender &&
        fields.armor === before.armor &&
        fields.shield === before.shield &&
        fields.palette === before.palette,
      'word is outside the sealed source body/equipment/palette',
    )
    const role = nativeString(fields.weapon) + '/' + nativeString(fields.animation),
      key = apply(mapGet, row.roles, [role]) as string | undefined,
      asset = key && (apply(mapGet, row.assets, [key]) as Asset | undefined)
    check(asset, 'word requires another genuine ART family')
    const resolved = resolveOriginalVisualArt(word, { mes: new NativeMap(), missingArt: row.missing })
    check(
      apply(stringLower, resolved.sourceEntry, []) === asset.key && resolved.resourcePath === asset.resource,
      'current requested word resolved to another source clip',
    )
    return 0
  })
}
export function validateBoundOriginalSourceAttackMotionArt(
  owner: OriginalSourceAttackMotionContent,
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  requestedAid: number,
): 0 {
  assertOriginalSourceAttackMotionContentPlanningMetadata(owner, world, inputs)
  return validateOriginalSourceAttackMotionArt(owner, requestedAid)
}
/** Immutable clip query, including before World construction. A numeric word
 * chooses only verified artwork; it never permits installing that word. */
export function readOriginalSourceAttackMotionClip(
  owner: OriginalSourceAttackMotionContent,
  requestedAid: number,
): OriginalSourceAttackMotionClip {
  return withContent(owner, row => {
    const word = uint(requestedAid),
      decoded = decodeCritterArtId(word),
      fields = decoded.fields,
      before = row.fields
    check(
      fields.type === before.type &&
        fields.body === before.body &&
        fields.gender === before.gender &&
        fields.armor === before.armor &&
        fields.shield === before.shield &&
        fields.palette === before.palette,
      'word is outside the sealed source body/equipment/palette',
    )
    const role = nativeString(fields.weapon) + '/' + nativeString(fields.animation),
      key = apply(mapGet, row.roles, [role]) as string | undefined,
      asset = key && (apply(mapGet, row.assets, [key]) as Asset | undefined)
    check(asset, 'word requires another genuine ART family')
    check(fields.frame < asset.frames, 'word frame exceeds actual source clip')
    const resolved = resolveOriginalVisualArt(word, { mes: new NativeMap(), missingArt: row.missing })
    check(
      apply(stringLower, resolved.sourceEntry, []) === asset.key && resolved.resourcePath === asset.resource,
      'current requested word resolved to another source clip',
    )
    return freeze({
      requestedAid: word,
      requestedFields: freeze({ ...fields }),
      sourceEntry: asset.entry,
      sourceSha256: asset.sourceSha,
      resolvedResourcePath: asset.resource,
      rawFps: asset.rawFps,
      sourceFlags: asset.sourceFlags,
      actionFrame: asset.actionFrame,
      framesPerRotation: asset.frames,
      motions: asset.motions,
    })
  })
}

function stageAndPng(
  ...args: Parameters<typeof validateOriginalArtAtlasStage>
): ReturnType<typeof validateOriginalArtAtlasStage> {
  try {
    return validateOriginalArtAtlasStage(...args)
  } catch (error) {
    if (error instanceof OriginalArtAtlasValidationError) fail(error.message)
    throw error
  }
}

/** Seal assets while the actual identity capture is active. World/Input need
 * not exist yet; later binding uses their defining private metadata facets. */
export async function loadOriginalSourceAttackMotionContent(
  supplied: Readonly<{
    reader: OriginalSourceAttackMotionContentReader
    manager: Manager
    map: AuthorityMap
    actor: AuthorityEntity
    sources: OriginalGroundSources
    metadata: OriginalNpcEquipmentContent
  }>,
): Promise<OriginalSourceAttackMotionContent> {
  const options = record(supplied, tupleKeys),
    o = create(null) as Record<string, unknown>
  for (let i = 0; i < tupleKeys.length; i++) {
    const key = tupleKeys[i]!
    const value = data(options, key)
    check(value && typeof value === 'object' && !isProxy(value), 'actual content owner required')
    define(o, key, { __proto__: null, value, enumerable: true } as PropertyDescriptor)
  }
  const owner = o.reader as OriginalSourceAttackMotionContentReader,
    r = reader(owner),
    manager = o.manager as Manager,
    map = o.map as AuthorityMap,
    actor = o.actor as AuthorityEntity,
    sources = o.sources as OriginalGroundSources,
    metadata = o.metadata as OriginalNpcEquipmentContent,
    header = createAuthorityRawPlanningData()
  let sealed = false
  try {
    metadataAssert(metadata, { sources, manager, map, actor })
    const game = readAuthorityRawPlanningOwn(header, manager, 'gameEngine')
    check(
      readAuthorityRawPlanningField(header, game, 'assetLoader') === r.loader,
      'captured reader belongs to another actual Manager loader',
    )
    for (let i = 0; i < actorKeys.length; i++) readAuthorityRawPlanningOwn(header, actor, actorKeys[i]!)
    const sourcePath = metadata.actorSource.sourcePath,
      aid = uint(data(metadata.actorSource.fields, 'CURRENT_AID')),
      decoded = decodeCritterArtId(aid)
    const human = metadata.actorSource.prototypeId === 17092
    check(
      metadata.actorSource.type === 'Npc' &&
        metadata.actorSource.typeId === 16 &&
        (metadata.actorSource.prototypeId === 17208 || human) &&
        decoded.fields.type === 2 &&
        decoded.fields.weapon === 0 &&
        decoded.fields.animation === 0 &&
        decoded.fields.frame === 0,
      'exact Source17208/17092 initial idle Critter family required',
    )
    if (human)
      check(
        decoded.fields.body === 0 &&
          decoded.fields.gender === 1 &&
          decoded.fields.armor === 5 &&
          decoded.fields.shield === 0,
        'Source17092 requires its reviewed Human male robe family',
      )
    const document = observe(header, () => apply(sourceDocument, manager, [actor]))
    check(
      typeof document === 'string' && document === entitySourceDocumentIdentity(metadata.actorSource.raw),
      'actual initial source document required',
    )
    const state: Content = {
      initial: {
        manager: new NativeWeakRef(manager),
        map: new NativeWeakRef(map),
        actor: new NativeWeakRef(actor),
        sources: new NativeWeakRef(sources),
        metadata: new NativeWeakRef(metadata),
        loader: new NativeWeakRef(r.loader),
        header,
        document,
        sourcePath,
      },
      aid,
      fields: freeze({ ...decoded.fields }),
      missing: new Uint8Array(),
      assets: new NativeMap(),
      roles: new NativeMap(),
      bound: undefined,
      closed: false,
      busy: false,
      binding: false,
    }
    const live = () => {
      check(reader(owner) === r, 'captured content reader changed')
      source(state)
    }
    const rulePath = human ? HUMAN_RULE : RULE,
      rawRule = await readCapturedContentBytes(r.capture, r.loader, rulePath)
    live()
    check(rawRule instanceof Uint8Array && rawRule.byteLength <= 2 * 1024 * 1024, 'bounded motion asset rule required')
    const parsed = parseJson(bufferFrom(rawRule).toString('utf8')),
      captured = await readCapturedContentJson(r.capture, r.loader, rulePath)
    live()
    check(sameJson(parsed, captured), 'captured motion rule changed')
    const rule = record(parsed, [
      'format',
      'version',
      'status',
      'actor',
      'initialCurrentAid',
      'diagnostic',
      'missingArt',
      'roles',
      'assets',
      'palettePolicy',
      'sourceFlagsPreserved',
    ])
    check(
      rule.format === 'openarcanum-private-original-source-attack-motion-assets' &&
        (human
          ? rule.version === 4
          : rule.version === 1 || rule.version === 2 || rule.version === 3 || rule.version === 5) &&
        rule.status === 'ASSETS_ONLY_NO_MOTION_OR_ATTACK_PERMISSION' &&
        rule.initialCurrentAid === aid &&
        rule.sourceFlagsPreserved === true,
      'owned motion asset rule differs',
    )
    const actorRef = file(rule.actor)
    check(
      actorRef.path === sourcePath || apply(stringEnds, actorRef.path, ['/' + sourcePath]),
      'rule identifies another Source actor',
    )
    const actorBytes = await bytes(owner, { ...actorRef, path: sourcePath })
    live()
    check(
      entitySourceDocumentIdentity(parseJson(bufferFrom(actorBytes).toString('utf8'))) === document,
      'declared actor bytes differ from actual loader source',
    )
    const missingRef = file(rule.missingArt),
      missing = await bytes(owner, missingRef)
    live()
    check(apply(stringEnds, missingRef.path, ['/art/missing.dat']), 'original missing.dat source required')
    const melee = !human && rule.version === 5,
      names = human ? humanRoleNames : melee ? meleeRoleNames : roleNames,
      weapons = human ? humanRoleWeapons : melee ? meleeRoleWeapons : roleWeapons,
      animations = human ? humanRoleAnimations : melee ? meleeRoleAnimations : roleAnimations,
      assetCount = human ? 7 : rule.version === 3 || melee ? 11 : rule.version === 2 ? 6 : 5,
      roleCount = human ? 7 : melee ? 19 : rule.version === 3 ? 13 : rule.version === 2 ? 7 : 6,
      assets = new NativeMap<string, Asset>(),
      assetRows = list(rule.assets, assetCount, melee ? 17 : assetCount),
      evidence: unknown[] = [hash(rawRule), metadata.identity, document, actorRef, missingRef]
    for (let index = 0; index < assetRows.length; index++) {
      const row = record(assetRows[index], [
          'key',
          'sourceEntry',
          'source',
          'provenance',
          'header',
          'paletteSlots',
          'storedRotations',
          'resourcePath',
          'atlasReused',
          'files',
        ]),
        sourceRef = file(row.source)
      check(
        safe(row.sourceEntry) &&
          typeof row.key === 'string' &&
          row.key === apply(stringLower, row.sourceEntry, []) &&
          typeof row.resourcePath === 'string' &&
          !apply(mapHas, assets, [row.key]),
        'unique real ART supplier required',
      )
      const raw = await bytes(owner, sourceRef)
      live()
      const art = parseArt(raw, row.sourceEntry, { trailingData: 'preserve' })
      check(
        sameJson(row.header, art.header) &&
          art.storedRotations === 8 &&
          int(art.header.framesPerRotation, 1, 32) &&
          int(art.header.fps, 1, 1000),
        'ordinary eight-direction native ART required',
      )
      check(sameJson(row.paletteSlots, [0, 1, 2, 3]) && art.palettes.length === 4, 'complete native palettes required')
      for (let i = 0; i < 4; i++) check(art.palettes[i]!.slot === i, 'native palette slot differs')
      const refs = list(row.files, 65, 65),
        files = new NativeMap<string, FileRef>()
      for (let i = 0; i < refs.length; i++) {
        const ref = file(refs[i])
        check(!apply(mapHas, files, [ref.path]), 'duplicate atlas path')
        apply(mapSet, files, [ref.path, ref])
      }
      const prefix = 'Gfx/2D/' + row.resourcePath,
        metaRef = apply(mapGet, files, [prefix + '/Meta.json']) as FileRef | undefined
      check(metaRef, 'native Meta reference required')
      const meta = record(await json(owner, metaRef), [
        'frameRate',
        'triggerFrame',
        'animated',
        'imageExtension',
        'paletteSlots',
        'frameCount',
        'stageCount',
        'sourceFlags',
      ])
      live()
      const standing = apply(stringEnds, row.resourcePath, ['/Stand']),
        attack =
          apply(stringEnds, row.resourcePath, ['/Throw']) ||
          apply(stringEnds, row.resourcePath, ['/Attack']) ||
          apply(stringEnds, row.resourcePath, ['/AttackLow'])
      check(
        art.header.flags === (standing || ((rule.version === 3 || melee || human) && attack) ? 0 : 2) &&
          meta.frameRate === art.header.fps &&
          meta.triggerFrame === art.header.actionFrame &&
          meta.animated === ((art.header.flags & 2) !== 0) &&
          meta.imageExtension === 'png' &&
          sameJson(meta.paletteSlots, [0, 1, 2, 3]) &&
          meta.frameCount === art.header.framesPerRotation &&
          meta.stageCount === 8 &&
          meta.sourceFlags === art.header.flags,
        'Meta differs from actual native ART',
      )
      const motions: (readonly (readonly [number, number])[])[] = []
      for (let palette = 0; palette < 4; palette++)
        for (let rotation = 0; rotation < 8; rotation++) {
          const stem = prefix + '/' + palette + '/' + direction[rotation],
            stageRef = apply(mapGet, files, [stem + '/Stage.json']) as FileRef | undefined,
            textureRef = apply(mapGet, files, [stem + '/Sprite.png']) as FileRef | undefined
          check(stageRef && textureRef, 'complete palette/direction atlas references required')
          const stage = await json(owner, stageRef)
          live()
          const texture = await bytes(owner, textureRef)
          live()
          const values = stageAndPng(stage, texture, art, row.resourcePath, palette, rotation)
          if (palette === decoded.fields.palette) append(motions, values)
          append(evidence, [stageRef, textureRef])
        }
      check(motions.length === 8, 'all actual source-palette directions required')
      apply(mapSet, assets, [
        row.key,
        freeze({
          key: row.key,
          entry: row.sourceEntry,
          resource: row.resourcePath,
          sourceSha: sourceRef.sha256,
          rawFps: art.header.fps,
          sourceFlags: art.header.flags,
          actionFrame: art.header.actionFrame,
          frames: art.header.framesPerRotation,
          motions: freeze(motions),
        }),
      ])
      append(evidence, [row.key, sourceRef, metaRef])
    }
    const roles = new NativeMap<string, string>(),
      requests = list(rule.roles, roleCount, roleCount)
    for (let index = 0; index < requests.length; index++) {
      const row = record(requests[index], [
          'role',
          'requestedRawId',
          'requestedFields',
          'assetKey',
          'resolvedVisual',
          'resolution',
        ]),
        requested = ((aid & ~(15 | (31 << 6))) | weapons[index]! | (animations[index]! << 6)) >>> 0,
        requestedFields = decodeCritterArtId(requested).fields,
        resolved = resolveOriginalVisualArt(requested, { mes: new NativeMap(), missingArt: missing }),
        asset =
          typeof row.assetKey === 'string' ? (apply(mapGet, assets, [row.assetKey]) as Asset | undefined) : undefined
      check(
        row.role === names[index] &&
          row.requestedRawId === requested &&
          sameJson(row.requestedFields, requestedFields) &&
          asset &&
          asset.key === apply(stringLower, resolved.sourceEntry, []) &&
          asset.resource === resolved.resourcePath,
        'actual requested ART role/alias differs',
      )
      const presented = applyOriginalVisualArtPresentation(resolved, {
        sourceFlags: asset.sourceFlags,
        storedRotations: 8,
        framesPerRotation: asset.frames,
        paletteSlots: [0, 1, 2, 3],
        sourceSha256: asset.sourceSha,
      })
      check(
        sameJson(row.resolvedVisual, presented.visual) && sameJson(row.resolution, presented.provenance),
        'declared native ART presentation differs',
      )
      apply(mapSet, roles, [nativeString(weapons[index]) + '/' + nativeString(animations[index]), asset.key])
    }
    if (!human)
      check(
        apply(mapGet, roles, ['8/6']) === apply(mapGet, roles, ['0/6']),
        'original BowRun alias must retain its actual UnarmedRun supplier',
      )
    if (melee) {
      check(
        apply(mapGet, roles, ['2/6']) === apply(mapGet, roles, ['0/6']) &&
          apply(mapGet, roles, ['2/14']) === apply(mapGet, roles, ['1/14']),
        'original Dagger run/throw aliases must retain their actual suppliers',
      )
      for (const key of assets.keys())
        check([...roles.values()].includes(key), 'every sealed melee supplier must have an actual requested role')
    }
    live()
    const value: OriginalSourceAttackMotionContent = freeze({
      profile: human ? HUMAN_PROFILE : PROFILE,
      identity: hash(stringify(evidence)),
      sourcePath,
      initialCurrentAid: aid,
      dispose: disposeContent,
    })
    apply(weakSet, contents, [value, { ...state, missing: Uint8Array.from(missing), assets, roles }])
    sealed = true
    return value
  } finally {
    if (!sealed) disposeAuthorityRawPlanningData(header)
  }
}
