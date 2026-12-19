// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import AssetLoader, { assertConstructedAssetLoader } from '../../shared/assets/AssetLoader'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import { resolveOriginalVisualArt } from '@openarcanum/original-formats/art/OriginalVisualArt'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { assertActiveContentIdentity, readCapturedContentBytes, readCapturedContentJson } from './ContentIdentity'

export interface OriginalPortalArtSource {
  readonly path: string
  readonly sourceEntry: string
  readonly sha256: string
}
export interface OriginalPortalArtDocument {
  readonly format: 'openarcanum-original-portal-art'
  readonly version: 1
  readonly mes: OriginalPortalArtSource
  readonly arts: readonly OriginalPortalArtSource[]
}
declare const portalArtBrand: unique symbol
export interface OriginalPortalArtContent {
  readonly [portalArtBrand]: true
  readonly identity: string
}
export interface OriginalPortalArtInfo {
  readonly status: 0
  readonly frameCount: number
  readonly fps: number
  readonly sourceFlags: number
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly resourcePath: string
}
interface Content {
  readonly loader: WeakRef<AssetLoader>
  readonly mes: ReadonlyMap<string, ReadonlyMap<number, string>>
  readonly rows: ReadonlyMap<string, OriginalPortalArtInfo>
  readonly checked: ReadonlySet<string>
}
const contents = new WeakMap<object, Content>(),
  mapGet = Map.prototype.get,
  weakGet = WeakMap.prototype.get,
  deref = WeakRef.prototype.deref,
  apply = Reflect.apply
function fail(detail: string): never {
  throw Object.assign(new Error('Original Portal ART: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_PORTAL_ART' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function sha(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex')
}
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain record required',
  )
  const actual = Reflect.ownKeys(value)
  check(
    actual.length === keys.length && actual.every(key => typeof key === 'string' && keys.includes(key)),
    'exact fields required',
  )
  for (const key of keys) {
    const row = Object.getOwnPropertyDescriptor(value, key)
    check(row && Object.hasOwn(row, 'value'), 'own DATA required')
  }
  return value as Record<string, unknown>
}
function source(value: unknown): OriginalPortalArtSource {
  const row = record(value, ['path', 'sourceEntry', 'sha256'])
  check(
    typeof row.path === 'string' &&
      /^source\/OriginalPortalArt\/[A-Za-z0-9_. -]+$/.test(row.path) &&
      !row.path.endsWith('/..'),
    'bounded private Portal source path required',
  )
  check(
    typeof row.sourceEntry === 'string' && /^art\/portal\/[A-Za-z0-9_. -]+$/i.test(row.sourceEntry),
    'original Portal source entry required',
  )
  check(typeof row.sha256 === 'string' && /^[a-f0-9]{64}$/.test(row.sha256), 'source SHA256 required')
  return Object.freeze({ path: row.path, sourceEntry: row.sourceEntry, sha256: row.sha256 })
}
/** Content-only lookup. The captured Source/Native caller owns the object and
 * writer; an ART record alone grants neither execution nor mutation. */
export function readOriginalPortalArtInfo(
  owner: OriginalPortalArtContent,
  requestedAid: number,
): OriginalPortalArtInfo {
  const row =
    owner && typeof owner === 'object' && !types.isProxy(owner)
      ? (apply(weakGet, contents, [owner]) as Content | undefined)
      : undefined
  check(row, 'genuine Portal ART content required')
  check(
    Number.isInteger(requestedAid) && requestedAid >= 0 && requestedAid <= 0xffffffff && requestedAid >>> 28 === 3,
    'Portal AID required',
  )
  const loader = apply(deref, row.loader, []) as AssetLoader | undefined
  check(loader, 'Portal ART loader expired')
  assertConstructedAssetLoader(loader)
  const resolved = resolveOriginalVisualArt(requestedAid, { mes: row.mes }),
    key = resolved.sourceEntry.toLowerCase(),
    info = apply(mapGet, row.rows, [key]) as OriginalPortalArtInfo | undefined
  check(info && row.checked.has(key), 'requested Portal family has no reviewed converted metadata')
  check(resolved.resourcePath === info.resourcePath, 'Portal source resolution changed')
  // art_get_info accepts logical frame bits outside the physical clip; the
  // frame stepping primitive, not this header query, decides its next frame.
  return info
}
/** Capture all source headers and review converted playback metadata for the
 * actual initially loaded Portal families before content identity is sealed. */
export async function loadOriginalPortalArtContent(
  capture: unknown,
  loader: AssetLoader,
  document: unknown,
  requestedAids: readonly number[],
): Promise<OriginalPortalArtContent> {
  assertConstructedAssetLoader(loader)
  assertActiveContentIdentity(capture, loader)
  const d = record(document, ['format', 'version', 'mes', 'arts'])
  check(d.format === 'openarcanum-original-portal-art' && d.version === 1, 'Portal ART declaration version1 required')
  check(Array.isArray(d.arts) && d.arts.length > 0 && d.arts.length <= 4096, 'bounded Portal ART source set required')
  const refs = d.arts.map(source),
    mesRef = source(d.mes),
    read = async (ref: OriginalPortalArtSource) => {
      const raw = await readCapturedContentBytes(capture, loader, ref.path)
      check(
        Buffer.isBuffer(raw) && raw.length > 0 && raw.length <= 32 * 1024 * 1024 && sha(raw) === ref.sha256,
        'source bytes differ: ' + ref.path,
      )
      return raw
    }
  check(mesRef.sourceEntry.toLowerCase() === 'art/portal/portal.mes', 'original Portal MES required')
  const mesBytes = await read(mesRef),
    mes = new Map([['art/portal/portal.mes', parseOriginalMes(mesBytes)]]),
    rows = new Map<string, OriginalPortalArtInfo>(),
    checked = new Set<string>(),
    evidence: unknown[] = [mesRef]
  for (const ref of refs) {
    const key = ref.sourceEntry.toLowerCase()
    check(key.endsWith('.art') && !rows.has(key), 'unique Portal ART source required')
    const art = parseArt(await read(ref), ref.sourceEntry, { trailingData: 'preserve' }),
      header = art.header
    check(Number.isInteger(header.fps) && header.fps >= 0 && header.fps <= 1000, 'bounded original ART fps required')
    const resourcePath = 'Original/portal/' + ref.sourceEntry.slice('art/portal/'.length, -4)
    rows.set(
      key,
      Object.freeze({
        status: 0,
        frameCount: header.framesPerRotation,
        fps: header.fps,
        sourceFlags: header.flags,
        sourceEntry: ref.sourceEntry,
        sourceSha256: ref.sha256,
        resourcePath,
      }),
    )
    evidence.push(ref)
  }
  check(Array.isArray(requestedAids) && requestedAids.length <= 100000, 'bounded initial Portal artwork set required')
  for (const aid of requestedAids) {
    check(Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff && aid >>> 28 === 3, 'initial Portal AID required')
    const resolved = resolveOriginalVisualArt(aid, { mes }),
      key = resolved.sourceEntry.toLowerCase(),
      info = rows.get(key)
    check(info, 'loaded Portal artwork is missing from original sources')
    if (checked.has(key)) continue
    const meta = (await readCapturedContentJson(
      capture,
      loader,
      'Gfx/2D/' + resolved.resourcePath + '/Meta.json',
    )) as Record<string, unknown> | null
    check(
      meta &&
        meta.frameCount === info.frameCount &&
        meta.frameRate === info.fps &&
        meta.sourceFlags === info.sourceFlags,
      'converted Portal metadata differs from original ART',
    )
    // MES spelling is authoritative for the converted resource's case.
    rows.set(key, Object.freeze({ ...info, resourcePath: resolved.resourcePath }))
    checked.add(key)
    evidence.push([resolved.resourcePath, meta])
  }
  assertActiveContentIdentity(capture, loader)
  assertConstructedAssetLoader(loader)
  const identity = sha(Buffer.from(JSON.stringify(evidence))),
    owner = Object.freeze({ identity }) as OriginalPortalArtContent
  contents.set(owner, { loader: new WeakRef(loader), mes, rows, checked })
  return owner
}
