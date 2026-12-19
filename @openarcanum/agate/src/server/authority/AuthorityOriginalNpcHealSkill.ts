// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { parseOriginalEffectRule } from '../../shared/character/OriginalEffectRules'
import { performOriginalHealSkill, type OriginalHealSkillResult } from '../../shared/character/OriginalHealSkill'
import { originalMaximumFatigue, originalCurrentResource } from '../../shared/character/OriginalCritterResources'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityResources, { readAuthorityResourceActor, type PreparedAuthorityResources } from './AuthorityResources'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import type AuthorityGold from './AuthorityGold'
import AuthorityOriginalGenericUses from './AuthorityOriginalGenericUses'
import AuthorityOriginalNpcHealingContext from './AuthorityOriginalNpcHealingContext'
import { readOriginalSpellActorState } from './OriginalSpellActorState'
import {
  assertOriginalSocialCatalog,
  originalSocialActor,
  originalSocialInt,
  originalSocialIntCell,
  originalSocialIntEntries,
  deriveReviewedOriginalOrdinaryStats,
} from '../dialogue/OriginalSocialCatalog'
import { readOriginalNpcEquipmentItem } from './OriginalNpcEquipmentContent'
import { originalDialogueHealingPermission, type OriginalServiceItem } from '../dialogue/OriginalDialogueService'
import {
  captureOriginalNpcHealingInputs,
  disposeOriginalNpcHealingInputs,
  assertOriginalNpcHealingInputBindings,
  readOriginalNpcHealingSkill,
  reviewOriginalNpcHealingKnownKit,
  type OriginalNpcHealingBindings,
  type OriginalNpcHealingInputs,
  type OriginalNpcHealingSkill,
  type OriginalNpcHealingKit,
} from './OriginalNpcHealingInputs'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { ItemEntity } from './AuthorityTypes'
import InventoryOwnership, { readOwnershipTerrainFlags, type OwnershipTerrainFlags } from './InventoryOwnership'
import type Entity from '../../shared/entity/Entity'

export interface AuthorityOriginalNpcHealSkillOptions extends OriginalNpcHealingBindings {
  readonly resources: AuthorityResources
  readonly lifecycle: AuthorityItemLifecycle
  readonly gold?: AuthorityGold
}
interface Scope {
  readonly options: Readonly<AuthorityOriginalNpcHealSkillOptions>
  readonly inputs: OriginalNpcHealingInputs
  readonly context: AuthorityOriginalNpcHealingContext
  readonly uses: AuthorityOriginalGenericUses
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  assertDraft = ScriptEngine.prototype.assertDraft,
  heal = AuthorityResources.prototype.healHp,
  checkpointOwnership = InventoryOwnership.prototype.validateCurrent,
  maximumFatigue = originalMaximumFatigue,
  currentResource = originalCurrentResource,
  critterNames = freeze(projectOriginalFlags('CRITTER_FLAGS', -1)),
  spellNames = freeze(projectOriginalFlags('SPELL_FLAGS', -1)),
  keys = [
    'sources',
    'manager',
    'map',
    'actor',
    'player',
    'scripts',
    'ownership',
    'catalog',
    'metadata',
    'resources',
    'lifecycle',
  ] as const
function fail(detail: string): never {
  throw Object.assign(new Error(`Original NPC Heal skill: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_NPC_HEAL_SKILL' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function own(value: object, key: PropertyKey): unknown {
  const field = descriptor(value, key)
  check(field && hasOwn(field, 'value'), 'own-DATA bindings required')
  return field.value
}
function signed(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
}

/** Cohesive ordinary NPC17102 Heal10 backend. It privately joins the genuine
 * Source readers, B2210 context, canonical Generic uses and SourcePC64 HP
 * owner. It does not queue goals33/34, choose an ART effect frame, charge an H
 * fee, expose a script command or claim a public healing scene. The queue must
 * retain the selected Source kit identity and call this at its real effect.
 * All effects below use the caller's one actual ScriptDraft. */
export default class AuthorityOriginalNpcHealSkill {
  #value: Scope | null = null
  #busy = false
  constructor(options: AuthorityOriginalNpcHealSkillOptions) {
    check(
      options &&
        typeof options === 'object' &&
        !types.isProxy(options) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(options)) &&
        Reflect.ownKeys(options).length === keys.length + (hasOwn(options, 'gold') ? 1 : 0),
      'exact ordinary source bindings required',
    )
    const o = Object.fromEntries([
      ...keys.map(key => [key, own(options, key)]),
      ...(hasOwn(options, 'gold') ? [['gold', own(options, 'gold')]] : []),
    ]) as unknown as AuthorityOriginalNpcHealSkillOptions
    const { resources, lifecycle, gold, ...bindings } = o
    check(
      resources && !types.isProxy(resources) && Object.getPrototypeOf(resources) === AuthorityResources.prototype,
      'actual Source Resource owner required',
    )
    const inputs = captureOriginalNpcHealingInputs(bindings)
    let context: AuthorityOriginalNpcHealingContext | undefined, uses: AuthorityOriginalGenericUses | undefined
    try {
      context = new AuthorityOriginalNpcHealingContext({
        ...bindings,
        resources,
        ...(gold === undefined ? {} : { gold }),
      })
      uses = new AuthorityOriginalGenericUses({ inputs, scripts: o.scripts, ownership: o.ownership, lifecycle })
      this.#value = freeze({ options: freeze(o), inputs, context, uses })
      this.#healer()
      this.#target()
    } catch (fault) {
      this.#value = null
      try {
        uses?.clear()
      } finally {
        try {
          context?.dispose()
        } finally {
          disposeOriginalNpcHealingInputs(inputs)
        }
      }
      throw fault
    }
  }
  #scope(draft?: ScriptTransactionDraft): Scope {
    const scope = this.#value
    check(scope, 'disposed world')
    assertOriginalNpcHealingInputBindings(scope.inputs, scope.options.scripts, scope.options.ownership)
    if (draft !== undefined) apply(assertDraft, scope.options.scripts, [draft])
    check(this.#value === scope, 'world disposed during review')
    return scope
  }
  /** Current scope accepts only the actual ordinary zero-DA/Spell NPC
   * context. CheckWield lives in NPC_FLAGS and is not misread as an injury.
   * Other healer statuses need genuine expanded modifier/effect ownership. */
  #healer(draft?: ScriptTransactionDraft): Readonly<{ type: 16; flags: 0 }> {
    const scope = this.#scope(draft),
      o = scope.options,
      raw = createAuthorityRawPlanningData(),
      field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key)
    try {
      const actor = o.actor,
        base = field(actor, 'base'),
        critter = field(actor, 'critter'),
        spell = field(actor, 'spell')
      check(
        field(actor, 'id') !== '0' &&
          field(actor, 'sourcePath') === o.actor.sourcePath &&
          field(actor, 'manager') === o.manager &&
          field(actor, 'map') === o.map &&
          field(base, 'type') === 'Npc' &&
          field(base, 'prototype') === 17102,
        'actual current NPC17102 required',
      )
      const critterFlags = readAuthorityRawPlanningFlags(raw, field(critter, 'flags'), critterNames),
        spellFlags = readAuthorityRawPlanningFlags(raw, field(spell, 'flags'), spellNames)
      check(critterFlags === 0 && spellFlags === 0, 'healer status/effect context requires expanded readers')
      readOriginalNpcHealingSkill(scope.inputs, draft)
      this.#scope(draft)
      assertAuthorityRawPlanningData(raw)
      return freeze({ type: 16 as const, flags: 0 as const })
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  /** Resource authentication proves the real PC64 allocation/PRO/canonical
   * HP and zero live critter/spell flags. Catalog checks explicitly review the
   * actual single effect64/cause0 row, whose empty text has no cause7 removal
   * or Special/limb mutation to invent. This is not a general Effects ledger. */
  #target(draft?: ScriptTransactionDraft) {
    const scope = this.#scope(draft),
      o = scope.options
    const state = readOriginalSpellActorState(o.resources, o.player, draft)
    check(
      state.type === 15 && !state.dead && state.critterFlags === 0 && state.spellFlags === 0,
      'living Source PC64 zero-status target required',
    )
    assertOriginalSocialCatalog(o.catalog)
    const source = originalSocialActor(o.catalog, o.player.sourcePath),
      ids = originalSocialIntEntries(source, 'CRITTER_EFFECTS_IDX'),
      causes = originalSocialIntEntries(source, 'CRITTER_EFFECT_CAUSE_IDX'),
      effect = o.catalog.effectRules.rows.find(row => row.id === 64)
    check(
      source.type === 'Pc' &&
        source.prototype === 16086 &&
        source.role === 'controlled-prototype' &&
        ids.length === 1 &&
        causes.length === 1 &&
        ids[0]!.slot === 0 &&
        ids[0]!.value === 64 &&
        causes[0]!.slot === 0 &&
        causes[0]!.value === 0 &&
        effect &&
        effect.text === '',
      'actual PC64 empty effect/cause roster required',
    )
    const parsed = parseOriginalEffectRule(effect.text)
    check(
      parsed.stats.length +
        parsed.basicSkills.length +
        parsed.techSkills.length +
        parsed.resistances.length +
        parsed.expertise.length +
        parsed.special.length ===
        0,
      'PC64 effect is not empty',
    )
    this.#scope(draft)
    const after = readOriginalSpellActorState(o.resources, o.player, draft)
    check(
      after.type === 15 &&
        !after.dead &&
        after.critterFlags === 0 &&
        after.spellFlags === 0 &&
        after.location.low === state.location.low &&
        after.location.high === state.location.high,
      'target changed during Source review',
    )
    this.#scope(draft)
    return after
  }
  #foldSpecial(id: 3 | 5, value: number, draft: ScriptTransactionDraft): number {
    const scope = this.#scope(draft)
    check((id === 3 || id === 5) && signed(value), 'native critical chance word required')
    // This actual reader authenticates exact ordered82/158/64 and their full
    // source text hashes. Still inspect the real parsed Special family here;
    // an identity fold is a verified empty operation, not a default provider.
    readOriginalNpcHealingSkill(scope.inputs, draft)
    for (const effectId of [82, 158, 64]) {
      const row = scope.options.catalog.effectRules.rows.find(row => row.id === effectId)
      check(
        row && parseOriginalEffectRule(row.text).special.every(change => change.id !== id),
        'healer critical effect requires expanded Source fold',
      )
    }
    this.#scope(draft)
    return value
  }
  /** Authentic read of THIS backend's Resource/Ownership restore inputs.
   * A candidate is admitted only by the actual private Resource owner. No
   * saved role/DTO or caller callback grants a heal or item operation. */
  reviewCheckpointInputs(
    prepared?: PreparedAuthorityResources,
    ownership?: OwnershipTerrainFlags,
    registry?: ReadonlyMap<string, Entity>,
    installed = false,
  ): number | null {
    const scope = this.#scope(),
      o = scope.options
    this.#healer()
    this.#target()
    apply(checkpointOwnership, o.ownership, [])
    let ownershipEpoch: number | null = null
    if (prepared !== undefined) {
      check(
        ownership && typeof ownership === 'object' && registry && typeof registry === 'object',
        'actual Ownership restore proof and registry are mandatory',
      )
      const view = readOwnershipTerrainFlags(ownership, o.manager, registry, o.ownership)
      check(view.phase === (installed ? 'after' : 'before'), 'Ownership checkpoint phase differs')
      ownershipEpoch = view.epoch
    } else
      check(
        ownership === undefined && registry === undefined,
        'candidate Ownership requires the actual Resource candidate',
      )
    const target = readAuthorityResourceActor(o.resources, o.player, undefined, prepared)
    check(
      target.profile === 'original-pc64' && target.life === 'conscious',
      'checkpoint requires the genuine living Source PC64 candidate',
    )
    this.#healer()
    this.#scope()
    check(this.#value === scope, 'backend changed during checkpoint review')
    return ownershipEpoch
  }
  get uses(): AuthorityOriginalGenericUses {
    return this.#scope().uses
  }
  readSkill(draft?: ScriptTransactionDraft): OriginalNpcHealingSkill {
    const scope = this.#scope(draft)
    return readOriginalNpcHealingSkill(scope.inputs, draft)
  }
  readSelectedKit(draft: ScriptTransactionDraft): OriginalNpcHealingKit {
    return this.#scope(draft).uses.readSelectedKit(draft)
  }
  /** Genuine nullable H-menu query, separate from strict queue selection. */
  readSupplementary(draft: ScriptTransactionDraft): OriginalNpcHealingKit | null {
    const scope = this.#scope(draft),
      result = scope.uses.readSupplementary(draft, scope.options.gold)
    this.#scope(draft)
    return result
  }
  /** Native45D700 current fatigue for this immutable Source NPC only. This
   * installs no NPC Resource row and grants no Run/queue permission. A future
   * NPC fatigue writer must replace this explicit zero-damage Source branch. */
  readFatigue(draft: ScriptTransactionDraft): number {
    check(draft !== undefined, 'actual same-engine draft required')
    const scope = this.#scope(draft)
    return draft.guard(() => {
      const o = scope.options,
        raw = createAuthorityRawPlanningData(),
        field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key)
      try {
        const actor = o.actor,
          critter = field(actor, 'critter'),
          stats = field(critter, 'stats'),
          fatigue = field(critter, 'fatigue'),
          path = field(actor, 'sourcePath'),
          source = originalSocialActor(o.catalog, o.actor.sourcePath),
          profile = deriveReviewedOriginalOrdinaryStats(o.catalog, source.sourcePath)
        check(
          path === source.sourcePath &&
            source.type === 'Npc' &&
            source.prototype === 17102 &&
            profile.profile === 'source-human-npc17102-82-158-64',
          'actual Source NPC17102 fatigue profile required',
        )
        for (const [key, slot] of [
          ['constitution', 2],
          ['willpower', 6],
          ['level', 17],
          ['poisonLevel', 24],
        ] as const) {
          const cell = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', slot)
          check(
            cell.kind === 'value' && field(stats, key) === cell.value && (slot !== 24 || cell.value === 0),
            'current Source fatigue stat differs',
          )
        }
        check(
          field(stats, 'race') === 'Human' &&
            field(critter, 'effectIds') === undefined &&
            field(critter, 'effectCauses') === undefined,
          'unreviewed mutable NPC fatigue effects',
        )
        const points = originalSocialInt(source, 'CRITTER_FATIGUE_PTS'),
          adjustment = originalSocialInt(source, 'CRITTER_FATIGUE_ADJ'),
          damage = originalSocialInt(source, 'CRITTER_FATIGUE_DAMAGE')
        check(
          signed(points) &&
            signed(adjustment) &&
            damage === 0 &&
            field(fatigue, 'points') === points &&
            field(fatigue, 'adjustment') === adjustment &&
            field(fatigue, 'damage') === damage,
          'current immutable zero-fatigue Source differs',
        )
        const special = [82, 158, 64].map(id => {
          const row = o.catalog.effectRules.rows.find(row => row.id === id)
          check(row, 'actual Source fatigue effect row required')
          const changes = parseOriginalEffectRule(row.text).special
          check(
            changes.every(change => change.id !== 1),
            'NPC max-fatigue effect needs its genuine writer',
          )
          return { cause: id === 82 ? 2 : id === 158 ? 5 : 0, changes }
        })
        const maximum = maximumFatigue({
            points,
            adjustment,
            constitution: profile.stats[2]!,
            willpower: profile.stats[6]!,
            level: profile.stats[17]!,
            specialEffects: special,
          }),
          result = currentResource(maximum, damage)
        this.#healer(draft)
        this.#scope(draft)
        assertAuthorityRawPlanningData(raw)
        return result
      } finally {
        disposeAuthorityRawPlanningData(raw)
      }
    })
  }

  /** Immutable Source college12 is authoritative while no college writer is
   * enrolled. Native419830->4B1AB0->07470(DF,12)->08BB0->4E4180/4E76C0
   * returns0 for null arrays and absent sparse cells, not a guessed default. */
  readCollege(draft: ScriptTransactionDraft): number {
    const scope = this.#scope(draft)
    return draft.guard(() => {
      readOriginalNpcHealingSkill(scope.inputs, draft)
      const source = originalSocialActor(scope.options.catalog, scope.options.actor.sourcePath),
        college = originalSocialIntCell(source, 'CRITTER_SPELL_TECH_IDX', 12),
        value = college.kind === 'value' ? college.value : 0
      check(signed(value) && value >= 0 && value <= 5, 'native Source healing college12 level required')
      this.#scope(draft)
      return value
    })
  }
  /** Native004AE570 source-DA/actual-target/item query. This never prepares
   * B2210, changes uses or heals; a reached item must be one exact known kit.
   * Current first-selection is not repeated after retaining its handle. */
  servicePermission(item: OriginalServiceItem | null, draft: ScriptTransactionDraft): 0 | 1 | 2 {
    const scope = this.#scope(draft)
    return draft.guard(() => {
      if (item === null) return originalDialogueHealingPermission(0, null, null)
      check(item && typeof item === 'object' && !types.isProxy(item), 'actual known Source kit view required')
      const id = own(item, 'id'),
        type = own(item, 'type'),
        flags = own(item, 'genericFlags')
      check(typeof id === 'string', 'actual known Source kit id required')
      let known: ReturnType<AuthorityOriginalGenericUses['readKit']> | undefined
      for (const source of scope.options.metadata.items)
        if (source.typeId === 14) {
          const current = scope.uses.readKit(source.sourcePath, draft)
          if (current.id === id) {
            known = current
            break
          }
        }
      check(
        known && type === known.type && flags === known.genericFlags,
        'actual known Source kit identity/fields differ',
      )
      const raw = createAuthorityRawPlanningData(),
        field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key)
      try {
        const o = scope.options,
          actor = o.actor,
          critter = field(actor, 'critter'),
          healerFlags = readAuthorityRawPlanningFlags(raw, field(critter, 'flags'), critterNames)
        check(
          field(actor, 'manager') === o.manager &&
            field(actor, 'map') === o.map &&
            field(field(actor, 'base'), 'type') === 'Npc',
          'actual current healer required',
        )
        const target = this.#target(draft),
          result = originalDialogueHealingPermission(healerFlags, target.type, {
            id,
            type: known.type,
            genericFlags: known.genericFlags,
          })
        this.#scope(draft)
        assertAuthorityRawPlanningData(raw)
        return result
      } finally {
        disposeAuthorityRawPlanningData(raw)
      }
    })
  }
  /** This exact identity-only lane composes with native Ownership review
   * inside an ongoing input read; it must not reenter the general read guard. */
  reviewKnownKit(entity: ItemEntity): boolean {
    const scope = this.#value
    check(scope, 'disposed world')
    const result = reviewOriginalNpcHealingKnownKit(scope.inputs, entity)
    check(this.#value === scope, 'world disposed during known-kit review')
    return result
  }
  /** Existing native profile composition can use this exact Source weight.
   * Native magic-weight adjustment is not guessed or treated as zero. */
  weight(entity: ItemEntity): number {
    const scope = this.#value
    check(scope, 'disposed world')
    const raw = createAuthorityRawPlanningData(),
      field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key)
    try {
      check(this.reviewKnownKit(entity), 'actual known Source kit required')
      const source = readOriginalNpcEquipmentItem(scope.options.metadata, entity)
      check(source, 'actual Source item metadata required')
      const base = source.fields.ITEM_WEIGHT,
        magic = source.fields.ITEM_MAGIC_WEIGHT_ADJ,
        component = field(entity, 'item')
      check(
        signed(base) &&
          base >= 0 &&
          magic === 0 &&
          field(component, 'weight') === base &&
          field(component, 'magicWeightAdj') === 0,
        'unchanged Source weight and zero magic adjustment required',
      )
      check(this.#value === scope, 'world disposed during Source weight review')
      assertAuthorityRawPlanningData(raw)
      return base
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  /** The retained path is selected by the actual queue/service beforehand.
   * It is NEVER replaced with the current first inventory match after HP or
   * hooks. flags0|2 are the initialized0042A2A0 context bits, not H queue flags
   * 0x2000; the future goal owner must perform that native mapping itself. */
  perform(
    kitSourcePath: string,
    flags: 0 | 2,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): OriginalHealSkillResult {
    const scope = this.#scope(draft),
      o = scope.options
    return draft.guard(() => {
      check(
        !this.#busy && typeof kitSourcePath === 'string' && (flags === 0 || flags === 2),
        'nonreentrant initialized Heal10 operation required',
      )
      check(
        invocation && typeof invocation === 'object' && !types.isProxy(invocation) && Object.isFrozen(invocation),
        'actual frozen invocation required',
      )
      check(draft.randomProfile() === 'original-lcg15-v1', 'actual original LCG profile required')
      this.#busy = true
      let expectedUses: number | undefined
      try {
        const kit = () => scope.uses.readKit(kitSourcePath, draft)
        // These are actual fresh same-draft queries; the first chance read95
        // and later base-healing LEVEL20 are deliberately separate values.
        const result = performOriginalHealSkill(
          { flags, difficulty: 0 },
          {
            readEffectiveSkill: () => readOriginalNpcHealingSkill(scope.inputs, draft).successChance,
            readTraining: () => readOriginalNpcHealingSkill(scope.inputs, draft).training,
            readTargetLocation: () => {
              const value = this.#target(draft)
              return { x: value.location.high, y: value.location.low }
            },
            readTargetType: () => this.#target(draft).type,
            readHealerType: () => this.#healer(draft).type,
            readHealerCritterFlags: () => this.#healer(draft).flags,
            readKitType: () => kit().type,
            readKitGenericFlags: () => kit().genericFlags,
            readKitUsageBonus: () => kit().usageBonus,
            roll: (minimum, maximum) => draft.random(minimum, maximum),
            foldSpecial: (id, value) => this.#foldSpecial(id, value, draft),
            readKitCurrentHitPoints: () => kit().currentHealth,
            readKitMaximumHitPoints: () => kit().maxHealth,
            initializeDamageInfo: () => {
              scope.context.prepare(draft)
            },
            readBaseHealingAmount: () => readOriginalNpcHealingSkill(scope.inputs, draft).effectiveLevel,
            removeFirstCauseSeven: () => {
              this.#target(draft)
              return false
            },
            readTargetCritterFlags: () => this.#target(draft).critterFlags,
            writeTargetCritterFlags: () => fail('nonempty target injury flags require their real writer'),
            healHitPoints: amount => {
              this.#target(draft)
              apply(heal, o.resources, ['0', amount, draft])
              this.#scope(draft)
            },
            readKitUses: () => {
              expectedUses = kit().usageCountRemaining
              return expectedUses
            },
            writeKitUses: remaining => {
              check(expectedUses !== undefined, 'actual prior use-count read required')
              scope.uses.writeKitUses(kitSourcePath, expectedUses, remaining, draft)
            },
            destroySelectedKit: () => {
              check(expectedUses !== undefined, 'actual prior use-count read required')
              return scope.uses.destroyKit(kitSourcePath, expectedUses, draft, invocation)
            },
          },
        )
        this.#scope(draft)
        return result
      } finally {
        this.#busy = false
      }
    })
  }
  dispose(): void {
    const scope = this.#value
    this.#value = null
    if (scope)
      try {
        scope.uses.clear()
      } finally {
        try {
          scope.context.dispose()
        } finally {
          disposeOriginalNpcHealingInputs(scope.inputs)
        }
      }
  }
}

const checkpointInputs = AuthorityOriginalNpcHealSkill.prototype.reviewCheckpointInputs
export function reviewAuthorityOriginalNpcHealCheckpointInputs(
  service: AuthorityOriginalNpcHealSkill,
  prepared?: PreparedAuthorityResources,
  ownership?: OwnershipTerrainFlags,
  registry?: ReadonlyMap<string, Entity>,
  installed = false,
): number | null {
  return checkpointInputs.call(service, prepared, ownership, registry, installed)
}
