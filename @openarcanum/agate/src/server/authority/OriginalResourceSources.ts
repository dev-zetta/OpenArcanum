// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
import { registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import Entity from '../../shared/entity/Entity'
import {
  effectiveOriginalResourceStat,
  foldOriginalResourceEffects,
  originalCarryCapacity,
  originalMaximumHitPoints,
  originalMaximumFatigue,
  type OriginalResourceEffect,
} from '../../shared/character/OriginalCritterResources'
import type { OriginalResistanceType } from '../../shared/character/OriginalCritterDamage'
import { parseOriginalEffectRule, type OriginalEffectRule } from '../../shared/character/OriginalEffectRules'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  originalSocialIntCell,
  originalSocialIntEntries,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import type { OriginalSourceCombatSkillTerms, OriginalSourceCombatSkillId } from '../combat/OriginalSourceCombatSkill'
import type { OriginalPcArmorSource, OriginalNpcArmorSource } from '../combat/OriginalArmorClass'
import { originalFatigueHealRate } from '../combat/OriginalFatigue'
import type { OriginalSourceAptitudeTerms } from '../combat/OriginalSourceAptitude'
import type { ProgressionState } from './CharacterProgression'
import type { ActorEntity, AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { authorityEntities, sameAuthorityWorld } from './AuthorityWorldScope'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningMutableFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { OriginalSourceActorWords } from './OriginalSourceActorWords'

/** Source terms for one PC64 resistance query, before current worn Armor and
 * the native final fold/clamp. This is not a complete resistance getter. */
export interface OriginalPc64ResistanceSource {
  readonly profile: 'original-pc64-resistance-source-v1'
  readonly resistanceType: OriginalResistanceType
  readonly base: number
  readonly effects: readonly OriginalResourceEffect[]
  readonly constitution?: number
}
/** Immutable initial NPC base/effect terms. Worn armor, effective CN and the
 * original query order belong to the live43D6D0 host, not this Source reader. */
export interface OriginalSourceNpcResistanceSource {
  readonly profile: 'original-source-npc-resistance-source-v1'
  readonly resistanceType: OriginalResistanceType
  readonly base: number
  readonly effects: readonly OriginalResourceEffect[]
}
/** Read-only selected Source17208/17092 recipe. This is not a current Speed verdict:
 * Native must query actual controlled-PC and actor words in4B0490 order. */
export interface OriginalSourceNpcMotionTerms {
  readonly profile: 'original-source17208-motion-stat-terms-v1' | 'original-source17092-motion-stat-terms-v1'
  readonly dexterity: number
  readonly speedEffects: readonly OriginalResourceEffect[]
  readonly minimumSpeed: 1
  readonly maximumSpeed: 100
}
export interface OriginalSourceSpecialFoldReading {
  readonly profile: 'original-source-special-fold-v1'
  readonly special: 3 | 4 | 5 | 6 | 9
  readonly input: number
  readonly value: number
  readonly ignoreInnate: boolean
  readonly effects: readonly OriginalResourceEffect[]
}
export type OriginalSourceConstitutionQuery = 'current' | 'maximum' | 'minimum'
/** Immutable native E4/E5 construction evidence. Current effect state belongs
 * to AuthorityResources; these rows and their parsed rules never change. */
export interface OriginalResourceSeedEffect {
  readonly id: number
  readonly cause: number
  readonly rule: OriginalEffectRule
}
export interface OriginalResourceSource {
  readonly id: string
  readonly entity: AuthorityEntity
  readonly profile:
    | 'original-pc64'
    | 'original-npc82-68'
    | 'original-npc82-71'
    | 'original-npc84-64'
    | 'original-npc85-71'
    | 'original-npc79-330-66'
    | 'original-npc80-69'
    | 'original-npc77-64'
  readonly identity: string
  readonly initialHealthDamage: number
  readonly initialFatigueDamage: number
  validate(): void
  readonly initialEffects: readonly OriginalResourceSeedEffect[]
  /** Current physical words for the admitted Source projection. A separate
   * Native owner may supersede these words; this grants no flag write role. */
  sourceActorWords(afterValidation: () => void): OriginalSourceActorWords
  maximum(
    character: ProgressionState | null,
    currentSpecialEffects?: readonly OriginalResourceEffect[],
  ): { readonly maxHealth: number; readonly maxFatigue: number }
  /** Exact initial ST recipe for admitted Source NPCs; no ordinary stat or write role. */
  sourceNpcStrength?(): number
  sourceNpcCarryCapacity?(): number
  sourceNpcDamageBonus?(): number
  pcDamageBonus?(strength: number | null, created: boolean, afterValidation: () => void): number
  /** Initial Source PE projection and immutable effects; no stat write grant. */
  sourceNpcPerception?(afterValidation: () => void): number
  /** CN is already a mandatory raw resource maximum dependency at intake. */
  sourceNpcConstitution?(afterValidation: () => void): number
  sourceNpcLevel?(afterValidation: () => void): number
  sourceNpcHealRate?(afterValidation: () => void): number
  sourceAptitudeTerms?(afterValidation: () => void): OriginalSourceAptitudeTerms
  pcArmorSource?(dexterity: number | null, created: boolean, afterValidation: () => void): OriginalPcArmorSource
  sourceNpcArmorSource?(afterValidation: () => void): OriginalNpcArmorSource
  pcHealRate?(constitution: number | null, created: boolean, afterValidation: () => void): number
  /** Immutable original0xe3, admitted with its actual loader projection. */
  pcCriticalHitChart?(afterValidation: () => void): number
  pcConstitution?(
    query: OriginalSourceConstitutionQuery,
    readCharacter: () => Readonly<{ constitution: number | null; created: boolean }>,
    afterValidation: () => void,
  ): number
  pcPerception?(
    readCharacter: () => Readonly<{ perception: number | null; created: boolean }>,
    afterValidation: () => void,
  ): number
  sourceCombatSkillTerms?(
    skill: OriginalSourceCombatSkillId,
    afterValidation: () => void,
  ): OriginalSourceCombatSkillTerms
  sourceSpecialFold?(
    specialId: 3 | 4 | 5 | 6 | 9,
    value: number,
    ignoreInnate: boolean,
    afterValidation: () => void,
  ): OriginalSourceSpecialFoldReading
  /**4EA4A0 counts matching original0xe4 IDs, independently of effect causes. */
  sourceEffectCount?(effectId: number, afterValidation: () => void): number
  /** Exact ordered80/69 or77/64 Source recipe; callback is the defining Resource
   * owner's closing review, inside the Source DATA/allocation fence. */
  sourceNpcMotionTerms?(afterValidation: () => void): OriginalSourceNpcMotionTerms
  pc64ResistanceSource?(
    type: OriginalResistanceType,
    constitution: number | null,
    created: boolean,
    afterValidation: () => void,
  ): OriginalPc64ResistanceSource
  sourceNpcResistanceSource?(
    type: OriginalResistanceType,
    afterValidation: () => void,
  ): OriginalSourceNpcResistanceSource
}
const captureAllocation = Manager.prototype.captureEntityAllocation
const documentIdentity = Manager.prototype.sourceDocumentIdentity
const sourceRegistryGet = registryMapGet,
  sourceFreeze = Object.freeze,
  sourceDefine = Object.defineProperty,
  sourceString = String
function motionAppend<T>(rows: T[], value: T): void {
  sourceDefine(rows, sourceString(rows.length), {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original resource sources: ${detail}`), { code: 'RESOURCE_SOURCE_UNAVAILABLE' })
}
const i32 = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const statKeys = ['strength', 'constitution', 'willpower', 'level', 'poisonLevel', 'race'] as const
const statSlots = [0, 2, 6, 17, 24, 27] as const
const resistanceKeys = ['damage', 'fire', 'electrical', 'poison', 'magic'] as const
const effectText = new Map<number, string>([
  [64, ''],
  [77, 'st -2, in +4, cn +2'],
  [82, 'st +1, in -1'],
  [68, 'wp +2, haggle +2, badreactionadj +10, cn -2, age +70'],
  [71, 'st +4, resistdamage +10, be -1, in -4, prowling -2'],
  [84, 'dx +2, in +1, pe +2'],
  [85, 'st +2, dx +1, cn +2, ch -1, be -2'],
  [79, 'in +1, pe +2, wp +2, ch +2'],
  [330, 'st -1, cn +1'],
  [66, 'wp +1, dx +1, be +1, cn -2, st -1, repair -2, firearms -2, picklock -2, armtrap -2, magicpts +3, age +180'],
  [80, 'st +2, dx +1, cn +2, pe +1, ch -1'],
  [69, 'dx +2, prowling +2, dodge +1, crithitchance +5, st -3, age +30'],
])
/** Optional explicit startup declaration. This selects supplier-backed source
 * paths only; captureOriginalResourceSources separately authenticates the real
 * current Manager allocations and immutable resource seeds. No metadata,
 * generated actor, follower or ART profile implies this declaration. */
export function readOriginalResourceActorIds(
  input: unknown,
  catalog: OriginalSocialCatalog,
  mapId: string,
): readonly string[] {
  assertOriginalSocialCatalog(catalog)
  if (input === undefined || input === null) return Object.freeze([])
  const data = (value: object, key: PropertyKey): unknown => {
    const d = Object.getOwnPropertyDescriptor(value, key)
    if (!d || !Object.hasOwn(d, 'value')) fail('resource actor declaration requires own DATA')
    return d.value
  }
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input)) ||
    Reflect.ownKeys(input).length !== 3 ||
    !['format', 'version', 'actorIds'].every(key => Object.hasOwn(input, key)) ||
    data(input, 'format') !== 'openarcanum-original-resource-actors' ||
    data(input, 'version') !== 1
  )
    fail('invalid resource actor declaration')
  const rows = data(input, 'actorIds')
  if (!Array.isArray(rows) || types.isProxy(rows) || Object.getPrototypeOf(rows) !== Array.prototype)
    fail('plain resource actor list required')
  const count = data(rows, 'length')
  if (
    typeof count !== 'number' ||
    !Number.isInteger(count) ||
    count < 0 ||
    count > 128 ||
    Reflect.ownKeys(rows).length !== count + 1
  )
    fail('bounded dense resource actor list required')
  const result: string[] = []
  for (let i = 0; i < count; i++) {
    const id = data(rows, String(i))
    if (
      typeof id !== 'string' ||
      !id ||
      id.length > 1024 ||
      /[\\:\x00-\x1f\x7f]/.test(id) ||
      id.split('/').some(part => !part || part === '.' || part === '..') ||
      result.includes(id)
    )
      fail('unique full source resource path required')
    const source = originalSocialActor(catalog, id),
      ordinary =
        source.prototype === 17139 || source.prototype === 17208 || source.prototype === 17092
          ? null
          : deriveReviewedOriginalOrdinaryStats(catalog, id)
    if (
      source.sourcePath !== id ||
      source.mapId !== mapId ||
      source.role !== 'source' ||
      source.type !== 'Npc' ||
      (source.prototype === 17106
        ? ordinary?.profile !== 'source-human-lukan84-64'
        : source.prototype === 17262
          ? ordinary?.profile !== 'source-halfogre-hench85-71'
          : source.prototype !== 17139 && source.prototype !== 17208 && source.prototype !== 17092)
    )
      fail('resource actor is outside the explicit selected source profiles')
    result.push(id)
  }
  return Object.freeze(result)
}
/** Exact selected resource profiles, not a general effect parser or source
 * actor selector inferred from the final roster. A genuine catalog, actual
 * Manager allocation, canonical prototype and matching current resource input
 * fields are all required. Source component fields remain immutable seed data;
 * AuthorityResources alone owns subsequent mutable damage. */
export function captureOriginalResourceSources(options: {
  readonly map: AuthorityMap
  readonly player: ActorEntity
  readonly catalog: OriginalSocialCatalog
  readonly actorIds: readonly string[]
}): readonly OriginalResourceSource[] {
  const { map, player, catalog } = options,
    manager = map.entityManager as unknown
  assertOriginalSocialCatalog(catalog)
  const selection = options.actorIds
  if (
    !(manager instanceof Manager) ||
    !selection ||
    typeof selection !== 'object' ||
    types.isProxy(selection) ||
    !Array.isArray(selection) ||
    Object.getPrototypeOf(selection) !== Array.prototype
  )
    fail('genuine world and explicit bounded actor selection required')
  const size = Object.getOwnPropertyDescriptor(selection, 'length')?.value
  if (!Number.isInteger(size) || size < 1 || size > 128 || Reflect.ownKeys(selection).length !== size + 1)
    fail('bounded dense actor selection required')
  const actorIds: string[] = []
  for (let index = 0; index < size; index++) {
    const d = Object.getOwnPropertyDescriptor(selection, String(index))
    if (!d || !Object.hasOwn(d, 'value') || typeof d.value !== 'string' || actorIds.includes(d.value))
      fail('unique own-data actor selection required')
    actorIds.push(d.value)
  }
  const entities = authorityEntities(map),
    result: OriginalResourceSource[] = []
  for (const id of actorIds) {
    if (typeof id !== 'string') fail('explicit actor ID required')
    const matches = id === player.id ? [player] : entities.filter(entity => entity.sourcePath === id)
    if (matches.length !== 1) fail('source actor is missing or duplicated')
    const entity = matches[0]!,
      allocation = entity as unknown as Entity
    if (
      !(allocation instanceof Entity) ||
      allocation.manager !== manager ||
      !sameAuthorityWorld(map, entity.map) ||
      !entity.critter
    )
      fail('genuine same-world critter allocation required')
    const source = originalSocialActor(catalog, entity.sourcePath),
      controlled = entity === player,
      lukan = !controlled && source.prototype === 17106,
      henchman = !controlled && source.prototype === 17262,
      gaylin = !controlled && source.prototype === 17139,
      halfling = !controlled && source.prototype === 17208,
      humanMage = !controlled && source.prototype === 17092,
      sogg = !controlled && source.prototype === 17256
    if (
      source.type !== entity.base.type ||
      source.prototype !== entity.base.prototype ||
      (controlled
        ? source.role !== 'controlled-prototype' || source.prototype !== 16086 || entity.id !== '0'
        : source.role !== 'source' || ![17190, 17106, 17262, 17139, 17208, 17092, 17256].includes(source.prototype))
    )
      fail('actor is outside the selected native resource profiles')
    const ids = originalSocialIntEntries(source, 'CRITTER_EFFECTS_IDX'),
      causes = originalSocialIntEntries(source, 'CRITTER_EFFECT_CAUSE_IDX')
    const expected = controlled
      ? [[64, 0]]
      : lukan
        ? [
            [84, 2],
            [64, 0],
          ]
        : henchman
          ? [
              [85, 2],
              [71, 0],
            ]
          : gaylin
            ? [
                [79, 2],
                [330, 9],
                [66, 0],
              ]
            : halfling
              ? [
                  [80, 2],
                  [69, 0],
                ]
              : humanMage
                ? [
                    [77, 2],
                    [64, 0],
                  ]
                : sogg
                  ? [
                      [82, 2],
                      [71, 0],
                    ]
                  : [
                      [82, 2],
                      [68, 0],
                    ]
    if (
      ids.length !== expected.length ||
      causes.length !== expected.length ||
      expected.some(
        ([effect, cause], index) =>
          ids[index]!.slot !== index ||
          ids[index]!.value !== effect ||
          causes[index]!.slot !== index ||
          causes[index]!.value !== cause,
      )
    )
      fail('unreviewed ordered source effects')
    const parsedEffects = new Map<number, ReturnType<typeof parseOriginalEffectRule>>()
    for (const [effect] of expected) {
      const row = catalog.effectRules.rows.find(row => row.id === effect),
        text = effectText.get(effect!)!
      if (!row || row.text !== text || row.textSha256 !== createHash('sha256').update(text).digest('hex'))
        fail('selected whole effect row differs')
      parsedEffects.set(effect!, parseOriginalEffectRule(row.text))
    }
    const raw = (slot: number): number => {
      const value = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', slot)
      if (value.kind !== 'value') fail('resource stat is unavailable')
      return value.value
    }
    const rawStats = statSlots.map(raw),
      rawHp = ['HP_PTS', 'HP_ADJ', 'HP_DAMAGE'].map(name => originalSocialInt(source, name)),
      rawFt = ['CRITTER_FATIGUE_PTS', 'CRITTER_FATIGUE_ADJ', 'CRITTER_FATIGUE_DAMAGE'].map(name =>
        originalSocialInt(source, name),
      )
    if (
      rawStats[4] !== 0 ||
      rawStats[5] !== (controlled || lukan || humanMage ? 0 : henchman || sogg ? 7 : gaylin ? 2 : halfling ? 5 : 4) ||
      (controlled && originalSocialInt(source, 'PC_BACKGROUND') !== 0) ||
      originalSocialInt(source, 'CRITTER_FLAGS') !== (sogg ? 0x08000000 : 0) ||
      originalSocialInt(source, 'CRITTER_FLAGS2') !== 0 ||
      originalSocialInt(source, 'SPELL_FLAGS') !== 0 ||
      rawHp[2]! < 0 ||
      rawFt[2]! < 0
    )
      fail('unreviewed background, poison, flags or damage seed')
    const base = entity.base as Entity['base'],
      critter = entity.critter as Entity['critter'],
      spell = allocation.spell,
      prototype = manager.prototypes.get(String(base.prototype)),
      lease = captureAllocation.call(manager, allocation)
    if (!prototype || !spell) fail('canonical resource prototype or source Spell component unavailable')
    const components = allocation.components,
      tokens = [...components],
      prototypeComponents = prototype.components,
      prototypeTokens = [...prototypeComponents],
      baseProto = Reflect.get(base, '_prototype'),
      critterProto = Reflect.get(critter!, '_prototype'),
      spellProto = Reflect.get(spell, '_prototype'),
      alias = allocation.prototype,
      sourceIdentity = documentIdentity.call(manager, allocation),
      prototypeIdentity = documentIdentity.call(manager, prototype),
      health = base.health,
      fatigue = critter!.fatigue,
      stats = critter!.stats,
      pc = allocation.pc,
      flags = critter!.flags,
      spellFlags = spell.flags
    if (
      !sourceIdentity ||
      !prototypeIdentity ||
      !health ||
      !fatigue ||
      !stats ||
      !flags ||
      !spellFlags ||
      (controlled && !pc)
    )
      fail('complete loader resource input binding required')
    // Validate the loader's known nested DATA before any semantic stat read.
    // A replaced accessor must not execute during the outer resource fence.
    const statValues = () => {
      const recipe = createAuthorityRawPlanningData()
      try {
        const values = statKeys.map(key => readAuthorityRawPlanningField(recipe, stats, key))
        assertAuthorityRawPlanningData(recipe)
        return values
      } finally {
        disposeAuthorityRawPlanningData(recipe)
      }
    }
    const statProof = createAuthorityRawPlanningData()
    const initialStats = statKeys.map(key => readAuthorityRawPlanningField(statProof, stats, key))
    assertAuthorityRawPlanningData(statProof)
    const expectedStats: unknown[] = [
      ...rawStats.slice(0, 5),
      controlled || lukan || humanMage
        ? 'Human'
        : henchman || sogg
          ? 'HalfOgre'
          : gaylin
            ? 'Elf'
            : halfling
              ? 'Halfling'
              : 'Gnome',
    ]
    // Sogg's immutable NoFlee seed is physical state. The three native C2
    // loyalty markers share the converted FlagSet but do not alter resources.
    // Admit only those social markers; no other physical state can hide here.
    const validFlags = (initial = false): boolean => {
      if (!sogg) {
        for (const _flag of flags) return false
        return true
      }
      let hasNoFlee = false
      for (const flag of flags) {
        if (flag === 'NoFlee') hasNoFlee = true
        else if (initial || (flag !== 'CheckReactionBad' && flag !== 'CheckAlignGood' && flag !== 'CheckAlignBad'))
          return false
      }
      return hasNoFlee
    }
    const emptySpellFlags = (): boolean => {
      for (const _flag of spellFlags) return false
      return true
    }
    const sourceActorWords = (afterValidation: () => void): OriginalSourceActorWords => {
      const recipe = createAuthorityRawPlanningData(),
        field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, value, key)
      try {
        if (
          field(entity, 'critter') !== critter ||
          field(entity, 'spell') !== spell ||
          field(critter, 'flags') !== flags ||
          field(spell, 'flags') !== spellFlags
        )
          fail('Source actor word component binding changed')
        // The converter merges C1 and C2 into one FlagSet. The admitted Source
        // profiles permit only NoFlee and these three current Social markers.
        // Read that exact union once, then restore the two native bit words.
        const bits = readAuthorityRawPlanningMutableFlags(recipe, flags, ORIGINAL_RESOURCE_SOURCE_CRITTER_FLAGS)
        if (sogg ? (bits & 1) === 0 : bits !== 0) fail('current Source actor flags differ from their admitted profile')
        const spellWord = readAuthorityRawPlanningMutableFlags(recipe, spellFlags, [])
        validate()
        afterValidation()
        assertAuthorityRawPlanningData(recipe)
        return Object.freeze({
          critterFlags: bits & 1 ? 0x08000000 : 0,
          critterFlags2: ((bits >>> 1) & 7) << 24,
          spellFlags: spellWord,
        })
      } finally {
        disposeAuthorityRawPlanningData(recipe)
      }
    }
    const initialHealth = [health.points, health.adjustment, health.damage],
      initialFatigue = [fatigue.points, fatigue.adjustment, fatigue.damage]
    if (
      !same(initialStats, expectedStats) ||
      !same(initialHealth, rawHp) ||
      !same(initialFatigue, rawFt) ||
      !validFlags(true) ||
      !emptySpellFlags() ||
      (controlled && Reflect.get(pc!, 'background') !== 0)
    )
      fail('current converted resource inputs differ from source catalog')
    const prototypeKey = String(source.prototype)
    const validate = () => {
      if (
        !lease.isCurrent() ||
        !sameAuthorityWorld(map, entity.map) ||
        allocation.sourcePath !== source.sourcePath ||
        entity.base !== base ||
        entity.critter !== critter ||
        allocation.spell !== spell ||
        allocation.pc !== pc ||
        allocation.prototype !== alias ||
        manager.prototypes.get(prototypeKey) !== prototype ||
        base.type !== source.type ||
        base.prototype !== source.prototype ||
        Reflect.get(base, '_prototype') !== baseProto ||
        Reflect.get(critter!, '_prototype') !== critterProto ||
        Reflect.get(spell, '_prototype') !== spellProto ||
        allocation.components !== components ||
        components.length !== tokens.length ||
        prototype.components !== prototypeComponents ||
        prototypeComponents.length !== prototypeTokens.length ||
        documentIdentity.call(manager, allocation) !== sourceIdentity ||
        documentIdentity.call(manager, prototype) !== prototypeIdentity ||
        base.health !== health ||
        critter!.fatigue !== fatigue ||
        critter!.stats !== stats ||
        critter!.flags !== flags ||
        spell.flags !== spellFlags ||
        health.points !== initialHealth[0] ||
        health.adjustment !== initialHealth[1] ||
        health.damage !== initialHealth[2] ||
        fatigue.points !== initialFatigue[0] ||
        fatigue.adjustment !== initialFatigue[1] ||
        fatigue.damage !== initialFatigue[2] ||
        !validFlags() ||
        !emptySpellFlags() ||
        (controlled && Reflect.get(pc!, 'background') !== 0)
      )
        fail('resource allocation, source input or canonical prototype was superseded')
      for (let i = 0; i < tokens.length; i++)
        if (components[i] !== tokens[i]) fail('resource allocation, source input or canonical prototype was superseded')
      for (let i = 0; i < prototypeTokens.length; i++)
        if (prototypeComponents[i] !== prototypeTokens[i])
          fail('resource allocation, source input or canonical prototype was superseded')
      try {
        assertAuthorityRawPlanningData(statProof)
      } catch {
        if (!same(statValues(), initialStats))
          fail('resource allocation, source input or canonical prototype was superseded')
      }
    }
    const effects = ids.map((row, index) => ({
        cause: causes[index]!.value,
        changes: parsedEffects.get(row.value)!.stats,
      })),
      special = ids.map((row, index) => ({
        cause: causes[index]!.value,
        changes: parsedEffects.get(row.value)!.special,
      })),
      initialEffects = Object.freeze(
        ids.map((row, index) =>
          Object.freeze({ id: row.value, cause: causes[index]!.value, rule: parsedEffects.get(row.value)! }),
        ),
      )
    // Capture the selected projection once. Legacy health-only fixtures may
    // lack it; they cannot gain this read later by installing an equal object.
    const resistanceValues = resistanceKeys.map((_, index) => {
        const cell = originalSocialIntCell(source, 'RESISTANCE_IDX', index)
        // 4072D0/408BB0/4E76C0 zero-fill a native null/unallocated cell.
        return cell.kind === 'value' ? cell.value : 0
      }),
      resistanceEffects = Object.freeze(
        ids.map((row, index) =>
          Object.freeze({ cause: causes[index]!.value, changes: parsedEffects.get(row.value)!.resistances }),
        ),
      )
    let resistance: object | undefined,
      npcResistanceProof: ReturnType<typeof createAuthorityRawPlanningData> | undefined
    {
      let intake: ReturnType<typeof createAuthorityRawPlanningData> | undefined
      try {
        const recipe = (intake = createAuthorityRawPlanningData()),
          value = readAuthorityRawPlanningField(recipe, base, 'resistance')
        if (
          value &&
          typeof value === 'object' &&
          resistanceKeys.every((key, index) => {
            const cell = readAuthorityRawPlanningField(recipe, value, key)
            return i32(cell) && cell === resistanceValues[index]
          })
        ) {
          assertAuthorityRawPlanningData(recipe)
          resistance = value
          if (!controlled) {
            npcResistanceProof = recipe
            intake = undefined
          }
        }
      } catch {
        /* No new read grant; legacy health admission is unchanged. */
      } finally {
        if (intake) disposeAuthorityRawPlanningData(intake)
      }
    }
    // Optional initial DX projection admission preserves old health-only
    // fixtures. A missing/malformed projection never upgrades on a later read.
    // This recipe pins only the real known stats/DX inheritance graph, not the
    // mutable Manager registry, so a genuine same-allocation restore can rejoin.
    let motionDxProof: ReturnType<typeof createAuthorityRawPlanningData> | undefined
    const motionCell = halfling || humanMage ? originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 1) : undefined,
      motionRawDx = motionCell?.kind === 'value' ? motionCell.value : undefined
    if (halfling || humanMage) {
      let intake: ReturnType<typeof createAuthorityRawPlanningData> | undefined
      try {
        const proof = (intake = createAuthorityRawPlanningData()),
          value = readAuthorityRawPlanningField(proof, stats, 'dexterity')
        if (i32(value) && value === motionRawDx) {
          assertAuthorityRawPlanningData(proof)
          motionDxProof = proof
          intake = undefined
        }
      } catch {
        /* No new motion read role; original resource admission survives. */
      } finally {
        if (intake) disposeAuthorityRawPlanningData(intake)
      }
    }
    const speedEffects: OriginalResourceEffect[] = []
    if (halfling || humanMage)
      for (let index = 0; index < effects.length; index++) {
        const effect = effects[index]!,
          changes = [] as { readonly id: number; readonly operator: number; readonly value: number }[]
        for (let at = 0; at < effect.changes.length; at++) {
          const change = effect.changes[at]!
          if (change.id === 11)
            motionAppend(changes, sourceFreeze({ id: change.id, operator: change.operator, value: change.value }))
        }
        motionAppend(speedEffects, sourceFreeze({ cause: effect.cause, changes: sourceFreeze(changes) }))
      }
    const motionSpeedEffects = sourceFreeze(speedEffects)
    // A health-only fixture has no chart read role. Admit the actual initial
    // loader inheritance once; adding an equal scalar later cannot upgrade it.
    const criticalChart = controlled ? originalSocialInt(source, 'CRITTER_CRIT_HIT_CHART') : undefined
    let criticalChartProof: ReturnType<typeof createAuthorityRawPlanningData> | undefined
    if (controlled) {
      let intake: ReturnType<typeof createAuthorityRawPlanningData> | undefined
      try {
        const proof = (intake = createAuthorityRawPlanningData())
        if (readAuthorityRawPlanningField(proof, critter, 'hitChart') === criticalChart) {
          assertAuthorityRawPlanningData(proof)
          criticalChartProof = proof
          intake = undefined
        }
      } catch {
        /* Preserve health admission without granting the new field. */
      } finally {
        if (intake) disposeAuthorityRawPlanningData(intake)
      }
    }
    const pcCriticalHitChart = (afterValidation: () => void): number => {
      if (!controlled || !criticalChartProof || !i32(criticalChart) || typeof afterValidation !== 'function')
        fail('captured Source PC critical-hit chart projection unavailable')
      assertAuthorityRawPlanningData(criticalChartProof)
      validate()
      assertOriginalSocialCatalog(catalog)
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      assertAuthorityRawPlanningData(criticalChartProof)
      return criticalChart
    }
    const sourceNpcMotionTerms = (afterValidation: () => void): OriginalSourceNpcMotionTerms => {
      validate()
      if ((!halfling && !humanMage) || !motionDxProof || !i32(motionRawDx) || typeof afterValidation !== 'function')
        fail('Source17208/17092 initial Dexterity projection is unavailable')
      assertOriginalSocialCatalog(catalog)
      assertAuthorityRawPlanningData(motionDxProof)
      const recipe = createAuthorityRawPlanningData()
      let stamp: EntitySpatialAllocationStamp | undefined
      try {
        stamp = captureManagerSpatialAllocation(manager, allocation)
        const own = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(recipe, object, key),
          field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, object, key),
          registry = own(manager, 'entities'),
          prototypes = own(manager, 'prototypes'),
          actorId = own(allocation, 'id')
        if (
          own(allocation, 'manager') !== manager ||
          typeof actorId !== 'string' ||
          sourceRegistryGet(registry as Manager['entities'], actorId) !== allocation ||
          sourceRegistryGet(prototypes as Manager['prototypes'], prototypeKey) !== prototype ||
          own(allocation, 'critter') !== critter ||
          field(critter, 'stats') !== stats ||
          field(stats, 'dexterity') !== motionRawDx ||
          field(stats, 'race') !== (humanMage ? 'Human' : 'Halfling') ||
          field(stats, 'poisonLevel') !== 0
        )
          fail('current Source17208/17092 motion stat projection differs')
        // 4C2690 returns0 for every NPC. Poison0 is authenticated by this
        // exact resource recipe.4EA690 includes BOTH causes2/0;4B0FD0 caps
        // Halfling DX at22, Human at20, with minimum1 from the original table.
        const dexterity = Math.max(
          1,
          Math.min(humanMage ? 20 : 22, foldOriginalResourceEffects(motionRawDx, 1, effects)),
        )
        const value: OriginalSourceNpcMotionTerms = sourceFreeze({
          profile: humanMage
            ? 'original-source17092-motion-stat-terms-v1'
            : 'original-source17208-motion-stat-terms-v1',
          dexterity,
          speedEffects: motionSpeedEffects,
          minimumSpeed: 1,
          maximumSpeed: 100,
        })
        validate()
        afterValidation()
        // All reached Resource/Source suppliers precede callback-free tails.
        assertOriginalSocialCatalog(catalog)
        assertAuthorityRawPlanningData(motionDxProof)
        assertAuthorityRawPlanningData(recipe)
        assertManagerSpatialAllocation(manager, stamp, allocation)
        if (
          sourceRegistryGet(registry as Manager['entities'], actorId) !== allocation ||
          sourceRegistryGet(prototypes as Manager['prototypes'], prototypeKey) !== prototype
        )
          fail('current Source17208/17092 motion stat registry role changed during read')
        return value
      } finally {
        if (stamp) disposeManagerSpatialAllocation(manager, stamp)
        disposeAuthorityRawPlanningData(recipe)
      }
    }
    const pc64ResistanceSource = (
      type: OriginalResistanceType,
      characterConstitution: number | null,
      created: boolean,
      afterValidation: () => void,
    ): OriginalPc64ResistanceSource => {
      validate()
      if (!controlled || !Number.isInteger(type) || type < 0 || type > 4)
        fail('PC64 resistance source and native resistance type required')
      const recipe = createAuthorityRawPlanningData()
      let stamp: EntitySpatialAllocationStamp | undefined
      try {
        stamp = captureManagerSpatialAllocation(manager, allocation)
        const field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, object, key),
          own = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(recipe, object, key),
          registry = own(manager, 'entities'),
          prototypes = own(manager, 'prototypes'),
          actorId = own(allocation, 'id')
        if (
          own(allocation, 'manager') !== manager ||
          typeof actorId !== 'string' ||
          sourceRegistryGet(registry as Manager['entities'], actorId) !== allocation ||
          sourceRegistryGet(prototypes as Manager['prototypes'], prototypeKey) !== prototype
        )
          fail('current PC64 source registry role changed')
        for (const key of ['sourcePath', 'map', 'base', 'critter', 'spell', 'pc', 'prototype', 'components'])
          own(allocation, key)
        for (const key of ['base', 'critter', 'spell', 'pc', 'components']) own(prototype, key)
        readAuthorityRawPlanningArray(recipe, components)
        readAuthorityRawPlanningArray(recipe, prototypeComponents)
        for (const component of [base, critter, spell]) field(component, '_prototype')
        field(base, 'type')
        field(base, 'prototype')
        const location = field(base, 'location')
        field(location, 'x')
        field(location, 'y')
        for (const key of ['health']) field(base, key)
        for (const key of ['fatigue', 'stats', 'flags']) field(critter, key)
        field(spell, 'flags')
        field(pc, 'background')
        for (const part of [health, fatigue]) for (const key of ['points', 'adjustment', 'damage']) field(part, key)
        for (const key of statKeys) field(stats, key)
        readAuthorityRawPlanningMutableFlags(recipe, flags, [])
        readAuthorityRawPlanningMutableFlags(recipe, spellFlags, [])
        // The loader's nested source values may be genuine native proxies.
        // Existing DATA recipes inspect their defining-owner targets and
        // refuse unknown proxies/accessors without invoking a supplied getter.
        if (
          !resistance ||
          typeof resistance !== 'object' ||
          readAuthorityRawPlanningField(recipe, base, 'resistance') !== resistance ||
          resistanceKeys.some((key, index) => {
            const value = readAuthorityRawPlanningField(recipe, resistance, key)
            return !i32(value) || value !== resistanceValues[index]
          })
        )
          fail('captured PC64 source resistance projection changed or is unavailable')
        assertAuthorityRawPlanningData(recipe)
        let constitution: number | undefined
        if (type === 3) {
          if (created) fail('canonical neutral source progression required')
          constitution = effectiveOriginalResourceStat(
            characterConstitution ?? rawStats[1]!,
            2,
            rawStats[5]!,
            effects,
            { background: 0, poisonLevel: 0 },
          )
        }
        // Keep the source DATA fence open through the genuine Resource owner's
        // final progression/lifetime checks, whose quest readers may call out.
        validate()
        afterValidation()
        assertAuthorityRawPlanningData(recipe)
        assertManagerSpatialAllocation(manager, stamp, allocation)
        if (
          sourceRegistryGet(registry as Manager['entities'], actorId) !== allocation ||
          sourceRegistryGet(prototypes as Manager['prototypes'], prototypeKey) !== prototype
        )
          fail('current PC64 source registry role changed during read')
        return sourceFreeze({
          profile: 'original-pc64-resistance-source-v1',
          resistanceType: type,
          base: resistanceValues[type]!,
          effects: resistanceEffects,
          ...(constitution === undefined ? {} : { constitution }),
        })
      } finally {
        if (stamp) disposeManagerSpatialAllocation(manager, stamp)
        disposeAuthorityRawPlanningData(recipe)
      }
    }
    const sourceNpcResistanceSource = (
      type: OriginalResistanceType,
      afterValidation: () => void,
    ): OriginalSourceNpcResistanceSource => {
      if (controlled || !npcResistanceProof || !resistance)
        fail('initial Source NPC resistance projection is unavailable')
      // Refuse a replaced/accessor-bearing projection before legacy validate
      // or a numeric supplier can invoke it. Genuine registry rewinds retain
      // this initial component/prototype recipe rather than minting a new one.
      assertAuthorityRawPlanningData(npcResistanceProof)
      if (!Number.isInteger(type) || type < 0 || type > 4) fail('native NPC resistance type0..4 required')
      validate()
      assertOriginalSocialCatalog(catalog)
      const recipe = createAuthorityRawPlanningData()
      let stamp: EntitySpatialAllocationStamp | undefined
      try {
        stamp = captureManagerSpatialAllocation(manager, allocation)
        const own = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(recipe, object, key),
          field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, object, key),
          registry = own(manager, 'entities'),
          prototypes = own(manager, 'prototypes'),
          runtimeId = own(allocation, 'id')
        if (
          typeof runtimeId !== 'string' ||
          own(allocation, 'manager') !== manager ||
          sourceRegistryGet(registry as Manager['entities'], runtimeId) !== allocation ||
          sourceRegistryGet(prototypes as Manager['prototypes'], prototypeKey) !== prototype
        )
          fail('NPC resistance registry binding changed')
        for (const key of ['sourcePath', 'map', 'base', 'critter', 'spell', 'pc', 'prototype', 'components'])
          own(allocation, key)
        for (const key of ['base', 'critter', 'spell', 'components']) own(prototype, key)
        readAuthorityRawPlanningArray(recipe, components)
        readAuthorityRawPlanningArray(recipe, prototypeComponents)
        for (const component of [base, critter, spell]) field(component, '_prototype')
        field(base, 'type')
        field(base, 'prototype')
        if (
          field(base, 'resistance') !== resistance ||
          resistanceKeys.some((key, index) => field(resistance, key) !== resistanceValues[index])
        )
          fail('NPC resistance projection changed')
        assertAuthorityRawPlanningData(recipe)
        validate()
        afterValidation()
        assertAuthorityRawPlanningData(npcResistanceProof)
        assertAuthorityRawPlanningData(recipe)
        assertOriginalSocialCatalog(catalog)
        assertManagerSpatialAllocation(manager, stamp, allocation)
        if (
          sourceRegistryGet(registry as Manager['entities'], runtimeId) !== allocation ||
          sourceRegistryGet(prototypes as Manager['prototypes'], prototypeKey) !== prototype
        )
          fail('NPC resistance registry changed during read')
        return sourceFreeze({
          profile: 'original-source-npc-resistance-source-v1',
          resistanceType: type,
          base: resistanceValues[type]!,
          effects: resistanceEffects,
        })
      } finally {
        if (stamp) disposeManagerSpatialAllocation(manager, stamp)
        disposeAuthorityRawPlanningData(recipe)
      }
    }
    let lastMaximum: {
      w0: number
      w1: number
      w2: number
      w3: number
      specialRef: readonly OriginalResourceEffect[]
      result: Readonly<{ maxHealth: number; maxFatigue: number }>
    } | null = null
    const sameSpecialEffects = (
      a: readonly OriginalResourceEffect[],
      b: readonly OriginalResourceEffect[],
    ): boolean => {
      if (a === b) return true
      if (a.length !== b.length) return false
      for (let i = 0; i < a.length; i++) {
        if (a[i]!.cause !== b[i]!.cause || a[i]!.changes !== b[i]!.changes) return false
      }
      return true
    }
    const maximum = (character: ProgressionState | null, currentSpecialEffects?: readonly OriginalResourceEffect[]) => {
      validate()
      if (controlled && character?.creation) fail('canonical neutral source progression required')
      // An unsupported progression service has no mutable character build. In
      // that case only this exact catalog baseline supplies the source stats.
      const w0 = controlled && character ? character.attributes.strength : rawStats[0]!
      const w1 = controlled && character ? character.attributes.constitution : rawStats[1]!
      const w2 = controlled && character ? character.attributes.willpower : rawStats[2]!
      const w3 = controlled && character ? character.level : rawStats[3]!
      if (!i32(w0) || !i32(w1) || !i32(w2) || !i32(w3)) fail('canonical resource stats are not signed32')
      const specialRef = currentSpecialEffects ?? special
      const canMemo = currentSpecialEffects === undefined || Object.isFrozen(currentSpecialEffects)
      if (
        canMemo &&
        lastMaximum &&
        lastMaximum.w0 === w0 &&
        lastMaximum.w1 === w1 &&
        lastMaximum.w2 === w2 &&
        lastMaximum.w3 === w3 &&
        sameSpecialEffects(lastMaximum.specialRef, specialRef)
      ) {
        return lastMaximum.result
      }
      const e0 = effectiveOriginalResourceStat(w0, 0, rawStats[5]!, effects, { background: 0, poisonLevel: 0 })
      const e1 = effectiveOriginalResourceStat(w1, 2, rawStats[5]!, effects, { background: 0, poisonLevel: 0 })
      const e2 = effectiveOriginalResourceStat(w2, 6, rawStats[5]!, effects, { background: 0, poisonLevel: 0 })
      const e3 = effectiveOriginalResourceStat(w3, 17, rawStats[5]!, effects, { background: 0, poisonLevel: 0 })
      const computed = Object.freeze({
        maxHealth: originalMaximumHitPoints({
          points: rawHp[0]!,
          adjustment: rawHp[1]!,
          strength: e0,
          willpower: e2,
          level: e3,
          specialEffects: specialRef,
        }),
        maxFatigue: originalMaximumFatigue({
          points: rawFt[0]!,
          adjustment: rawFt[1]!,
          constitution: e1,
          willpower: e2,
          level: e3,
          specialEffects: specialRef,
        }),
      })
      if (canMemo) lastMaximum = { w0, w1, w2, w3, specialRef, result: computed }
      return computed
    }
    const pcHealRate = (constitution: number | null, created: boolean, afterValidation: () => void): number => {
      validate()
      assertOriginalSocialCatalog(catalog)
      if (!controlled || created || typeof afterValidation !== 'function')
        fail('ordinary Source PC healing-rate recipe required')
      const raw = constitution === null ? rawStats[1]! : constitution
      if (!i32(raw)) fail('current Constitution requires its canonical progression owner')
      const effective = effectiveOriginalResourceStat(raw, 2, rawStats[5]!, effects, { background: 0, poisonLevel: 0 }),
        value = originalFatigueHealRate(effective, effects)
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      return value
    }
    const pointCell = (slot: number) => {
        const cell = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', slot)
        return cell.kind === 'value' ? cell.value : 0
      },
      aptitudeTerms: OriginalSourceAptitudeTerms = sourceFreeze({
        profile: 'original-source-aptitude-terms-v1',
        magicPoints: pointCell(22),
        technologyPoints: pointCell(23),
        race: rawStats[5]!,
        background: 0,
        effects: sourceFreeze(
          effects.map(effect =>
            sourceFreeze({
              cause: effect.cause,
              changes: sourceFreeze(effect.changes.map(change => sourceFreeze({ ...change }))),
            }),
          ),
        ),
      })
    const sourceAptitudeTerms = (afterValidation: () => void): OriginalSourceAptitudeTerms => {
      validate()
      assertOriginalSocialCatalog(catalog)
      if (typeof afterValidation !== 'function') fail('defining Resource aptitude close required')
      //4072D0 zero-fills only actual null/empty/absent Source array cells.
      // A malformed or unreviewed Source array still throws above.
      if (pointCell(22) !== aptitudeTerms.magicPoints || pointCell(23) !== aptitudeTerms.technologyPoints)
        fail('Source aptitude array changed')
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      return aptitudeTerms
    }
    // Optional combat projection admission cannot be acquired after startup.
    // Existing health-only fixtures retain their narrower roles.
    let combatProof: ReturnType<typeof createAuthorityRawPlanningData> | undefined
    const combatDx = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 1),
      combatIn = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 4),
      combatPacked = [0, 1, 2, 3, 4].map(slot => {
        const cell = originalSocialIntCell(source, 'CRITTER_BASIC_SKILL_IDX', slot)
        return cell.kind === 'value' ? cell.value : 0
      }),
      combatStatEffects = sourceFreeze(
        effects.map(e =>
          sourceFreeze({ cause: e.cause, changes: sourceFreeze(e.changes.map(c => sourceFreeze({ ...c }))) }),
        ),
      ),
      combatSkillEffects = sourceFreeze(
        ids.map((row, index) =>
          sourceFreeze({
            cause: causes[index]!.value,
            changes: sourceFreeze(parsedEffects.get(row.value)!.basicSkills.map(c => sourceFreeze({ ...c }))),
          }),
        ),
      )
    if (!controlled && combatDx.kind === 'value' && combatIn.kind === 'value') {
      let intake: ReturnType<typeof createAuthorityRawPlanningData> | undefined
      try {
        const proof = (intake = createAuthorityRawPlanningData())
        if (
          readAuthorityRawPlanningField(proof, stats, 'dexterity') === combatDx.value &&
          readAuthorityRawPlanningField(proof, stats, 'intelligence') === combatIn.value
        ) {
          assertAuthorityRawPlanningData(proof)
          combatProof = proof
          intake = undefined
        }
      } catch {
        /* Missing Source projection does not widen resource admission. */
      } finally {
        if (intake) disposeAuthorityRawPlanningData(intake)
      }
    }
    const sourceCombatSkillTerms = (
      skill: OriginalSourceCombatSkillId,
      afterValidation: () => void,
    ): OriginalSourceCombatSkillTerms => {
      validate()
      assertOriginalSocialCatalog(catalog)
      if (
        controlled ||
        !combatProof ||
        combatDx.kind !== 'value' ||
        combatIn.kind !== 'value' ||
        ![0, 1, 2, 3, 4].includes(skill) ||
        typeof afterValidation !== 'function'
      )
        fail('initial Source NPC combat skill projection unavailable')
      assertAuthorityRawPlanningData(combatProof)
      const packed = originalSocialIntCell(source, 'CRITTER_BASIC_SKILL_IDX', skill),
        value = packed.kind === 'value' ? packed.value : 0
      if (value !== combatPacked[skill]) fail('Source combat skill array changed')
      const terms: OriginalSourceCombatSkillTerms = sourceFreeze({
        profile: 'original-source-npc-combat-skill-v1',
        skill,
        packed: value,
        rawDexterity: combatDx.value,
        rawIntelligence: combatIn.value,
        rawLevel: rawStats[3]!,
        race: rawStats[5]!,
        statEffects: combatStatEffects,
        skillEffects: combatSkillEffects,
      })
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      assertAuthorityRawPlanningData(combatProof)
      return terms
    }
    let constitutionProof: ReturnType<typeof createAuthorityRawPlanningData> | undefined
    {
      let intake: ReturnType<typeof createAuthorityRawPlanningData> | undefined
      try {
        const proof = (intake = createAuthorityRawPlanningData())
        if (
          readAuthorityRawPlanningField(proof, stats, 'constitution') === rawStats[1] &&
          (!controlled ||
            (readAuthorityRawPlanningField(proof, stats, 'race') === 'Human' &&
              readAuthorityRawPlanningField(proof, stats, 'poisonLevel') === 0))
        ) {
          assertAuthorityRawPlanningData(proof)
          constitutionProof = proof
          intake = undefined
        }
      } catch {
        /* A health-only Source cannot gain this DATA reader later. */
      } finally {
        if (intake) disposeAuthorityRawPlanningData(intake)
      }
    }
    const sourceNpcConstitution = (afterValidation: () => void): number => {
      if (controlled || !constitutionProof || typeof afterValidation !== 'function')
        fail('Constitution requires its admitted initial Source NPC DATA projection')
      // Refuse a replaced CN accessor before validate's legacy semantic read.
      assertAuthorityRawPlanningData(constitutionProof)
      validate()
      assertOriginalSocialCatalog(catalog)
      const value = effectiveOriginalResourceStat(rawStats[1]!, 2, rawStats[5]!, effects, {
        background: 0,
        poisonLevel: 0,
      })
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      assertAuthorityRawPlanningData(constitutionProof)
      return value
    }
    const pcConstitution = (
      query: OriginalSourceConstitutionQuery,
      readCharacter: () => Readonly<{ constitution: number | null; created: boolean }>,
      afterValidation: () => void,
    ): number => {
      if (
        !controlled ||
        !constitutionProof ||
        !['current', 'maximum', 'minimum'].includes(query) ||
        typeof readCharacter !== 'function' ||
        typeof afterValidation !== 'function'
      )
        fail('Constitution requires its admitted Source PC query and DATA projection')
      // Fence the immutable loader projection before progression or legacy
      // validation can call out. Current character values come from the real
      // Resource/Progression owner, never from a mutable copy of this seed.
      assertAuthorityRawPlanningData(constitutionProof)
      validate()
      assertOriginalSocialCatalog(catalog)
      const character = readCharacter()
      assertAuthorityRawPlanningData(constitutionProof)
      validate()
      if (character.created || rawStats[5] !== 0)
        fail('ordinary Source Human Constitution requires its canonical neutral progression')
      const raw = character.constitution === null ? rawStats[1]! : character.constitution
      if (!i32(raw)) fail('canonical current Constitution must be signed32')
      //4B0FD0 Human stat2 reaches005B520C=20;4B0FC0 reaches005B519C=1.
      // Bounds are separate native queries, not bounds inferred from a stat.
      const value =
        query === 'current'
          ? effectiveOriginalResourceStat(raw, 2, 0, effects, { background: 0, poisonLevel: 0 })
          : query === 'maximum'
            ? 20
            : 1
      afterValidation()
      assertAuthorityRawPlanningData(constitutionProof)
      validate()
      assertOriginalSocialCatalog(catalog)
      assertAuthorityRawPlanningData(constitutionProof)
      return value
    }
    let levelProof: ReturnType<typeof createAuthorityRawPlanningData> | undefined
    if (!controlled) {
      let intake: ReturnType<typeof createAuthorityRawPlanningData> | undefined
      try {
        const proof = (intake = createAuthorityRawPlanningData())
        if (readAuthorityRawPlanningField(proof, stats, 'level') === rawStats[3]) {
          assertAuthorityRawPlanningData(proof)
          levelProof = proof
          intake = undefined
        }
      } catch {
        /* A health-only Source cannot gain this DATA reader later. */
      } finally {
        if (intake) disposeAuthorityRawPlanningData(intake)
      }
    }
    const sourceNpcLevel = (afterValidation: () => void): number => {
      if (controlled || !levelProof || typeof afterValidation !== 'function')
        fail('Level requires its admitted initial Source NPC DATA projection')
      // Refuse a replaced level accessor before validate's legacy semantic read.
      assertAuthorityRawPlanningData(levelProof)
      validate()
      assertOriginalSocialCatalog(catalog)
      const value = effectiveOriginalResourceStat(rawStats[3]!, 17, rawStats[5]!, effects, {
        background: 0,
        poisonLevel: 0,
      })
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      assertAuthorityRawPlanningData(levelProof)
      return value
    }
    const sourceNpcHealRate = (afterValidation: () => void): number => {
      if (controlled || !constitutionProof || typeof afterValidation !== 'function')
        fail('HealRate requires its admitted initial Source NPC Constitution projection')
      assertAuthorityRawPlanningData(constitutionProof)
      validate()
      assertOriginalSocialCatalog(catalog)
      const constitution = effectiveOriginalResourceStat(rawStats[1]!, 2, rawStats[5]!, effects, {
          background: 0,
          poisonLevel: 0,
        }),
        value = originalFatigueHealRate(constitution, effects)
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      assertAuthorityRawPlanningData(constitutionProof)
      return value
    }
    const sourceSpecialFold = (
      specialId: 3 | 4 | 5 | 6 | 9,
      value: number,
      ignoreInnate: boolean,
      afterValidation: () => void,
    ): OriginalSourceSpecialFoldReading => {
      validate()
      assertOriginalSocialCatalog(catalog)
      if (
        (specialId !== 3 && specialId !== 4 && specialId !== 5 && specialId !== 6 && specialId !== 9) ||
        !i32(value) ||
        typeof ignoreInnate !== 'boolean' ||
        typeof afterValidation !== 'function'
      )
        fail('original Special3/4/5/6/9 fold requires signed current input and explicit policy')
      const rows = sourceFreeze(
        special.map(effect =>
          sourceFreeze({
            cause: effect.cause,
            changes: sourceFreeze(effect.changes.map(change => sourceFreeze({ ...change }))),
          }),
        ),
      )
      const result = foldOriginalResourceEffects(value, specialId, rows, { ignoreInnate })
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      return sourceFreeze({
        profile: 'original-source-special-fold-v1',
        special: specialId,
        input: value,
        value: result,
        ignoreInnate,
        effects: rows,
      })
    }
    const sourceEffectCount = (effectId: number, afterValidation: () => void): number => {
      validate()
      assertOriginalSocialCatalog(catalog)
      if (!i32(effectId) || typeof afterValidation !== 'function')
        fail('original effect count requires a signed effect ID and defining Resource review')
      // These profiles admit the immutable original effect list. Count IDs,
      // not parsed stat changes: effect64 is present even though its row is empty.
      const count = ids.reduce((total, row) => total + Number(row.value === effectId), 0)
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      return count
    }
    // Optional capability captured at intake. Installing a missing projection
    // later cannot promote a health-only Source owner into a stat reader.
    let perceptionProof: ReturnType<typeof createAuthorityRawPlanningData> | undefined
    const perception = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 5)
    if (perception.kind === 'value') {
      let intake: ReturnType<typeof createAuthorityRawPlanningData> | undefined
      try {
        const proof = (intake = createAuthorityRawPlanningData())
        if (readAuthorityRawPlanningField(proof, stats, 'perception') === perception.value) {
          assertAuthorityRawPlanningData(proof)
          perceptionProof = proof
          intake = undefined
        }
      } catch {
        /* Health admission does not imply an initial PE projection. */
      } finally {
        if (intake) disposeAuthorityRawPlanningData(intake)
      }
    }
    const sourceNpcPerception = (afterValidation: () => void): number => {
      validate()
      assertOriginalSocialCatalog(catalog)
      if (controlled || !perceptionProof || perception.kind !== 'value' || typeof afterValidation !== 'function')
        fail('initial Source NPC Perception projection unavailable')
      assertAuthorityRawPlanningData(perceptionProof)
      //4B0490 stat5: ordered effects, then native table bounds1..20.
      const value = Math.max(1, Math.min(20, foldOriginalResourceEffects(perception.value, 5, combatStatEffects)))
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      assertAuthorityRawPlanningData(perceptionProof)
      return value
    }
    const pcPerception = (
      readCharacter: () => Readonly<{ perception: number | null; created: boolean }>,
      afterValidation: () => void,
    ): number => {
      if (
        !controlled ||
        !perceptionProof ||
        perception.kind !== 'value' ||
        typeof readCharacter !== 'function' ||
        typeof afterValidation !== 'function'
      )
        fail('Perception requires its admitted Source PC DATA projection')
      assertAuthorityRawPlanningData(perceptionProof)
      validate()
      assertOriginalSocialCatalog(catalog)
      const character = readCharacter()
      assertAuthorityRawPlanningData(perceptionProof)
      validate()
      if (character.created || rawStats[5] !== 0)
        fail('ordinary Source Human Perception requires its canonical neutral progression')
      const raw = character.perception === null ? perception.value : character.perception
      if (!i32(raw)) fail('canonical current Perception must be signed32')
      const value = Math.max(1, Math.min(20, foldOriginalResourceEffects(raw, 5, combatStatEffects)))
      afterValidation()
      assertAuthorityRawPlanningData(perceptionProof)
      validate()
      assertOriginalSocialCatalog(catalog)
      return value
    }
    let armorProof: ReturnType<typeof createAuthorityRawPlanningData> | undefined
    const armorBase = originalSocialInt(source, 'AC'),
      armorDx = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 1)
    if (i32(armorBase) && armorDx.kind === 'value') {
      let intake: ReturnType<typeof createAuthorityRawPlanningData> | undefined
      try {
        const proof = (intake = createAuthorityRawPlanningData())
        if (
          readAuthorityRawPlanningField(proof, base, 'armorClass') === armorBase &&
          readAuthorityRawPlanningField(proof, stats, 'dexterity') === armorDx.value
        ) {
          assertAuthorityRawPlanningData(proof)
          armorProof = proof
          intake = undefined
        }
      } catch {
        /* Legacy health-only projection never gains an armor read. */
      } finally {
        if (intake) disposeAuthorityRawPlanningData(intake)
      }
    }
    const pcArmorSource = (
      dexterity: number | null,
      created: boolean,
      afterValidation: () => void,
    ): OriginalPcArmorSource => {
      validate()
      assertOriginalSocialCatalog(catalog)
      if (
        !controlled ||
        !armorProof ||
        !i32(armorBase) ||
        armorDx?.kind !== 'value' ||
        created ||
        typeof afterValidation !== 'function'
      )
        fail('initial ordinary Source PC armor projection unavailable')
      assertAuthorityRawPlanningData(armorProof)
      const raw = dexterity === null ? armorDx.value : dexterity
      if (!i32(raw)) fail('current PC Dexterity requires its actual progression owner')
      const value = sourceFreeze({
        profile: 'original-source-pc64-armor-class-v1' as const,
        base: armorBase,
        dexterity: Math.max(1, Math.min(20, foldOriginalResourceEffects(raw, 1, combatStatEffects))),
        effects: combatStatEffects,
      })
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      assertAuthorityRawPlanningData(armorProof)
      return value
    }
    const sourceNpcArmorSource = (afterValidation: () => void): OriginalNpcArmorSource => {
      if (
        controlled ||
        !armorProof ||
        !i32(armorBase) ||
        armorDx.kind !== 'value' ||
        typeof afterValidation !== 'function'
      )
        fail('initial Source NPC armor projection unavailable')
      // Pin the admitted AC/DX inheritance descriptors before semantic reads;
      // a health-only actor cannot gain an armor role by adding equal fields.
      assertAuthorityRawPlanningData(armorProof)
      validate()
      assertOriginalSocialCatalog(catalog)
      const value: OriginalNpcArmorSource = sourceFreeze({
        profile: 'original-source-npc-armor-class-v1',
        base: armorBase,
        rawDexterity: armorDx.value,
        race: rawStats[5]!,
        effects: combatStatEffects,
      })
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      assertAuthorityRawPlanningData(armorProof)
      return value
    }
    const sourceNpcStrength = () => {
      validate()
      if (controlled) fail('effective Strength requires an admitted Source NPC')
      const value = effectiveOriginalResourceStat(rawStats[0]!, 0, rawStats[5]!, effects, {
        background: 0,
        poisonLevel: 0,
      })
      validate()
      return value
    }
    const pcDamageBonus = (strength: number | null, created: boolean, afterValidation: () => void): number => {
      validate()
      assertOriginalSocialCatalog(catalog)
      if (!controlled || created || typeof afterValidation !== 'function' || (strength !== null && !i32(strength)))
        fail('ordinary actual Source PC damage bonus required')
      const current = effectiveOriginalResourceStat(strength ?? rawStats[0]!, 0, rawStats[5]!, effects, {
          background: 0,
          poisonLevel: 0,
        }),
        base = current < 10 ? Math.trunc((current - 10) / 2) : current - 10,
        value =
          Math.max(
            -50,
            Math.min(50, foldOriginalResourceEffects(current >= 20 ? Math.imul(base, 2) : base, 9, effects)),
          ) | 0
      afterValidation()
      validate()
      assertOriginalSocialCatalog(catalog)
      return value
    }
    const sourceNpcDamageBonus = () => {
      validate()
      if (!halfling && !humanMage && (controlled || source.prototype !== 17190))
        fail('melee damage bonus requires the reviewed Source17208/17092/17190 profile')
      const strength = sourceNpcStrength(),
        base = strength < 10 ? Math.trunc((strength - 10) / 2) : strength - 10,
        //4B0740(stat9) derives from effective ST and its trait threshold;
        //4B0490 then folds BOTH effect causes before the stat9 clamp.
        value =
          Math.max(
            -50,
            Math.min(50, foldOriginalResourceEffects(strength >= 20 ? Math.imul(base, 2) : base, 9, effects)),
          ) | 0
      validate()
      return value
    }
    const sourceNpcCarryCapacity = () => {
      validate()
      const value = originalCarryCapacity(sourceNpcStrength(), effects)
      validate()
      return value
    }
    validate()
    result.push(
      Object.freeze({
        id,
        entity,
        profile: controlled
          ? 'original-pc64'
          : lukan
            ? 'original-npc84-64'
            : henchman
              ? 'original-npc85-71'
              : gaylin
                ? 'original-npc79-330-66'
                : halfling
                  ? 'original-npc80-69'
                  : humanMage
                    ? 'original-npc77-64'
                    : sogg
                      ? 'original-npc82-71'
                      : 'original-npc82-68',
        identity: createHash('sha256')
          .update(
            JSON.stringify([source.source, source.prototypeSource, sourceIdentity, prototypeIdentity, ids, causes]),
          )
          .digest('hex'),
        initialHealthDamage: rawHp[2]!,
        initialFatigueDamage: rawFt[2]!,
        initialEffects,
        validate,
        maximum,
        sourceActorWords,
        sourceAptitudeTerms,
        sourceCombatSkillTerms,
        sourceSpecialFold,
        sourceEffectCount,
        sourceNpcPerception,
        sourceNpcConstitution,
        sourceNpcLevel,
        pcArmorSource,
        ...(controlled
          ? { pc64ResistanceSource, pcHealRate, pcCriticalHitChart, pcConstitution, pcPerception, pcDamageBonus }
          : {
              sourceNpcResistanceSource,
              sourceNpcHealRate,
              sourceNpcArmorSource,
              sourceNpcStrength,
              sourceNpcCarryCapacity,
            }),
        ...(halfling || humanMage ? { sourceNpcMotionTerms } : {}),
        ...(halfling || humanMage || (!controlled && source.prototype === 17190) ? { sourceNpcDamageBonus } : {}),
      }),
    )
  }
  return Object.freeze(result)
}

/** Exact converted C1/C2 union admitted by the finite Source resource profiles. */
export const ORIGINAL_RESOURCE_SOURCE_CRITTER_FLAGS = Object.freeze([
  'NoFlee',
  'CheckReactionBad',
  'CheckAlignGood',
  'CheckAlignBad',
])
