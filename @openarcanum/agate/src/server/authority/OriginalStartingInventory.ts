// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types as startingInventoryTypes } from 'node:util'
import { readOwnedRegistryProperty, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
const startingInventoryIsProxy = startingInventoryTypes.isProxy
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import {
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  originalSocialIntCell,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import type { ActorEntity } from './AuthorityTypes'

interface SourceFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalStartingInventoryDescriptor {
  readonly format: 'openarcanum-original-starting-inventory'
  readonly version: 1
  readonly phase: 'fresh-game-before-starting-shop'
  readonly sourceProfile: string
  readonly actorId: '16086.json'
  readonly background: SourceFile
  readonly clothing: SourceFile
  readonly fallbackClothing: SourceFile
}
export interface OriginalStartingClothing {
  readonly format: 'openarcanum-original-starting-clothing'
  readonly version: 1
  readonly prototypeId: 8069 | 8130
  readonly basicPrototypeId: 8049 | 8110
  readonly sourceSha256: string
  readonly fields: Readonly<Record<string, unknown>>
}
export interface OriginalStartingInventoryContent {
  readonly identity: string
  readonly sourceProfile: string
  readonly actorId: '16086.json'
  readonly backgroundId: 0
  readonly goldQuantity: number
  readonly clothing: OriginalStartingClothing
  readonly fallbackClothing: OriginalStartingClothing
  /** Original464D20 result after exact original ART availability validation. */
  readonly clothingPermission: 0 | 9
}
export interface OriginalStartingInventoryReader {
  /** Exact captured bytes must also participate in the world's content identity. */
  readBytes(path: string): Promise<Uint8Array | undefined>
  /** Source ART existence/decoding, never a guessed or fallback renderer asset. */
  artExists(rawId: number): Promise<boolean>
}
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const id = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 1024 &&
  value === value.trim() &&
  !/[\x00-\x1f\x7f]/.test(value)
const path = (value: unknown): value is string =>
  id(value) && !/[\\:]/.test(value) && value.split('/').every(part => !!part && part !== '.' && part !== '..')
const integer = (value: unknown): value is number => Number.isSafeInteger(value)
function invalid(message: string): never {
  throw Object.assign(new Error(`Original starting inventory: ${message}`), {
    code: 'UNSUPPORTED_ORIGINAL_INITIALIZATION',
  })
}
const sourceFile = (value: unknown): value is SourceFile =>
  exact(value, ['path', 'sha256']) && path(value.path) && sha(value.sha256)
const cloneFrozen = <T>(value: T): T => {
  const copy = structuredClone(value)
  const freeze = (item: unknown): void => {
    if (item && typeof item === 'object') {
      for (const child of Object.values(item)) freeze(child)
      Object.freeze(item)
    }
  }
  freeze(copy)
  return copy
}

function clothing(input: Uint8Array, prototypeId: 8069 | 8130): OriginalStartingClothing {
  let value: unknown
  try {
    value = JSON.parse(Buffer.from(input).toString('utf8'))
  } catch {
    return invalid('clothing facts are not JSON')
  }
  const primary = prototypeId === 8069,
    basic = primary ? 8049 : 8110
  if (
    !exact(value, ['format', 'version', 'prototypeId', 'basicPrototypeId', 'sourceSha256', 'fields']) ||
    value.format !== 'openarcanum-original-starting-clothing' ||
    value.version !== 1 ||
    value.prototypeId !== prototypeId ||
    value.basicPrototypeId !== basic ||
    !sha(value.sourceSha256) ||
    !record(value.fields)
  )
    invalid('clothing source identity/profile')
  const f = value.fields as Record<string, unknown>
  // The reviewed mundane default clothing has no scripts, effects or extra
  // grants. Complete raw PRO facts remain in private content, not public code.
  for (const key of [
    'SPELL_FLAGS',
    'ITEM_FLAGS',
    'ITEM_MAGIC_TECH_COMPLEXITY',
    'ITEM_MAGIC_WEIGHT_ADJ',
    'ITEM_MANA_STORE',
    'ITEM_SPELL_MANA_STORE',
    'ITEM_AI_ACTION',
    'ARMOR_MAGIC_AC_ADJ',
    'ARMOR_MAGIC_SILENT_MOVE_ADJ',
    'ARMOR_UNARMED_BONUS_DAMAGE',
  ]) {
    if (!Object.hasOwn(f, key) || f[key] !== 0) invalid(`unreviewed clothing ${key}`)
  }
  if (
    f.SCRIPTS_IDX !== null ||
    f.ITEM_PARENT !== null ||
    f.ITEM_INV_LOCATION !== 0 ||
    f.DESCRIPTION !== basic ||
    f.ARMOR_FLAGS !== (primary ? 10 : 2) ||
    !integer(f.CURRENT_AID) ||
    f.CURRENT_AID >>> 28 !== 6 ||
    (f.CURRENT_AID & 0x400) !== 0 ||
    !integer(f.ITEM_INV_AID) ||
    f.ITEM_INV_AID >>> 28 !== 6 ||
    ((f.ITEM_INV_AID >>> 14) & 7) !== 0 ||
    !integer(f.ITEM_USE_AID_FRAGMENT) ||
    f.ITEM_USE_AID_FRAGMENT >>> 28 !== 6 ||
    !integer(f.ITEM_WEIGHT) ||
    f.ITEM_WEIGHT < 0 ||
    !integer(f.ARMOR_AC_ADJ) ||
    f.ARMOR_AC_ADJ < 0
  )
    invalid('unsupported clothing category/effects')
  return cloneFrozen(value) as unknown as OriginalStartingClothing
}

/** Original545E80→460FF0→4C26F0. This bounded complete initializer supports
 * the imported empty Human-male/background0 prototype only. Nonzero skill tools
 * or background item lists require a broader initializer, never silent omission. */
export async function loadOriginalStartingInventory(
  value: unknown,
  catalog: OriginalSocialCatalog,
  reader: OriginalStartingInventoryReader,
): Promise<OriginalStartingInventoryContent | null> {
  if (value === null || value === undefined) return null
  if (
    !exact(value, [
      'format',
      'version',
      'phase',
      'sourceProfile',
      'actorId',
      'background',
      'clothing',
      'fallbackClothing',
    ]) ||
    value.format !== 'openarcanum-original-starting-inventory' ||
    value.version !== 1 ||
    value.phase !== 'fresh-game-before-starting-shop' ||
    value.actorId !== '16086.json' ||
    typeof value.sourceProfile !== 'string' ||
    !/^[a-z][a-z0-9._:-]{0,127}$/.test(value.sourceProfile) ||
    !sourceFile(value.background) ||
    !sourceFile(value.clothing) ||
    !sourceFile(value.fallbackClothing)
  )
    invalid('invalid explicit fresh-game declaration')
  const descriptor = cloneFrozen(value) as unknown as OriginalStartingInventoryDescriptor
  const actor = originalSocialActor(catalog, descriptor.actorId),
    reviewed = deriveReviewedOriginalOrdinaryStats(catalog, descriptor.actorId)
  if (
    actor.role !== 'controlled-prototype' ||
    actor.prototype !== 16086 ||
    reviewed.profile !== 'source-human-pc64' ||
    reviewed.stats[26] !== 1 ||
    reviewed.stats[27] !== 0 ||
    originalSocialInt(actor, 'PC_BACKGROUND') !== 0 ||
    originalSocialInt(actor, 'CRITTER_AUTO_LEVEL_SCHEME') !== 0 ||
    originalSocialInt(actor, 'CRITTER_INVENTORY_SOURCE') !== 0 ||
    originalSocialInt(actor, 'CRITTER_INVENTORY_NUM') !== 0 ||
    actor.fields.CRITTER_GOLD !== null ||
    actor.fields.CRITTER_INVENTORY_LIST_IDX !== null
  )
    invalid('actor is not the reviewed uninitialized source PC')
  for (const [field, slot] of [
    ['CRITTER_TECH_SKILL_IDX', 2],
    ['CRITTER_BASIC_SKILL_IDX', 10],
  ] as const) {
    const cell = originalSocialIntCell(actor, field, slot)
    if (cell.kind !== 'value' || cell.value !== 0) invalid('starting skill tools require their own complete profile')
  }
  const sources = [descriptor.background, descriptor.clothing, descriptor.fallbackClothing]
  const bytes = await Promise.all(
    sources.map(async source => {
      const input = await reader.readBytes(source.path)
      if (!(input instanceof Uint8Array) || input.length > 256 * 1024 || hash(input) !== source.sha256)
        invalid(`missing/changed source ${source.path}`)
      return input
    }),
  )
  const rows = new Map<number, string>()
  for (const match of Buffer.from(bytes[0]!)
    .toString('latin1')
    .matchAll(/\{\s*(\d+)\s*\}\s*\{([^}]*)\}/g)) {
    const key = Number(match[1])
    if (!integer(key) || rows.has(key)) invalid('duplicate/invalid background row')
    rows.set(key, match[2]!)
  }
  const money = rows.get(3)
  if (!money || !/^\s*\d+\s*$/.test(money) || Number(money) !== 400 || !rows.has(4) || rows.get(4)!.trim() !== '')
    invalid('incomplete or unsupported background0 inventory')
  const suit = clothing(bytes[1]!, 8069),
    fallback = clothing(bytes[2]!, 8130)
  // 464D20/465AE0: reviewed medium male, ordinary Critter body; replace only
  // armor selector/palette using the original use-art fragment, then art_exists.
  const current = originalSocialInt(actor, 'CURRENT_AID') >>> 0,
    fragment = suit.fields.ITEM_USE_AID_FRAGMENT as number
  if (current >>> 28 !== 2) invalid('source PC art type')
  const armor = (fragment >>> 6) & 15,
    palette = (fragment >>> 4) & 3
  if (armor >= 10) invalid('unreviewed clothing art subtype')
  const permissionArt = ((current & ~0xf00030) | (armor << 20) | (palette << 4)) >>> 0
  const available = await reader.artExists(permissionArt)
  if (typeof available !== 'boolean') invalid('source clothing ART availability is unavailable')
  return Object.freeze({
    identity: hash(JSON.stringify([descriptor, bytes.map(hash), actor.source.sourceSha256, permissionArt, available])),
    sourceProfile: descriptor.sourceProfile,
    actorId: descriptor.actorId,
    backgroundId: 0,
    goldQuantity: Number(money),
    clothing: suit,
    fallbackClothing: fallback,
    clothingPermission: available ? 0 : 9,
  })
}

export interface CreatedStartingItem {
  readonly id: string
  readonly prototypeId: number
  readonly type: 'Gold' | 'Armor'
}
export interface OriginalStartingInventoryMarker {
  readonly version: 1
  readonly contentIdentity: string
  readonly actorId: '16086.json'
  readonly phase: 'complete'
  readonly goldId: string
  readonly clothingId: string
  readonly clothingPrototypeId: 8069 | 8130
  readonly rejectedClothingId: string | null
}
export interface OriginalStartingInventoryDraft {
  /** All methods stage real ECS/ownership/grid effects; none publish eagerly. */
  createGold(basicPrototypeId: 9056, quantity: number): CreatedStartingItem
  createClothing(source: OriginalStartingClothing): CreatedStartingItem
  transfer(item: CreatedStartingItem): boolean
  clothingPermission(item: CreatedStartingItem, wearableCategory: 1006): number
  destroyRejectedClothing(item: CreatedStartingItem): void
  finish(): PreparedScriptParticipant
  /** Validate the actual committed real objects, reciprocal lists/cache/grid. */
  assertApplied(marker: OriginalStartingInventoryMarker): void
  discard(): void
}
export interface OriginalStartingInventoryHost {
  readonly actor: ActorEntity
  begin(): OriginalStartingInventoryDraft
}
export interface PreparedOriginalStartingInventory extends PreparedScriptParticipant {
  readonly marker: OriginalStartingInventoryMarker
  discard(): void
  publish(): void
}
const sameDescriptor = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean =>
  a === undefined || b === undefined
    ? a === b
    : a.value === b.value &&
      a.get === b.get &&
      a.set === b.set &&
      a.writable === b.writable &&
      a.configurable === b.configurable &&
      a.enumerable === b.enumerable
function captureActor(host: OriginalStartingInventoryHost): {
  references(allowInventoryWrites?: boolean): void
  collections(): void
} {
  const actor = host.actor,
    base = actor.base,
    critter = actor.critter,
    map = actor.map,
    manager = map.entityManager
  const ownedRegistry =
    manager && typeof manager === 'object' && !startingInventoryIsProxy(manager)
      ? readOwnedRegistryProperty(manager, 'entities')
      : null
  if (ownedRegistry) {
    if (registryMapGet(ownedRegistry, actor.id) !== actor) invalid('PC is not the retained registered instance')
  } else if (!(manager?.entities instanceof Map) || manager.entities.get(actor.id) !== actor)
    invalid('PC is not the retained registered instance')
  const fields: { object: object; key: PropertyKey; descriptor: PropertyDescriptor | undefined; value: unknown }[] = []
  const capture = (object: object, keys: readonly PropertyKey[]) => {
    for (const key of keys)
      fields.push({
        object,
        key,
        descriptor: Object.getOwnPropertyDescriptor(object, key),
        value: Reflect.get(object, key),
      })
  }
  capture(host, ['actor'])
  capture(actor, ['id', 'sourcePath', 'base', 'critter', 'map', 'visual', 'pc', 'spell'])
  capture(base, ['type', 'prototype', 'flags', 'location', 'offset'])
  capture(base.location, ['x', 'y'])
  if (base.offset) capture(base.offset, ['x', 'y'])
  capture(critter, ['inventory', 'inventoryIndex', 'inventorySource', 'goldId', 'flags'])
  capture(manager, ['entities'])
  capture(map, ['id', 'entityManager', 'world', 'authorityWorld', 'getTile', 'getSectorFromLocation'])
  const registry = ownedRegistry ?? manager.entities,
    entries = [...registry],
    inventory = critter.inventory
  const descriptors = (value: object) =>
    Reflect.ownKeys(value).map(key => [key, Object.getOwnPropertyDescriptor(value, key)] as const)
  const arrays = [inventory, ...inventory].map(value => ({ value, fields: descriptors(value) }))
  const flagSets = [
    ...new Set(
      [base.flags, critter.flags, actor.spell?.flags].filter((flags): flags is NonNullable<typeof flags> => !!flags),
    ),
  ].map(flags => ({
    flags,
    values: JSON.stringify([...flags]),
    set: Reflect.get(flags, '_set'),
    descriptor: Object.getOwnPropertyDescriptor(flags, '_set'),
  }))
  return {
    references(allowInventoryWrites = false) {
      for (const field of fields) {
        if (
          allowInventoryWrites &&
          ((field.object === critter && ['inventory', 'inventoryIndex', 'goldId'].includes(String(field.key))) ||
            (field.object === manager && field.key === 'entities'))
        )
          continue
        if (
          !sameDescriptor(Object.getOwnPropertyDescriptor(field.object, field.key), field.descriptor) ||
          Reflect.get(field.object, field.key) !== field.value
        )
          invalid('stale initialization actor reference/descriptor')
      }
      if (ownedRegistry) {
        const current = readOwnedRegistryProperty(manager, 'entities')
        if (host.actor !== actor || !current || registryMapGet(current, actor.id) !== actor)
          invalid('stale initialization PC registration')
      } else if (host.actor !== actor || manager.entities.get(actor.id) !== actor)
        invalid('stale initialization PC registration')
    },
    collections() {
      const current = [...registry]
      if (
        current.length !== entries.length ||
        current.some(([key, value], index) => key !== entries[index]![0] || value !== entries[index]![1])
      )
        invalid('stale initialization registry contents')
      for (const row of arrays)
        if (
          Reflect.ownKeys(row.value).length !== row.fields.length ||
          row.fields.some(
            ([key, descriptor]) => !sameDescriptor(Object.getOwnPropertyDescriptor(row.value, key), descriptor),
          )
        )
          invalid('stale initialization inventory contents')
      for (const row of flagSets)
        if (
          !sameDescriptor(Object.getOwnPropertyDescriptor(row.flags, '_set'), row.descriptor) ||
          Reflect.get(row.flags, '_set') !== row.set ||
          JSON.stringify([...row.flags]) !== row.values
        )
          invalid('stale initialization flags')
    },
  }
}

/** Owns only the saved phase marker. Real objects are retained by the host and
 * captured as initial fixed ownership after this transaction commits. */
export default class OriginalStartingInventory {
  private state: OriginalStartingInventoryMarker | null = null
  private pending: object | null = null
  readonly content: OriginalStartingInventoryContent
  constructor(content: OriginalStartingInventoryContent) {
    this.content = cloneFrozen(content)
  }
  snapshot(): OriginalStartingInventoryMarker | null {
    return this.state ? structuredClone(this.state) : null
  }
  validateCheckpoint(value: unknown): void {
    if (
      !this.state ||
      !exact(value, [
        'version',
        'contentIdentity',
        'actorId',
        'phase',
        'goldId',
        'clothingId',
        'clothingPrototypeId',
        'rejectedClothingId',
      ]) ||
      Object.keys(this.state).some(key => value[key] !== (this.state as unknown as Record<string, unknown>)[key])
    )
      invalid('saved initialization marker differs from the fixed initial inventory')
  }
  prepare(host: OriginalStartingInventoryHost): PreparedOriginalStartingInventory {
    if (this.state || this.pending) invalid('fresh-game inventory already initialized or reserved')
    const actor = host.actor,
      component = actor.critter,
      inventory = component.inventory
    if (
      actor.sourcePath !== this.content.actorId ||
      actor.base.type !== 'Pc' ||
      actor.base.prototype !== 16086 ||
      component.goldId !== null ||
      component.inventorySource !== 0 ||
      component.inventoryIndex !== 0 ||
      !Array.isArray(inventory) ||
      inventory.length !== 0
    )
      invalid('live PC is not empty; initialization must not erase existing items')
    const baseline = captureActor(host),
      reservation = {}
    this.pending = reservation
    let draft: OriginalStartingInventoryDraft | undefined
    let cleanup: (() => void) | undefined
    try {
      draft = host.begin()
      if (!draft || typeof draft.discard !== 'function') invalid('host has no staged resource cleanup')
      cleanup = draft.discard.bind(draft)
      const methods = Object.fromEntries(
        [
          'createGold',
          'createClothing',
          'transfer',
          'clothingPermission',
          'destroyRejectedClothing',
          'finish',
          'assertApplied',
        ].map(key => {
          const method = Reflect.get(draft!, key)
          if (typeof method !== 'function') invalid(`missing synchronous host method ${key}`)
          return [key, method.bind(draft)]
        }),
      ) as unknown as Omit<OriginalStartingInventoryDraft, 'discard'>
      const gold = methods.createGold(9056, this.content.goldQuantity)
      if (!id(gold?.id) || gold.prototypeId !== 9076 || gold.type !== 'Gold' || methods.transfer(gold) !== true)
        invalid('starting Gold creation/insertion failed')
      let clothes = methods.createClothing(this.content.clothing),
        rejected: string | null = null
      if (
        !id(clothes?.id) ||
        clothes.id === gold.id ||
        clothes.prototypeId !== 8069 ||
        clothes.type !== 'Armor' ||
        methods.transfer(clothes) !== true
      )
        invalid('starting clothing creation/insertion failed')
      const permission = methods.clothingPermission(clothes, 1006)
      if (permission !== this.content.clothingPermission)
        invalid('clothing permission differs from reviewed source content')
      if (permission !== 0) {
        rejected = clothes.id
        if (methods.destroyRejectedClothing(clothes) !== undefined)
          invalid('rejected clothing destruction must be synchronous')
        clothes = methods.createClothing(this.content.fallbackClothing)
        if (
          !id(clothes?.id) ||
          clothes.id === gold.id ||
          clothes.id === rejected ||
          clothes.prototypeId !== 8130 ||
          clothes.type !== 'Armor' ||
          methods.transfer(clothes) !== true
        )
          invalid('fallback clothing creation/insertion failed')
      }
      const marker: OriginalStartingInventoryMarker = Object.freeze({
        version: 1,
        contentIdentity: this.content.identity,
        actorId: this.content.actorId,
        phase: 'complete',
        goldId: gold.id,
        clothingId: clothes.id,
        clothingPrototypeId: clothes.prototypeId as 8069 | 8130,
        rejectedClothingId: rejected,
      })
      const transaction = methods.finish()
      if (!transaction || typeof transaction.apply !== 'function' || typeof transaction.rollback !== 'function')
        invalid('host returned no initialization transaction')
      const applyHost = transaction.apply.bind(transaction),
        rollbackHost = transaction.rollback.bind(transaction),
        publishHost = transaction.publish?.bind(transaction)
      baseline.references()
      baseline.collections()
      let applied = false,
        finished = false,
        published = false,
        discarded = false
      let committed: ReturnType<typeof captureActor> | undefined
      const discard = () => {
        if (discarded) return
        if (applied) invalid('roll back staged initialization before discarding')
        discarded = true
        try {
          cleanup!()
        } finally {
          if (this.pending === reservation) this.pending = null
        }
      }
      return {
        marker,
        apply: () => {
          if (applied || finished) invalid('stale/replayed initialization')
          let started = false
          try {
            if (this.state || this.pending !== reservation) invalid('stale initialization reservation')
            baseline.references()
            baseline.collections()
            started = true
            applyHost()
            applied = true
            baseline.references(true)
            baseline.collections()
            if (methods.assertApplied(marker) !== undefined)
              invalid('committed object validation must finish synchronously')
            committed = captureActor(host)
            this.state = marker
          } catch (error) {
            if (started) rollbackHost()
            applied = false
            finished = true
            discard()
            throw error
          }
        },
        rollback: () => {
          if (published) invalid('published initialization cannot be rolled back')
          if (applied) {
            if (this.state !== marker) invalid('superseded initialization marker')
            baseline.collections()
            committed!.references()
            committed!.collections()
            rollbackHost()
            this.state = null
            applied = false
          }
          finished = true
          discard()
        },
        discard,
        publish: () => {
          if (!applied || finished || this.state !== marker) invalid('only committed initialization may publish once')
          baseline.collections()
          committed!.references()
          committed!.collections()
          finished = true
          published = true
          this.pending = null
          publishHost?.()
        },
      }
    } catch (error) {
      try {
        cleanup?.()
      } finally {
        if (this.pending === reservation) this.pending = null
      }
      throw error
    }
  }
}
