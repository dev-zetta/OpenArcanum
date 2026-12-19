// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  captureManagerPlanningSourceDocument,
  assertManagerPlanningSourceDocument,
  disposeManagerPlanningSourceDocument,
  type EntitySpatialAllocationStamp,
  type EntityPlanningSourceDocumentStamp,
} from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import GameMap from '../../shared/map/GameMap'
import {
  effectiveOriginalResourceStat,
  originalMaximumHitPoints,
  originalMaximumFatigue,
  foldOriginalResourceEffects,
  originalCurrentResource,
  OriginalCritterResourcesError,
  type OriginalResourceEffect,
} from '../../shared/character/OriginalCritterResources'
import { parseOriginalEffectRule, OriginalEffectRulesError } from '../../shared/character/OriginalEffectRules'
import {
  assertOriginalSocialCatalog,
  originalSocialInt,
  originalSocialIntCell,
  originalSocialIntEntries,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import {
  createAuthorityRawPlanningData,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn as own,
  readAuthorityRawPlanningField as field,
  readAuthorityRawPlanningArray as array,
  readAuthorityRawPlanningMutableFlags as flags,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { AuthorityMap } from './AuthorityTypes'
import { authorityEntities } from './AuthorityWorldScope'

/** Read-only original45D8D0 input. It grants no canonical resource binding,
 * damage/healing, fatigue, effect or combatLife projection ownership. */
export interface OriginalSourceNpcLifeReading {
  readonly status: 'source-readonly'
  readonly profile: 'original-source-npc-no-effects-hp-v1' | 'original-source-npc-effects-hp-v1'
  readonly sourcePath: string
  readonly hitPoints: number
  readonly maxHitPoints: number
  readonly life: 'alive' | 'dead'
}
export interface OriginalSourceNpcLifePolicy {
  readonly profile: 'original-source-npc-hp-policy-v2'
}
export interface OriginalSourceNpcPerceptionReading {
  readonly profile: 'original-source-npc-perception-v1'
  readonly sourcePath: string
  readonly fatiguePoints: number
  readonly maxFatigue: number
  readonly perception: number
  readonly level: number
}
interface PerceptionSource {
  readonly proof: AuthorityRawPlanningData
  readonly constitution: number
  readonly rawPerception: number
  readonly fatigue: readonly number[]
  readonly maxFatigue: number
  readonly perception: number
  readonly level: number
}
interface SourceRow {
  readonly perception?: PerceptionSource
  readonly actor: WeakRef<Entity>
  readonly prototypeActor: WeakRef<Entity>
  readonly allocation: EntitySpatialAllocationStamp
  readonly document: EntityPlanningSourceDocumentStamp
  readonly prototypeDocument: EntityPlanningSourceDocumentStamp
  readonly sourcePath: string
  readonly mapId: string
  readonly prototype: number
  readonly stats: readonly number[]
  readonly hp: readonly number[]
  readonly maximum: number
  readonly hasModifiers: boolean
}
interface Policy {
  readonly manager: WeakRef<Manager>
  readonly map: WeakRef<AuthorityMap>
  readonly rows: Map<string, SourceRow>
}
const mapPrototype = GameMap.prototype,
  mapManagerGetter = Object.getOwnPropertyDescriptor(mapPrototype, 'entityManager')!.get
const policies = new WeakMap<object, Policy>(),
  get = WeakMap.prototype.get,
  lookup = Map.prototype.get,
  deref = WeakRef.prototype.deref
// Same numeric v119 race identities as OriginalEntityProjection. Art body
// selectors are deliberately unrelated.4B0FD0 supplies the resource-stat caps.
const races = [
  'Human',
  'Dwarf',
  'Elf',
  'HalfElf',
  'Gnome',
  'Halfling',
  'HalfOrc',
  'HalfOgre',
  'DarkElf',
  'Ogre',
  'Orc',
] as const
const keys = ['strength', 'willpower', 'level', 'poisonLevel', 'race'] as const,
  slots = [0, 6, 17, 24, 27] as const
function fail(message: string): never {
  throw Object.assign(new Error('Original Source NPC life: ' + message), {
    code: 'UNSUPPORTED_ORIGINAL_SOURCE_NPC_LIFE',
  })
}
function policy(value: OriginalSourceNpcLifePolicy): Policy {
  const row =
    value && typeof value === 'object' && !types.isProxy(value)
      ? (get.call(policies, value) as Policy | undefined)
      : undefined
  if (!row) fail('foreign or disposed policy')
  return row
}
/** Captured only for retail mode from the genuine immutable Source catalog.
 * No actor IDs, prototypes, positions or health verdicts are hard-coded. The
 * bounded stat closure has no background/poison. Ordered immutable source
 * effects use the same verified parser and arithmetic as canonical resources;
 * this never creates a mutable effect or resource owner. */
export function captureOriginalSourceNpcLifePolicy(
  map: AuthorityMap,
  catalog: OriginalSocialCatalog,
): OriginalSourceNpcLifePolicy {
  assertOriginalSocialCatalog(catalog)
  if (!map || typeof map !== 'object' || types.isProxy(map)) fail('actual map required')
  const descriptor = Object.getOwnPropertyDescriptor(map, 'entityManager')
  let manager: Manager
  if (descriptor) {
    if (!Object.hasOwn(descriptor, 'value')) fail('map Manager accessor refused')
    manager = descriptor.value
  } else {
    if (
      Object.getPrototypeOf(map) !== mapPrototype ||
      Object.getOwnPropertyDescriptor(mapPrototype, 'entityManager')?.get !== mapManagerGetter
    )
      fail('foreign map Manager accessor')
    const world = Object.getOwnPropertyDescriptor(map, 'world')
    if (
      !world ||
      !Object.hasOwn(world, 'value') ||
      !world.value ||
      typeof world.value !== 'object' ||
      types.isProxy(world.value)
    )
      fail('map world DATA required')
    const value = Object.getOwnPropertyDescriptor(world.value, 'entityManager')
    if (!value || !Object.hasOwn(value, 'value')) fail('world Manager DATA required')
    manager = value.value
  }
  if (!(manager instanceof Manager) || types.isProxy(manager)) fail('actual Manager required')
  const rows = new Map<string, SourceRow>(),
    actors = new Map<string, Entity[]>()
  for (const value of authorityEntities(map)) {
    const actor = value as unknown as Entity
    if (actor.manager !== manager) fail('Source world Manager changed')
    const key = actor.sourcePath,
      list = actors.get(key) ?? []
    list.push(actor)
    actors.set(key, list)
  }
  try {
    for (const source of catalog.actors) {
      if (source.type !== 'Npc' || source.role !== 'source') continue
      const ids = originalSocialIntEntries(source, 'CRITTER_EFFECTS_IDX'),
        causes = originalSocialIntEntries(source, 'CRITTER_EFFECT_CAUSE_IDX')
      //4EA6C0 walks numeric indexes0..count-1. Do not compress sparse holes into
      // a different effect sequence, even when both arrays have matching holes.
      if (
        ids.length > 400 ||
        ids.length !== causes.length ||
        ids.some((row, index) => row.slot !== index || row.slot !== causes[index]!.slot) ||
        originalSocialInt(source, 'SPELL_FLAGS') !== 0
      )
        continue
      const cells = slots.map(slot => originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', slot))
      if (cells.some(cell => cell.kind !== 'value')) continue
      const stats = cells.map(cell => (cell.kind === 'value' ? cell.value : fail('stat cell changed')))
      if (stats[3] !== 0 || !races[stats[4]!]) continue
      const hp = ['HP_PTS', 'HP_ADJ', 'HP_DAMAGE'].map(key => originalSocialInt(source, key))
      let maximum: number,
        hasModifiers = false,
        perceptionSource: PerceptionSource | undefined
      try {
        const effects: OriginalResourceEffect[] = [],
          special: OriginalResourceEffect[] = []
        let supported = true
        for (let index = 0; index < ids.length; index++) {
          const rule = catalog.effectRules.rows.find(rule => rule.id === ids[index]!.value)
          if (!rule) {
            supported = false
            break
          }
          const parsed = parseOriginalEffectRule(rule.text),
            cause = causes[index]!.value
          //4B0490 recursively reads effective poison for ST. This closure proves
          // poison0, rather than silently dropping a poison modifier.4B0FD0 reads
          // raw race, so the same source race still supplies its stat caps.
          if (parsed.stats.some(change => change.id === 24)) {
            supported = false
            break
          }
          hasModifiers ||= rule.text.trim() !== ''
          effects.push({ cause, changes: parsed.stats })
          special.push({ cause, changes: parsed.special })
        }
        if (!supported) continue
        const context = { background: 0, poisonLevel: 0 } as const,
          strength = effectiveOriginalResourceStat(stats[0]!, 0, stats[4]!, effects, context),
          willpower = effectiveOriginalResourceStat(stats[1]!, 6, stats[4]!, effects, context),
          level = effectiveOriginalResourceStat(stats[2]!, 17, stats[4]!, effects, context)
        maximum = originalMaximumHitPoints({
          points: hp[0]!,
          adjustment: hp[1]!,
          level,
          strength,
          willpower,
          specialEffects: special,
        })
        const cn = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 2),
          pe = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 5),
          ft = ['CRITTER_FATIGUE_PTS', 'CRITTER_FATIGUE_ADJ', 'CRITTER_FATIGUE_DAMAGE'].map(key =>
            originalSocialInt(source, key),
          )
        const matches = actors.get(source.sourcePath),
          actor = matches?.length === 1 ? matches[0] : undefined
        if (actor && cn.kind === 'value' && pe.kind === 'value') {
          let proof: AuthorityRawPlanningData | undefined
          try {
            proof = createAuthorityRawPlanningData()
            const critter = own(proof, actor, 'critter'),
              currentStats = field(proof, critter, 'stats'),
              currentFatigue = field(proof, critter, 'fatigue')
            if (
              field(proof, currentStats, 'constitution') === cn.value &&
              field(proof, currentStats, 'perception') === pe.value &&
              ft.every(
                (value, index) => field(proof!, currentFatigue, ['points', 'adjustment', 'damage'][index]!) === value,
              )
            ) {
              const constitution = effectiveOriginalResourceStat(cn.value, 2, stats[4]!, effects, context),
                maxFatigue = originalMaximumFatigue({
                  points: ft[0]!,
                  adjustment: ft[1]!,
                  level,
                  constitution,
                  willpower,
                  specialEffects: special,
                }),
                perception = Math.max(1, Math.min(20, foldOriginalResourceEffects(pe.value, 5, effects)))
              originalCurrentResource(maxFatigue, ft[2]!)
              assertAuthorityRawPlanningData(proof)
              perceptionSource = Object.freeze({
                proof,
                constitution: cn.value,
                rawPerception: pe.value,
                fatigue: Object.freeze(ft),
                maxFatigue,
                perception,
                level,
              })
              proof = undefined
            }
          } catch {
            // Incomplete, accessor or unsupported numeric projections retain HP-only admission.
          } finally {
            if (proof) disposeAuthorityRawPlanningData(proof)
          }
        }
      } catch (error) {
        // Malformed rows and native IDIV faults stay unavailable. One unrelated
        // unsupported actor must not prevent capturing the rest of the map.
        if (error instanceof OriginalEffectRulesError || error instanceof OriginalCritterResourcesError) continue
        throw error
      }
      const matches = actors.get(source.sourcePath)
      if (!matches) continue
      if (matches.length !== 1) fail('Source actor missing or duplicated')
      const actor = matches[0]!,
        prototype = manager.prototypes.get(String(source.prototype))
      if (
        !prototype ||
        actor.base.type !== 'Npc' ||
        actor.base.prototype !== source.prototype ||
        actor.map?.id !== source.mapId
      )
        fail('initial Source allocation differs from catalog')
      rows.set(
        source.sourcePath,
        Object.freeze({
          perception: perceptionSource,
          actor: new WeakRef(actor),
          prototypeActor: new WeakRef(prototype),
          allocation: captureManagerSpatialAllocation(manager, actor),
          document: captureManagerPlanningSourceDocument(manager, actor),
          prototypeDocument: captureManagerPlanningSourceDocument(manager, prototype),
          sourcePath: source.sourcePath,
          mapId: source.mapId,
          prototype: source.prototype,
          stats: Object.freeze(stats),
          hp: Object.freeze(hp),
          maximum,
          hasModifiers,
        }),
      )
    }
  } catch (error) {
    for (const row of rows.values()) {
      if (row.perception) disposeAuthorityRawPlanningData(row.perception.proof)
      disposeManagerSpatialAllocation(manager, row.allocation)
      disposeManagerPlanningSourceDocument(manager, row.document)
      disposeManagerPlanningSourceDocument(manager, row.prototypeDocument)
    }
    throw error
  }
  const token = Object.freeze({ profile: 'original-source-npc-hp-policy-v2' } as const)
  policies.set(token, { manager: new WeakRef(manager), map: new WeakRef(map), rows })
  return token
}
/** Exact loader/allocation admission is performed by the defining Resource
 * owner. Every current operand and relevant alias is captured in its raw DATA
 * recipe, then passively rechecked across preparation/apply/undo. The Source
 * seed is usable only while no canonical resource or projection owns actor. */
export function captureOriginalSourceNpcLife(
  token: OriginalSourceNpcLifePolicy,
  manager: Manager,
  actor: Entity,
  recipe: AuthorityRawPlanningData,
): OriginalSourceNpcLifeReading | null {
  const row = policy(token),
    map = deref.call(row.map) as AuthorityMap | undefined
  if (deref.call(row.manager) !== manager || !map) fail('foreign or expired Manager/map')
  if (!actor || typeof actor !== 'object' || types.isProxy(actor) || !(actor instanceof Entity))
    fail('genuine allocation required')
  const sourcePath = own(recipe, actor, 'sourcePath'),
    source = typeof sourcePath === 'string' ? (lookup.call(row.rows, sourcePath) as SourceRow | undefined) : undefined
  if (!source) return null
  // Initial private allocation lifetime is independent of the registry wrapper.
  // Resource separately reserves exact CURRENT registry membership per body.
  if (deref.call(source.actor) !== actor) fail('Source allocation is not the initial genuine instance')
  assertManagerSpatialAllocation(manager, source.allocation, actor)
  assertManagerPlanningSourceDocument(manager, source.document, actor)
  const prototype = deref.call(source.prototypeActor) as Entity | undefined
  if (!prototype) fail('Source prototype expired')
  assertManagerPlanningSourceDocument(manager, source.prototypeDocument, prototype)
  const actorMap = own(recipe, actor, 'map'),
    base = own(recipe, actor, 'base'),
    critter = own(recipe, actor, 'critter'),
    spell = own(recipe, actor, 'spell'),
    stats = field(recipe, critter, 'stats'),
    health = field(recipe, base, 'health')
  if (
    own(recipe, actor, 'manager') !== manager ||
    !actorMap ||
    typeof actorMap !== 'object' ||
    own(recipe, actorMap, 'id') !== source.mapId ||
    field(recipe, base, 'type') !== 'Npc' ||
    field(recipe, base, 'prototype') !== source.prototype ||
    own(recipe, actor, 'combatLife') !== undefined ||
    Object.getOwnPropertyDescriptor(actor, 'combatLife') !== undefined
  )
    fail('Source allocation or independent life projection changed')
  // A same-id map from another world cannot satisfy the actual manager role.
  // Resource also pins the exact actor map/allocation and registry membership.
  const managerMap = Object.getOwnPropertyDescriptor(actorMap, 'entityManager')
  if (managerMap && own(recipe, actorMap, 'entityManager') !== manager) fail('Source map Manager changed')
  for (let i = 0; i < keys.length; i++)
    if (field(recipe, stats, keys[i]!) !== (i === 4 ? races[source.stats[i]!] : source.stats[i]))
      fail('current stat differs from immutable Source input')
  for (let i = 0; i < 3; i++)
    if (field(recipe, health, ['points', 'adjustment', 'damage'][i]!) !== source.hp[i])
      fail('current HP differs from immutable Source input')
  const spellFlags = field(recipe, spell, 'flags')
  field(recipe, spellFlags, Symbol.iterator)
  flags(recipe, spellFlags, [])
  for (const part of [base, critter, spell]) field(recipe, part, '_prototype')
  array(recipe, own(recipe, actor, 'components'))
  own(recipe, actor, 'prototype')
  // The catalog and parsed effect terms are immutable; every current HP/stat
  // operand above must still match them. No mutable Source effect projection
  // exists for this unbound allocation. Binding one revokes the no-owner proof.
  const current = originalCurrentResource(source.maximum, source.hp[2]!)
  return Object.freeze({
    status: 'source-readonly',
    profile: source.hasModifiers ? 'original-source-npc-effects-hp-v1' : 'original-source-npc-no-effects-hp-v1',
    sourcePath: source.sourcePath,
    hitPoints: current,
    maxHitPoints: source.maximum,
    life: current < 1 ? 'dead' : 'alive',
  })
}
/** Additional read on the same genuine unbound Source allocation. The defining
 * Resource owner retains the supplied recipe and excludes canonical bindings. */
export function captureOriginalSourceNpcPerception(
  token: OriginalSourceNpcLifePolicy,
  manager: Manager,
  actor: Entity,
  recipe: AuthorityRawPlanningData,
): OriginalSourceNpcPerceptionReading | null {
  const reading = captureOriginalSourceNpcLife(token, manager, actor, recipe)
  if (!reading) return null
  const source = lookup.call(policy(token).rows, reading.sourcePath) as SourceRow,
    terms = source.perception
  if (!terms) return null
  assertAuthorityRawPlanningData(terms.proof)
  const critter = own(recipe, actor, 'critter'),
    stats = field(recipe, critter, 'stats'),
    fatigue = field(recipe, critter, 'fatigue')
  if (
    field(recipe, stats, 'constitution') !== terms.constitution ||
    field(recipe, stats, 'perception') !== terms.rawPerception
  )
    fail('Source perception stat changed')
  for (let i = 0; i < 3; i++)
    if (field(recipe, fatigue, ['points', 'adjustment', 'damage'][i]!) !== terms.fatigue[i])
      fail('Source fatigue input changed')
  return Object.freeze({
    profile: 'original-source-npc-perception-v1',
    sourcePath: source.sourcePath,
    maxFatigue: terms.maxFatigue,
    fatiguePoints: originalCurrentResource(terms.maxFatigue, terms.fatigue[2]!),
    perception: terms.perception,
    level: terms.level,
  })
}
export function disposeOriginalSourceNpcLifePolicy(token: OriginalSourceNpcLifePolicy): void {
  const row = policy(token),
    manager = deref.call(row.manager) as Manager | undefined
  if (manager)
    for (const value of row.rows.values()) {
      if (value.perception) disposeAuthorityRawPlanningData(value.perception.proof)
      disposeManagerSpatialAllocation(manager, value.allocation)
      disposeManagerPlanningSourceDocument(manager, value.document)
      disposeManagerPlanningSourceDocument(manager, value.prototypeDocument)
    }
  policies.delete(token)
}
