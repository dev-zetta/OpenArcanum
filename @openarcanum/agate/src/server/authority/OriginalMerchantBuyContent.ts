// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { parseOriginalInventorySourceBuyRow, type OriginalInventorySourceBuyList } from '@openarcanum/original-formats'
import { parseOriginalPrototype, type OriginalObjectRecord } from '@openarcanum/original-formats/maps/OriginalObject'
import {
  assertOriginalInventoryRecipeContent,
  originalInventoryRecipe,
  type OriginalInventoryRecipeContent,
  type OriginalInventoryRecipeFile,
  type OriginalInventoryRecipeReader,
} from './OriginalInventoryRecipeContent'

export interface OriginalMerchantBuyDocument {
  readonly format: 'openarcanum-original-merchant-buy-content'
  readonly version: 1
  readonly profile: 'source-gaylin-merchant-buy-v1'
  readonly sourceProfile: 'installed-inventory-ascii-v1'
  readonly recipeContentIdentity: string
  readonly inventorySource: 5
  readonly buySource: OriginalInventoryRecipeFile
  /** Complete unique PRO closure of the selected buy row. These source-only
   * records grant no runtime prototype, ART, item birth or transfer capability. */
  readonly prototypes: readonly {
    readonly basicPrototypeId: number
    readonly prototypeId: number
    readonly source: OriginalInventoryRecipeFile
    readonly facts: OriginalInventoryRecipeFile
  }[]
}
export interface OriginalMerchantBuyContent {
  readonly profile: 'source-gaylin-merchant-buy-v1'
  readonly identity: string
  readonly recipeContentIdentity: string
  readonly inventorySource: 5
  readonly prototypeValidation: 'strict-byte-backed-availability'
  readonly buyList: OriginalInventorySourceBuyList
  readonly prototypes: readonly Readonly<{
    basicPrototypeId: number
    prototypeId: number
    type: string
    sourceEntry: string
    sourceSha256: string
  }>[]
  readonly sourceHashes: Readonly<Record<string, string>>
}
const brands = new WeakMap<object, OriginalInventoryRecipeContent>()
const hash = (input: string | Uint8Array) => createHash('sha256').update(input).digest('hex')
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v))
const exact = (v: unknown, keys: readonly string[]): v is Record<string, unknown> =>
  record(v) && Reflect.ownKeys(v).length === keys.length && keys.every(key => Object.hasOwn(v, key))
const integer = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= 0x7fffffff
const path = (v: unknown): v is string =>
  typeof v === 'string' &&
  !!v &&
  v.length <= 1024 &&
  v === v.trim() &&
  !/[\\:\x00-\x1f\x7f]/.test(v) &&
  v.split('/').every(part => !!part && part !== '.' && part !== '..')
const file = (v: unknown): v is OriginalInventoryRecipeFile =>
  exact(v, ['path', 'sha256']) && path(v.path) && typeof v.sha256 === 'string' && /^[a-f0-9]{64}$/.test(v.sha256)
const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
function fail(detail: string): never {
  throw Object.assign(new Error(`Original merchant buy content: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_MERCHANT_BUY_CONTENT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}

// Original004685D0/00468610 and raw tables005B37FC/005B384C, independently
// byte-checked in the installed-recipe census. The last two range classes are
// special NPC basic families; their serialized object type remains Npc16.
const lower = [
  1000, 2008, 3023, 4006, 5028, 6029, 7038, 8042, 9056, 10057, 11059, 12060, 13061, 14062, 15065, 16066, 17067, 26000,
  27309, 28310,
] as const
const upper = [
  1008, 2023, 3061, 4051, 5029, 6179, 7042, 8293, 9057, 10145, 11143, 12063, 13062, 14130, 15213, 16079, 17317, 26008,
  27394, 28472,
] as const
const thresholds = lower.slice(1, 19)
function basicType(id: number): number | null {
  let kind = 0
  while (kind < 18 && id >= thresholds[kind]!) kind++
  if (kind === 18) kind = 16
  if (kind === 16) {
    if (id >= 0x6e96) kind = 19
    else if (id >= 0x6aad) kind = 18
  }
  return lower[kind]! <= id && id < upper[kind]! ? (kind > 17 ? 16 : kind) : null
}
export function assertOriginalMerchantBuyContent(
  value: unknown,
  recipes?: OriginalInventoryRecipeContent,
): asserts value is OriginalMerchantBuyContent {
  check(!!value && typeof value === 'object' && brands.has(value), 'uncaptured buy-list definition')
  if (recipes !== undefined) {
    assertOriginalInventoryRecipeContent(recipes)
    check(brands.get(value as object) === recipes, 'buy-list belongs to another captured recipe catalog')
  }
}
export function originalMerchantBuyList(
  content: OriginalMerchantBuyContent,
  sourceId: number,
): OriginalInventorySourceBuyList {
  assertOriginalMerchantBuyContent(content)
  check(sourceId === content.inventorySource, 'buy-list is outside the admitted source5 closure')
  return content.buyList
}

/**004BFAA0 parses the ASCII buy row;004BF5D0 only copies its native struct.
 * Each numeric token runs00468610,004685A0 then004E5470. The last helper accepts
 * a NULL handle, so nonnull PRO byte availability here is an explicit stricter
 * authority intake policy, not proof of native process-local handle existence.
 * No supplied callback or content flag can approve a missing source record. */
export async function loadOriginalMerchantBuyContent(
  value: unknown,
  reader: OriginalInventoryRecipeReader,
  recipes: OriginalInventoryRecipeContent,
): Promise<OriginalMerchantBuyContent | null> {
  if (value === null || value === undefined) return null
  assertOriginalInventoryRecipeContent(recipes)
  let input: unknown
  try {
    input = structuredClone(value)
  } catch {
    return fail('descriptor must be a detached source document')
  }
  check(
    exact(input, [
      'format',
      'version',
      'profile',
      'sourceProfile',
      'recipeContentIdentity',
      'inventorySource',
      'buySource',
      'prototypes',
    ]) &&
      input.format === 'openarcanum-original-merchant-buy-content' &&
      input.version === 1 &&
      input.profile === 'source-gaylin-merchant-buy-v1' &&
      input.sourceProfile === 'installed-inventory-ascii-v1' &&
      input.recipeContentIdentity === recipes.identity &&
      input.inventorySource === 5 &&
      file(input.buySource) &&
      Array.isArray(input.prototypes) &&
      input.prototypes.length <= 300 &&
      input.prototypes.every(
        row =>
          exact(row, ['basicPrototypeId', 'prototypeId', 'source', 'facts']) &&
          integer(row.basicPrototypeId) &&
          integer(row.prototypeId) &&
          file(row.source) &&
          file(row.facts),
      ),
    'invalid descriptor or recipe source binding',
  )
  const d = input as unknown as OriginalMerchantBuyDocument
  originalInventoryRecipe(recipes, d.inventorySource)
  check(
    reader &&
      typeof reader.readBytes === 'function' &&
      typeof reader.readJson === 'function' &&
      d.buySource.sha256 === recipes.buySource.sha256 &&
      recipes.sourceHashes[d.buySource.path] === d.buySource.sha256,
    'complete buy MES must be the captured v1 recipe source',
  )
  const readBytes = reader.readBytes.bind(reader),
    readJson = reader.readJson.bind(reader),
    captured = new Map<string, { sha256: string; bytes: Buffer }>()
  let total = 0
  const bytes = async (ref: OriginalInventoryRecipeFile): Promise<Buffer> => {
    const old = captured.get(ref.path)
    if (old) {
      check(old.sha256 === ref.sha256, 'conflicting source reference')
      return old.bytes
    }
    const value = await readBytes(ref.path)
    check(
      value instanceof Uint8Array && value.length > 0 && value.length <= 4 * 1024 * 1024,
      `missing or oversized ${ref.path}`,
    )
    const copy = Buffer.from(value)
    check(hash(copy) === ref.sha256, `changed ${ref.path}`)
    total += copy.length
    check(total <= 16 * 1024 * 1024, 'buy source closure exceeds16MiB')
    captured.set(ref.path, { sha256: ref.sha256, bytes: copy })
    return copy
  }
  const source = await bytes(d.buySource)
  check(source.equals(Buffer.from(recipes.buySource.text, 'ascii')), 'buy MES bytes differ from the captured source')
  const selected = recipes.buySource.rows.find(row => row.id === d.inventorySource)
  check(selected, 'selected buy row is absent; no implicit empty or ALL list is admitted')
  const byBasic = new Map<number, OriginalObjectRecord>(),
    serialized = new Set<number>()
  for (const row of d.prototypes) {
    const kind = basicType(row.basicPrototypeId)
    check(
      kind !== null &&
        !byBasic.has(row.basicPrototypeId) &&
        !serialized.has(row.prototypeId) &&
        row.prototypeId === row.basicPrototypeId + 20,
      'duplicate, invalid native basic range or serialized prototype mapping',
    )
    let facts: unknown
    try {
      facts = JSON.parse((await bytes(row.facts)).toString('utf8'))
    } catch {
      return fail(`invalid JSON ${row.facts.path}`)
    }
    check(
      record(facts) &&
        path(facts.sourceEntry) &&
        /^proto\/\d{6}[^/]*\.pro$/i.test(facts.sourceEntry) &&
        Number(/^proto\/(\d{6})/i.exec(facts.sourceEntry)![1]) === row.prototypeId &&
        isDeepStrictEqual(facts, await readJson(row.facts.path)),
      'prototype facts or source entry changed',
    )
    const native = parseOriginalPrototype(await bytes(row.source), facts.sourceEntry)
    check(
      native.prototype === row.prototypeId &&
        native.typeId === kind &&
        native.prototypeId.kind === 'blocked' &&
        native.serializedId.kind === 'prototype' &&
        native.serializedId.id === row.prototypeId &&
        isDeepStrictEqual(native, facts),
      'complete PRO bytes, type, serialized identity or facts differ',
    )
    const prior = recipes.templates.find(template => template.basicPrototypeId === row.basicPrototypeId)
    if (prior)
      check(
        prior.sourceSha256 === row.source.sha256 &&
          recipes.sourceHashes[row.source.path] === row.source.sha256 &&
          recipes.sourceHashes[row.facts.path] === row.facts.sha256 &&
          isDeepStrictEqual(prior.sourceRecord, native),
        'shared recipe/buy prototype must retain its exact v1 source refs',
      )
    byBasic.set(row.basicPrototypeId, native)
    serialized.add(row.prototypeId)
  }
  const buyList = parseOriginalInventorySourceBuyRow(selected, {
    sourceEntry: recipes.buySource.sourceEntry,
    validateBasicPrototype: id => basicType(id) !== null,
    validateResolvedPrototype: id => byBasic.has(id),
  })
  const used = new Set(buyList.prototypes)
  check(
    used.size === byBasic.size && [...byBasic.keys()].every(id => used.has(id)),
    'complete selected buy PRO closure is missing or contains unused declarations',
  )
  const sourceHashes = Object.freeze(
    Object.fromEntries([...captured].sort(([a], [b]) => order(a, b)).map(([name, ref]) => [name, ref.sha256])),
  )
  const prototypes = Object.freeze(
    [...byBasic]
      .sort(([a], [b]) => a - b)
      .map(([basicPrototypeId, native]) =>
        Object.freeze({
          basicPrototypeId,
          prototypeId: native.prototype,
          type: native.type,
          sourceEntry: native.sourceEntry,
          sourceSha256: native.sourceSha256,
        }),
      ),
  )
  const identity = hash(JSON.stringify([d.profile, recipes.identity, d.inventorySource, sourceHashes, buyList]))
  const content: OriginalMerchantBuyContent = Object.freeze({
    profile: d.profile,
    identity,
    recipeContentIdentity: recipes.identity,
    inventorySource: d.inventorySource,
    prototypeValidation: 'strict-byte-backed-availability',
    buyList,
    prototypes,
    sourceHashes,
  })
  brands.set(content, recipes)
  return content
}
