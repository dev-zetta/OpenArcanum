// SPDX-License-Identifier: GPL-3.0-or-later
/** Byte-backed shared catalog only. This owner grants no actor/effect writer. */
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import AssetLoader, { assertConstructedAssetLoader } from '../../shared/assets/AssetLoader'
import { assertActiveContentIdentity, readCapturedContentBytes, readCapturedContentJson } from './ContentIdentity'
import {
  parseOriginalWeaponEyeCandy,
  originalWeaponEyeCandyAddress,
  originalWeaponProjectileSpeed,
  type OriginalWeaponEyeCandyIndex,
  type OriginalWeaponEyeCandyEntry,
} from '@openarcanum/original-formats/mes/OriginalWeaponEyeCandy'
export interface OriginalWeaponEyeCandyContent {
  readonly profile: 'source-weapon-eye-candy-content-v1'
  readonly identity: string
  dispose(): void
}
interface State {
  readonly loader: WeakRef<AssetLoader>
  readonly index: OriginalWeaponEyeCandyIndex
}
const contents = new WeakMap<object, State>(),
  loadJson = AssetLoader.prototype.loadJsonFile,
  loadFile = AssetLoader.prototype.loadFile,
  hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex')
function fail(detail: string): never {
  throw Object.assign(new Error('WeaponEyeCandy content: ' + detail), { code: 'INVALID_WEAPON_EYE_CANDY_CONTENT' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function exact(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact own data record required',
  )
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    check(d && Object.hasOwn(d, 'value'), 'own data required: ' + key)
    result[key] = d.value
  }
  return result
}
function canonical(loader: AssetLoader): void {
  assertConstructedAssetLoader(loader)
  check(
    !types.isProxy(loader) &&
      Object.getPrototypeOf(loader) === AssetLoader.prototype &&
      Object.getOwnPropertyDescriptor(loader, 'loadFile') === undefined &&
      AssetLoader.prototype.loadFile === loadFile,
    'actual canonical AssetLoader required',
  )
}
function state(owner: OriginalWeaponEyeCandyContent): State {
  check(owner && typeof owner === 'object' && !types.isProxy(owner), 'actual catalog owner required')
  const row = contents.get(owner)
  check(row, 'unminted or disposed catalog')
  const loader = row.loader.deref()
  check(loader, 'catalog loader expired')
  canonical(loader)
  return row
}
export function assertOriginalWeaponEyeCandyContent(owner: OriginalWeaponEyeCandyContent, loader?: AssetLoader): void {
  const row = state(owner)
  if (loader) check(row.loader.deref() === loader, 'catalog belongs to another loader')
}
function dispose(this: OriginalWeaponEyeCandyContent): void {
  contents.delete(this)
}
/** Active capture checks prevent late reconstruction from matching JSON. */
export async function loadOriginalWeaponEyeCandyContent(
  capture: unknown,
  loader: AssetLoader,
): Promise<OriginalWeaponEyeCandyContent> {
  const live = () => {
    canonical(loader)
    assertActiveContentIdentity(capture, loader, loadJson)
  }
  live()
  const raw = await readCapturedContentBytes(capture, loader, 'rules/OriginalWeaponEyeCandy.json')
  live()
  check(types.isUint8Array(raw) && raw.byteLength <= 65536, 'bounded catalog declaration bytes required')
  const json = await readCapturedContentJson(capture, loader, 'rules/OriginalWeaponEyeCandy.json')
  live()
  check(
    entitySourceDocumentIdentity(json) === entitySourceDocumentIdentity(JSON.parse(Buffer.from(raw).toString('utf8'))),
    'captured weapon declaration differs from its bytes',
  )
  const declaration = exact(json, ['format', 'version', 'source'])
  check(
    declaration.format === 'openarcanum-original-weapon-eye-candy' && declaration.version === 1,
    'unsupported catalog declaration',
  )
  const source = exact(declaration.source, ['path', 'bytes', 'sha256'])
  check(
    source.path === 'source/rules/WeaponEyeCandy.mes' &&
      typeof source.bytes === 'number' &&
      Number.isSafeInteger(source.bytes) &&
      source.bytes > 0 &&
      source.bytes <= 4 * 1024 * 1024 &&
      typeof source.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(source.sha256),
    'invalid weapon catalog source',
  )
  const input = await readCapturedContentBytes(capture, loader, source.path)
  live()
  check(
    types.isUint8Array(input) && input.byteLength === source.bytes && hash(input) === source.sha256,
    'weapon catalog bytes/hash differ',
  )
  const index = parseOriginalWeaponEyeCandy(input),
    owner = Object.freeze({
      profile: 'source-weapon-eye-candy-content-v1' as const,
      identity: hash(JSON.stringify([hash(raw), index.sha256, index.loadedGroups])),
      dispose,
    })
  live()
  contents.set(owner, { loader: new WeakRef(loader), index })
  return owner
}
export function readOriginalWeaponEyeCandyEntry(
  owner: OriginalWeaponEyeCandyContent,
  basicPrototypeId: number,
  componentIndex: number,
): OriginalWeaponEyeCandyEntry {
  const row = state(owner),
    address = originalWeaponEyeCandyAddress(basicPrototypeId, componentIndex),
    entry = row.index.entries[address.id]
  check(
    entry &&
      entry.row === address.row &&
      entry.basicPrototypeId === basicPrototypeId &&
      entry.componentIndex === componentIndex,
    'requested weapon effect is beyond the native loaded prefix',
  )
  return entry
}

/**4CE300 lookup, followed by DWORD+14h. A missing array index is distinct
 * from an in-range absent MES row initialized with speed0. No resource grant. */
export function readOriginalWeaponProjectileSpeed(owner: OriginalWeaponEyeCandyContent, key: number): number | null {
  const row = state(owner)
  check(Number.isSafeInteger(key) && key >= 0 && key % 5 === 2, 'actual nonnegative projectile component key required')
  const entry = row.index.entries[key]
  if (!entry) return null
  check(entry.id === key && entry.componentIndex === 2, 'projectile table role differs')
  return originalWeaponProjectileSpeed(entry.text)
}
