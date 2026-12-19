// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import Entity from '../../shared/entity/Entity'
import Engine from '../../shared/scripting/ScriptEngine'
import type {
  ScriptTransactionDraft,
  ScriptInvocation,
  PreparedScriptParticipant,
} from '../../shared/scripting/ScriptApi'
import type { OriginalSchematic } from '@openarcanum/original-formats/mes/OriginalSchematic'
import {
  originalSchematicKnown,
  originalSchematicReadiness,
  selectOriginalSchematicItem,
  runOriginalSchematicCraft,
} from '../../shared/character/OriginalSchematicCrafting'
import type { SchematicsView, SchematicRowView } from '../../shared/character/SchematicTypes'
import World from './AuthorityOriginalSpellWorld'
import Scripts from './AuthorityScripts'
import Ownership from './InventoryOwnership'
import Births from './AuthorityItemBirths'
import Lifecycle from './AuthorityItemLifecycle'
import Transfers from './AuthorityWholeItemTransfer'
import Ammo from './AuthorityAmmo'
import { readAuthorityAmmoOwnerIdentity } from './AuthorityAmmo'
import Expertise from './AuthorityOriginalExpertiseEffects'
import MerchantHost from './OriginalMerchantInventoryHost'
import WrittenStarts from './AuthorityOriginalWrittenStarts'
import type { ItemEntity } from './AuthorityTypes'
import {
  assertOriginalInventoryRecipeContent,
  assertOriginalInventoryRecipeTemplate,
  type OriginalInventoryRecipeContent,
  type OriginalInventoryRecipeTemplate,
} from './OriginalInventoryRecipeContent'
import { assertOriginalSchematicContent, type OriginalSchematicContent } from './OriginalSchematicContent'
import { originalSocialActor, originalSocialArray } from '../dialogue/OriginalSocialCatalog'
import type { loadItemDisplayCatalog } from './ItemDisplayCatalog'

export interface OriginalSchematicsSnapshot {
  readonly profile: 'original-schematic-knowledge-v1'
  readonly version: 1
  readonly sourceIdentity: string
  readonly contentIdentity: string
  readonly found: readonly number[]
}
interface Options {
  readonly world: World
  readonly scripts: Scripts
  readonly ownership: Ownership
  readonly births: Births
  readonly lifecycle: Lifecycle
  readonly transfers: Transfers
  readonly ammunition: Ammo | null
  readonly expertise: Expertise
  readonly merchant: MerchantHost
  readonly writtenStarts: WrittenStarts | null
  readonly inventory: OriginalInventoryRecipeContent
  readonly content: OriginalSchematicContent
  readonly display: Awaited<ReturnType<typeof loadItemDisplayCatalog>> | null
}
interface Pending {
  readonly draft: ScriptTransactionDraft
  readonly before: readonly number[]
  readonly after: number[]
  phase: 'preparing' | 'applied' | 'undone' | 'published' | 'discarded'
}
const roles = World.prototype.sourceAttackInputOwners,
  technical = World.prototype.readPcTechnicalState,
  sourceCapture = World.prototype.capturePcExpertiseSource,
  action = World.prototype.assertPcSchematicAction,
  assertDraft = Engine.prototype.assertDraft,
  inventoryView = Ownership.prototype.inventoryOwnerView,
  itemView = Ownership.prototype.itemView,
  nativeItem = Ownership.prototype.isNativeItem,
  sourceRead = MerchantHost.prototype.schematicSource,
  birthCreate = Births.prototype.create,
  destroy = Lifecycle.prototype.destroy,
  transfer = Transfers.prototype.transfer,
  expertiseRead = Expertise.prototype.expertise,
  expertiseView = Expertise.prototype.projection
const birthBindings = Births.assertCraftingBindings,
  lifecycleBindings = Lifecycle.assertCraftingBindings,
  transferBindings = Transfers.assertCraftingBindings,
  writtenBindings = WrittenStarts.assertCraftingBindings,
  merchantBindings = MerchantHost.prototype.assertSourceWorldMetadata
const expertiseBindings: typeof Expertise.assertResources = Expertise.assertResources
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Object.assign(new Error('Original schematics: ' + message), { code: 'SCHEMATICS_UNAVAILABLE' })
}
function data(v: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    v &&
      typeof v === 'object' &&
      !types.isProxy(v) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(v)) &&
      Reflect.ownKeys(v).length === keys.length,
    'exact DATA required',
  )
  const out: Record<string, unknown> = {}
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(v, key)
    check(d && Object.hasOwn(d, 'value'), 'own DATA ' + key + ' required')
    out[key] = d.value
  }
  return out
}
function foundIds(v: unknown): readonly number[] {
  check(
    Array.isArray(v) &&
      !types.isProxy(v) &&
      Object.getPrototypeOf(v) === Array.prototype &&
      v.length <= 1024 &&
      Reflect.ownKeys(v).length === v.length + 1,
    'bounded dense found schematics required',
  )
  const out: number[] = []
  for (let i = 0; i < v.length; i++) {
    const d = Object.getOwnPropertyDescriptor(v, String(i))
    check(
      d &&
        Object.hasOwn(d, 'value') &&
        Number.isInteger(d.value) &&
        d.value >= 0 &&
        d.value <= 0x7fffffff &&
        !out.includes(d.value),
      'unique unsigned original schematic IDs required',
    )
    out.push(d.value)
  }
  return Object.freeze(out)
}
export function readOriginalSchematicsSnapshot(v: unknown): OriginalSchematicsSnapshot {
  const d = data(v, ['profile', 'version', 'sourceIdentity', 'contentIdentity', 'found'])
  check(
    d.profile === 'original-schematic-knowledge-v1' &&
      d.version === 1 &&
      [d.sourceIdentity, d.contentIdentity].every(v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)),
    'saved schematic identities required',
  )
  return Object.freeze({
    profile: 'original-schematic-knowledge-v1',
    version: 1,
    sourceIdentity: d.sourceIdentity as string,
    contentIdentity: d.contentIdentity as string,
    found: foundIds(d.found),
  })
}
/** One Source PC's learned/found recipes. This owner cannot grant an inventory
 * or allocation role from IDs: all effects use the existing genuine services. */
export default class AuthorityOriginalSchematics {
  readonly #o: Options
  readonly #roles: ReturnType<typeof roles>
  readonly #source: ReturnType<typeof sourceCapture>
  readonly #sourceIdentity: string
  readonly #baseline: readonly number[]
  #found: readonly number[]
  #drafts = new WeakMap<ScriptTransactionDraft, Pending>()
  #reservation: object | null = null
  #closed = false
  constructor(options: Options) {
    const o = Object.freeze(
      data(options, [
        'world',
        'scripts',
        'ownership',
        'births',
        'lifecycle',
        'transfers',
        'ammunition',
        'expertise',
        'merchant',
        'writtenStarts',
        'inventory',
        'content',
        'display',
      ]),
    ) as unknown as Options
    check(
      o.world instanceof World &&
        !types.isProxy(o.world) &&
        o.scripts instanceof Scripts &&
        o.ownership instanceof Ownership &&
        o.births instanceof Births &&
        o.lifecycle instanceof Lifecycle &&
        o.transfers instanceof Transfers &&
        o.expertise instanceof Expertise &&
        o.merchant instanceof MerchantHost,
      'genuine Source services required',
    )
    const actual = roles.call(o.world)
    check(
      actual.scripts === o.scripts &&
        actual.ownership === o.ownership &&
        o.lifecycle.ownership === o.ownership &&
        o.transfers.ownership === o.ownership,
      'services belong to another world',
    )
    assertOriginalInventoryRecipeContent(o.inventory)
    assertOriginalSchematicContent(o.content)
    birthBindings(o.births, o.ownership, actual.manager, o.inventory)
    lifecycleBindings(o.lifecycle, o.ownership)
    transferBindings(o.transfers, o.ownership, o.lifecycle)
    expertiseBindings(o.expertise, actual.resources, actual.player)
    merchantBindings.call(o.merchant, o.ownership)
    if (o.ammunition) readAuthorityAmmoOwnerIdentity(o.ammunition, o.ownership)
    if (o.writtenStarts) writtenBindings(o.writtenStarts, o.scripts, o.ownership, o.merchant)
    this.#o = o
    this.#roles = actual
    this.#source = sourceCapture.call(o.world, actual.player, actual.resources)
    check(technical.call(o.world, actual.player), 'declared Source technical ledger required')
    const raw = originalSocialArray(
      originalSocialActor(actual.catalog, actual.player.sourcePath),
      'PC_SCHEMATICS_FOUND_IDX',
    )
    const baseline =
      raw === null
        ? []
        : raw.entries.map((row, index) => {
            check(row.slot === index, 'dense original found schematic seed required')
            return Buffer.from(row.bytes, 'hex').readUInt32LE()
          })
    this.#baseline = foundIds(baseline)
    this.#checkFound(this.#baseline)
    this.#found = this.#baseline
    this.#sourceIdentity = createHash('sha256')
      .update(JSON.stringify([this.#source.identity, this.#baseline]))
      .digest('hex')
    this.#live()
  }
  #live() {
    check(!this.#closed, 'owner disposed')
    const o = this.#o,
      current = roles.call(o.world),
      a = this.#roles
    check(
      current.manager === a.manager &&
        current.player === a.player &&
        current.scripts === o.scripts &&
        current.ownership === o.ownership &&
        current.resources === a.resources &&
        current.references === a.references &&
        current.catalog === a.catalog,
      'Source world lifetime changed',
    )
    birthBindings(o.births, o.ownership, a.manager, o.inventory)
    lifecycleBindings(o.lifecycle, o.ownership)
    transferBindings(o.transfers, o.ownership, o.lifecycle)
    expertiseBindings(o.expertise, a.resources, a.player)
    merchantBindings.call(o.merchant, o.ownership)
    if (o.writtenStarts) writtenBindings(o.writtenStarts, o.scripts, o.ownership, o.merchant)
    this.#source.validate()
    assertOriginalInventoryRecipeContent(o.inventory)
    assertOriginalSchematicContent(o.content)
  }
  #checkFound(found: readonly number[]) {
    for (const id of found)
      check(this.#o.content.recipe(id).kind === 'found', 'only found recipe IDs belong to found knowledge')
  }
  #rows(draft?: ScriptTransactionDraft): readonly number[] {
    const p = draft && this.#drafts.get(draft)
    if (p) check(this.#reservation === p && p.phase === 'preparing', 'expired schematic knowledge draft')
    return p?.after ?? this.#found
  }
  #candidate(draft: ScriptTransactionDraft): Pending {
    this.#live()
    assertDraft.call(this.#o.scripts.engine, draft)
    const existing = this.#drafts.get(draft)
    if (existing) return existing
    check(!this.#reservation, 'another knowledge transaction is outstanding')
    const p: Pending = { draft, before: this.#found, after: [...this.#found], phase: 'preparing' }
    this.#drafts.set(draft, p)
    this.#reservation = p
    const current = () => {
        this.#live()
        check(this.#reservation === p, 'knowledge operation superseded')
      },
      release = () => {
        this.#drafts.delete(draft)
        this.#reservation = null
      }
    try {
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: () => {
          current()
          check(p.phase === 'preparing' && this.#found === p.before, 'knowledge changed before commit')
        },
        apply: () => {
          current()
          this.#found = Object.freeze(p.after)
          p.phase = 'applied'
        },
        preflightRollback: () => {
          current()
          check(p.phase !== 'applied' || this.#found === p.after, 'knowledge changed before rollback')
        },
        rollback: () => {
          current()
          if (p.phase === 'applied') this.#found = p.before
          p.phase = 'undone'
        },
        publish: () => {
          current()
          check(p.phase === 'applied', 'unapplied knowledge publication')
          p.phase = 'published'
          release()
        },
        discard: () => {
          if (p.phase === 'published' || p.phase === 'discarded') return
          check(p.phase !== 'applied', 'rewind knowledge before discard')
          p.phase = 'discarded'
          release()
        },
      })
    } catch (error) {
      release()
      throw error
    }
    return p
  }
  /**4B0120 appends knowledge before Destroy2; an already-known schematic is
   * retained. A Destroy2 veto also retains its item while knowledge is learned. */
  learnWritten(
    itemId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): Readonly<{ schematicId: number; learned: boolean }> {
    return draft.guard(() => {
      this.#live()
      assertDraft.call(this.#o.scripts.engine, draft)
      const o = this.#o,
        a = this.#roles,
        v = itemView.call(o.ownership, itemId, draft)
      check(
        v &&
          !v.destroyed &&
          v.parent === a.player.sourcePath &&
          v.projectedInventory &&
          v.entity instanceof Entity &&
          v.entity.manager === a.manager &&
          v.entity.base.type === 'Written' &&
          nativeItem.call(o.ownership, itemId, draft),
        'actual held Source schematic required',
      )
      const source = MerchantHost.prototype.writtenSource.call(o.merchant, v.entity)
      check(
        source && source.subtype === 5 && source.spellManaStore === 0 && (source.itemFlags & 0x184) === 0x80,
        'ordinary Written subtype5 required',
      )
      const id = o.writtenStarts
          ? WrittenStarts.prototype.read.call(o.writtenStarts, itemId, draft)
          : source.textStartLine,
        r = o.content.recipe(id)
      check(r.kind === 'found', 'found schematic definition required')
      if (this.#rows(draft).includes(id)) return Object.freeze({ schematicId: id, learned: false })
      const p = this.#candidate(draft)
      check(p.after.length < 1024, 'found schematic capacity exhausted')
      p.after.push(id)
      destroy.call(o.lifecycle, itemId, draft, invocation)
      this.#live()
      return Object.freeze({ schematicId: id, learned: true })
    })
  }
  #template(id: number): OriginalInventoryRecipeTemplate {
    const t = this.#o.inventory.templates.find(t => t.basicPrototypeId === id)
    check(t, 'recipe prototype is outside the current creation closure')
    assertOriginalInventoryRecipeTemplate(t, this.#o.inventory)
    return t
  }
  #label(id: number): string {
    const t = this.#template(id),
      p = this.#roles.manager.prototypes.get(String(t.prototypeId))
    check(p, 'actual recipe prototype allocation required')
    return (
      (this.#o.display?.labelFor(p as unknown as ItemEntity, 'Component') ?? 'Component').trim().slice(0, 256) ||
      'Component'
    )
  }
  #find(basic: number, draft?: ScriptTransactionDraft): string | null {
    this.#live()
    const a = this.#roles,
      o = this.#o,
      t = this.#template(basic),
      prototype = a.manager.prototypes.get(String(t.prototypeId))
    check(prototype, 'actual template prototype required')
    const owner = inventoryView.call(o.ownership, a.player.sourcePath, draft)
    check(
      owner.entity === a.player && owner.inventoryIndex === owner.entries.length,
      'complete actual PC inventory required',
    )
    const facts = owner.entries.map(row => {
      const v = itemView.call(o.ownership, row.id, draft)
      check(
        v &&
          !v.destroyed &&
          v.parent === a.player.sourcePath &&
          v.entity instanceof Entity &&
          v.entity.manager === a.manager,
        'current held allocation required',
      )
      // This early numeric mismatch can only exclude a row. A match still needs
      // genuine Source membership and its actual canonical prototype handle.
      if (v.entity.base.prototype !== t.prototypeId)
        return {
          id: row.id,
          inventoryLocation: v.invLocation,
          prototypeMatches: false,
          destroyedArt: false,
          descriptionMatches: false,
        }
      check(nativeItem.call(o.ownership, row.id, draft), 'actual Source item required')
      const s = sourceRead.call(o.merchant, v.entity)
      check(s && s.prototypeId === t.prototypeId, 'matching native item metadata required')
      return {
        id: row.id,
        inventoryLocation: v.invLocation,
        prototypeMatches: s.prototype === prototype,
        destroyedArt: s.currentAid >>> 28 === 6 && (s.currentAid & 0x400) !== 0,
        descriptionMatches: s.description === t.fields.DESCRIPTION,
      }
    })
    const id = selectOriginalSchematicItem(facts)
    this.#live()
    return id
  }
  #readiness(recipe: OriginalSchematic, draft?: ScriptTransactionDraft) {
    return originalSchematicReadiness(recipe, {
      find: id => this.#find(id, draft),
      requirement: id => {
        const t = this.#template(id),
          discipline = t.fields.ITEM_DISCIPLINE,
          complexity = t.fields.ITEM_MAGIC_TECH_COMPLEXITY
        check(
          typeof discipline === 'number' &&
            Number.isInteger(discipline) &&
            discipline >= 0 &&
            discipline < 8 &&
            typeof complexity === 'number' &&
            Number.isInteger(complexity),
          'original component technology metadata required',
        )
        const expertise = draft
          ? expertiseRead.call(this.#o.expertise, this.#roles.player.id, discipline, draft)
          : expertiseView.call(this.#o.expertise).values[discipline]!
        return { discipline, complexity, expertise }
      },
    })
  }
  #known(recipe: OriginalSchematic, draft?: ScriptTransactionDraft) {
    const current = technical.call(this.#o.world, this.#roles.player, draft)
    check(current, 'current Source degrees required')
    return originalSchematicKnown(recipe, current.degrees, this.#rows(draft))
  }
  #supported(recipe: OriginalSchematic): boolean {
    return [...recipe.component1, ...recipe.component2, ...recipe.products].every(id =>
      this.#o.inventory.templates.some(t => t.basicPrototypeId === id),
    )
  }
  view(draft?: ScriptTransactionDraft): SchematicsView {
    this.#live()
    if (draft) assertDraft.call(this.#o.scripts.engine, draft)
    const rows: SchematicRowView[] = []
    for (const r of this.#o.content.recipes) {
      if (!this.#known(r, draft)) continue
      const supported = this.#supported(r),
        base = {
          id: r.id,
          label: this.#o.content.text(r.nameLine),
          description: this.#o.content.text(r.descriptionLine),
          kind: r.kind as 'learned' | 'found',
          discipline: this.#o.content.discipline(r.id),
          degree: r.degree,
          quantity: r.quantity,
        }
      if (!supported) {
        rows.push({
          ...base,
          supported: false,
          canCraft: false,
          reason: 'This recipe needs item families that are not implemented yet.',
          components: [],
          product: '',
        })
        continue
      }
      const readiness = this.#readiness(r, draft),
        first = readiness.components[0]!,
        second = readiness.components[1]!,
        product = r.products[first.variant === 0 ? second.variant : first.variant]
      rows.push({
        ...base,
        supported: true,
        canCraft: readiness.canCraft,
        ...(readiness.reason
          ? {
              reason:
                readiness.reason === 'expertise'
                  ? 'You lack the expertise to combine these items.'
                  : 'You are missing required items.',
            }
          : {}),
        components: readiness.components.map(c => ({
          label: this.#label(c.basicPrototypeId),
          hasItem: c.hasItem,
          discipline: c.discipline,
          requiredExpertise: c.requiredExpertise,
          expertise: c.expertise,
          hasExpertise: c.hasExpertise,
        })),
        product: this.#label(product!),
        quantity: r.quantity,
      })
    }
    this.#live()
    return { kind: 'schematics', supported: true, rows }
  }
  craft(id: number, draft: ScriptTransactionDraft): readonly string[] {
    return draft.guard(() => {
      this.#live()
      assertDraft.call(this.#o.scripts.engine, draft)
      const o = this.#o,
        a = this.#roles,
        r = o.content.recipe(id)
      action.call(o.world, a.player, draft)
      check(this.#known(r, draft), 'learn or find this schematic before crafting')
      check(this.#supported(r), 'this recipe requires unsupported item families')
      check(this.#readiness(r, draft).canCraft, 'required items or expertise are missing')
      const output: string[] = [],
        invocation: Readonly<ScriptInvocation> = Object.freeze({
          scriptId: 'engine:schematic-crafting',
          attacheeId: a.player.id,
          triggererId: a.player.id,
          playerId: a.player.id,
        })
      const ok = runOriginalSchematicCraft(r, {
        find: basic => this.#find(basic, draft),
        location: () => {
          this.#live()
          const x = a.player.base.location.x,
            y = a.player.base.location.y
          check(Number.isInteger(x) && Number.isInteger(y), 'centered current PC location required')
          return [x, y]
        },
        type: item => {
          const v = itemView.call(o.ownership, item, draft)
          check(v, 'selected component allocation disappeared')
          return v.entity.base.type === 'Ammo' ? 'Ammo' : 'other'
        },
        ammoType: item => {
          const v = itemView.call(o.ownership, item, draft)
          check(v && v.entity.base.type === 'Ammo', 'selected ammunition required')
          const ammo = Reflect.get(v.entity, 'ammo') as { type?: unknown } | undefined
          check(typeof ammo?.type === 'number', 'explicit ammunition type required')
          return ammo.type
        },
        consumeAmmo: (item, type) => {
          check(o.ammunition, 'actual ammunition owner required')
          Ammo.prototype.transfer.call(o.ammunition, a.player.sourcePath, null, 1, type, draft, invocation, item)
        },
        destroy: item => {
          destroy.call(o.lifecycle, item, draft, invocation)
        },
        create: (basic, at) => {
          const id = birthCreate.call(o.births, basic, a.player.map.id!, [at[0], at[1]], draft)
          output.push(id)
          return id
        },
        transfer: item => {
          transfer.call(o.transfers, item, a.player.sourcePath, draft, invocation)
        },
        feedback: () => {},
      })
      check(ok, 'product creation failed')
      this.#live()
      return Object.freeze(output)
    })
  }
  snapshot(): OriginalSchematicsSnapshot {
    this.#live()
    check(!this.#reservation, 'knowledge operation outstanding')
    return readOriginalSchematicsSnapshot({
      profile: 'original-schematic-knowledge-v1',
      version: 1,
      sourceIdentity: this.#sourceIdentity,
      contentIdentity: this.#o.content.identity,
      found: this.#found,
    })
  }
  prepareRestore(input: unknown): PreparedScriptParticipant {
    this.#live()
    check(!this.#reservation, 'knowledge operation outstanding')
    const image = readOriginalSchematicsSnapshot(input)
    check(
      image.sourceIdentity === this.#sourceIdentity && image.contentIdentity === this.#o.content.identity,
      'saved schematic source differs',
    )
    this.#checkFound(image.found)
    check(
      this.#baseline.every((id, i) => image.found[i] === id),
      'original found knowledge prefix changed',
    )
    const before = this.#found,
      after = image.found,
      token = {}
    this.#reservation = token
    let phase = 'preparing'
    const current = () => {
        this.#live()
        check(this.#reservation === token, 'knowledge restore superseded')
      },
      release = () => {
        this.#reservation = null
      }
    return {
      rollbackBarrier: true,
      preflightApply: () => {
        current()
        check(phase === 'preparing' && this.#found === before, 'knowledge changed before restore')
      },
      apply: () => {
        current()
        this.#found = after
        phase = 'applied'
      },
      preflightRollback: () => {
        current()
        check(phase !== 'applied' || this.#found === after, 'knowledge changed before rewind')
      },
      rollback: () => {
        current()
        if (phase === 'applied') this.#found = before
        phase = 'undone'
      },
      publish: () => {
        current()
        check(phase === 'applied', 'unapplied knowledge publication')
        phase = 'published'
        release()
      },
      discard: () => {
        if (phase === 'published' || phase === 'discarded') return
        check(phase !== 'applied', 'rewind applied knowledge before discard')
        phase = 'discarded'
        release()
      },
    }
  }
  dispose() {
    check(!this.#reservation, 'finish knowledge operation before disposal')
    this.#closed = true
    this.#found = Object.freeze([])
  }
}
