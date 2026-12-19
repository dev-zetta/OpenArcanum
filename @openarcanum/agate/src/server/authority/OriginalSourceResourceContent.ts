// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readOriginalSocialCatalog,
  originalSocialActor,
  type OriginalSocialCatalog,
  type OriginalSocialDescriptor,
  type OriginalSocialWorldEntry,
} from '../dialogue/OriginalSocialCatalog'

/** A separate opt-in for the actual controlled Source PC. It grants no item
 * spell, merchant, conversation, NPC, combat or locomotion capability. */
export interface OriginalSourceResourceContent {
  readonly profile: 'controlled-pc64-v1'
  readonly actorId: '16086.json'
  readonly catalog: OriginalSocialCatalog
}
export interface OriginalSourceResourceReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readonly world: readonly OriginalSocialWorldEntry[]
}
function fail(detail: string): never {
  throw new Error(`Original Source resources: ${detail}`)
}
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length ||
    !keys.every(key => {
      const field = Object.getOwnPropertyDescriptor(value, key)
      return !!field && Object.hasOwn(field, 'value')
    })
  )
    fail('exact own DATA declaration required')
}
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part !== '.' && part !== '..')

/** The existing catalog reader checks the complete actual pre-startup world,
 * schemas, original reference projection and source effects before branding
 * the result. AuthorityResources still checks each genuine allocation/seed. */
export async function loadOriginalSourceResourceContent(
  document: unknown,
  reader: OriginalSourceResourceReader,
): Promise<OriginalSourceResourceContent | null> {
  if (document === undefined || document === null) return null
  exact(document, ['format', 'version', 'profile', 'actorId', 'social'])
  if (
    document.format !== 'openarcanum-original-source-resources' ||
    document.version !== 1 ||
    document.profile !== 'controlled-pc64-v1' ||
    document.actorId !== '16086.json'
  )
    fail('unsupported controlled resource declaration')
  exact(document.social, ['format', 'version', 'catalog', 'sha256'])
  const input = document.social
  if (
    input.format !== 'openarcanum-original-social-module' ||
    input.version !== 1 ||
    !safePath(input.catalog) ||
    !input.catalog.endsWith('.json') ||
    typeof input.sha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(input.sha256)
  )
    fail('invalid source catalog descriptor')
  const descriptor: OriginalSocialDescriptor = Object.freeze({
    format: 'openarcanum-original-social-module',
    version: 1,
    catalog: input.catalog,
    sha256: input.sha256,
  })
  if (!reader || typeof reader.readBytes !== 'function' || !Array.isArray(reader.world))
    fail('actual source world and captured catalog reader required')
  const bytes = await reader.readBytes(descriptor.catalog)
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > 32 * 1024 * 1024) fail('missing or oversized source catalog')
  const catalog = readOriginalSocialCatalog(bytes, descriptor, reader.world),
    source = originalSocialActor(catalog, '16086.json'),
    controlled = reader.world.filter(row => row.role === 'controlled-prototype')
  if (
    controlled.length !== 1 ||
    controlled[0]!.sourcePath !== '16086.json' ||
    controlled[0]!.type !== 'Pc' ||
    controlled[0]!.prototype !== 16086 ||
    source.role !== 'controlled-prototype' ||
    source.type !== 'Pc' ||
    source.prototype !== 16086 ||
    source.mapId !== controlled[0]!.mapId
  )
    fail('actual controlled PC16086 source required')
  return Object.freeze({ profile: 'controlled-pc64-v1', actorId: '16086.json', catalog })
}
