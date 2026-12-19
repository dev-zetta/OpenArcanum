// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { assertOriginalItemSpellContent, type OriginalItemSpellContent } from './OriginalItemSpellContent'
import type { OriginalItemSpell150 } from '@openarcanum/original-formats/mes/OriginalItemSpell150'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'

/** Detached adapters of a genuine invocation/run. The opaque token is reviewed
 * by the world host; none of these data fields grants object or cast authority. */
export interface OriginalSpell150Invocation<Actor extends object = object> {
  readonly token: object
  readonly definitionId: number
  readonly sourceType: number
  readonly source: Actor | null
  readonly parent: Actor | null
  readonly target: Actor | null
  readonly attacker: Actor | null
  /** Native run+0x140, copied from invocation+0xD8 by455C30. Item_Used is1000,
   * not the definition/component trigger declaration3000. */
  readonly itemTriggerMask: number
}
export interface OriginalSpell150Run<Actor extends object = object> extends OriginalSpell150Invocation<Actor> {
  readonly runId: number
  readonly action: number
  readonly flags: number
}
export type OriginalSpell150Phase = 'admit' | 'target' | 'begin'
export interface OriginalSpell150Host<Actor extends object = object> {
  /** Authenticate the opaque token, exact captured fields, real current draft,
   * content identity, allocation/PRO/source leases and selected empty lists.
   * Revalidate all staged effects at the transaction's finalization boundary. */
  validate(input: OriginalSpell150Invocation<Actor> | OriginalSpell150Run<Actor>, phase: OriginalSpell150Phase): void
  objectType(actor: Actor): number
  objectFlags(actor: Actor): number
  objectLocation(actor: Actor): OriginalObjectHandle
  spellFlags(actor: Actor): number
  critterFlags(actor: Actor): number
  critterFlags2(actor: Actor): number
  hitPointDamage(actor: Actor): number
  isSleeping(actor: Actor): boolean
  isDead(actor: Actor): boolean
  /** Initial4564E0 only: actual turn ownership,454700 range and456BC0 ray
   * admission, in this order. A modern geometry policy must be explicit in the
   * genuine host; a definition's Range2 does not establish a clear ray. */
  initialTurnAllows(input: OriginalSpell150Invocation<Actor>): boolean
  initialRangeAllows(input: OriginalSpell150Invocation<Actor>, range: number): boolean
  initialRayAllows(input: OriginalSpell150Invocation<Actor>): boolean
  /** Actual40DA20 branch, not a general permission to ignore targeting. */
  bypassesInitialTargetPredicate(parent: Actor): boolean
  /** Stage action0 then flags|4 in the same genuine draft. Never live-mutate. */
  beginProcessing(run: OriginalSpell150Run<Actor>): void
  /** Stage the actual4B2210/4B58C0 context.4521A0 uses the retained PARENT
   * at native+58 as its context actor, even after SOURCE+10 becameNULL.
   * Fixed equal range20/flags0 uses no RNG or component aptitude scaling. */
  heal(
    run: OriginalSpell150Run<Actor>,
    target: Actor,
    amount: number,
    contextActor: Actor,
    flags: 0,
    damageType: 0,
  ): void
  /** Distinct genuine SpellEyeCandy content:150/2 ->902/row1502. */
  playSpellEyeCandy(run: OriginalSpell150Run<Actor>, target: Actor, spellId: 150, componentIndex: 2): void
  /** Stage the actual empty End pass(action2), retirement and reached parent/
   * target notifications. This is required even for an empty target list. */
  completeRun(run: OriginalSpell150Run<Actor>): void
}
export interface OriginalSpell150BeginResult {
  /** Component execution, not a promise that damage actually changed. */
  readonly applied: boolean
  readonly healed: boolean
  readonly played: boolean
}
export class OriginalSpell150RuntimeError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_SPELL_150_RUNTIME'
  constructor(detail: string) {
    super(`Original spell150 runtime: ${detail}`)
    this.name = 'OriginalSpell150RuntimeError'
  }
}
function fail(detail: string): never {
  throw new OriginalSpell150RuntimeError(detail)
}
const invocationKeys = [
  'token',
  'definitionId',
  'sourceType',
  'source',
  'parent',
  'target',
  'attacker',
  'itemTriggerMask',
] as const
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    return fail('exact own-data invocation/run required')
  const row: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(value, key)
    if (!field || !Object.hasOwn(field, 'value')) return fail('invocation/run accessors are unsupported')
    row[key] = field.value
  }
  return row
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const sint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const actor = (value: unknown): value is object | null =>
  value === null || (typeof value === 'object' && value !== null)
function read<Actor extends object>(
  value: unknown,
  run: boolean,
): OriginalSpell150Invocation<Actor> | OriginalSpell150Run<Actor> {
  const row = data(value, run ? [...invocationKeys, 'runId', 'action', 'flags'] : invocationKeys)
  if (
    !row.token ||
    typeof row.token !== 'object' ||
    types.isProxy(row.token) ||
    row.definitionId !== 150 ||
    !sint(row.sourceType) ||
    !uint(row.itemTriggerMask) ||
    !actor(row.source) ||
    !actor(row.parent) ||
    !actor(row.target) ||
    !actor(row.attacker)
  )
    return fail('selected spell and native fields required')
  if (
    run &&
    (!sint(row.runId) ||
      row.runId < 0 ||
      row.runId >= 512 ||
      row.action !== 0 ||
      !uint(row.flags) ||
      (row.flags !== 1 && row.flags !== 5))
  )
    return fail('selected active Begin run required')
  return Object.freeze(row) as unknown as OriginalSpell150Invocation<Actor> | OriginalSpell150Run<Actor>
}
function boolean(value: unknown): boolean {
  if (typeof value !== 'boolean') return fail('synchronous boolean host result required')
  return value
}
function word(value: unknown): number {
  if (!uint(value)) return fail('unsigned native flag word required')
  return value
}
function signed(value: unknown): number {
  if (!sint(value)) return fail('signed native field required')
  return value
}
function empty(value: unknown): void {
  if (value !== undefined) return fail('synchronous void host result required')
}
function location(value: unknown): void {
  const row = data(value, ['low', 'high'])
  if (!uint(row.low) || !uint(row.high)) return fail('native LOCATION words required')
}
const critter = (type: number) => type === 15 || type === 16
const noEffects = Object.freeze({ applied: false, healed: false, played: false })
type ItemSpellTargetFacts<Actor extends object> = Pick<
  OriginalSpell150Host<Actor>,
  | 'objectType'
  | 'objectFlags'
  | 'critterFlags2'
  | 'isSleeping'
  | 'spellFlags'
  | 'isDead'
  | 'critterFlags'
  | 'hitPointDamage'
>
function itemSpellObjectTargetType<Actor extends object>(
  target: Actor | null,
  host: ItemSpellTargetFacts<Actor>,
): number | null {
  if (target === null) return null
  const type = signed(host.objectType(target)),
    flags = word(host.objectFlags(target))
  if (flags & 3 && (!critter(type) || !(word(host.critterFlags2(target)) & 0x800000))) return null
  if (flags & 0x100) {
    if (!critter(type) || !boolean(host.isSleeping(target))) return null
  }
  word(host.spellFlags(target))
  return type
}
/** The189 non-Begin actions retain generic Object/no-invulnerable masks.
 * Dead critters remain eligible; type/life constraints belong to Begin. */
export function testOriginalItemSpellObjectTarget<Actor extends object>(
  target: Actor | null,
  host: ItemSpellTargetFacts<Actor>,
): boolean {
  return itemSpellObjectTargetType(target, host) !== null && !(word(host.objectFlags(target!)) & 0x400000)
}

/** Data/predicate helper only. The runtime authenticates the actual invocation
 * and content before calling this.150 requires the injury selector;189 does
 * not. Neither branch grants range, ray, actor, run or mutation authority. */
export function testOriginalItemSpellCritterTarget<Actor extends object>(
  target: Actor | null,
  host: ItemSpellTargetFacts<Actor>,
  requireDamaged: boolean,
): boolean {
  const type = itemSpellObjectTargetType(target, host)
  if (type === null || target === null) return false
  if (!critter(type) || boolean(host.isDead(target))) return false
  const critterFlags = word(host.critterFlags(target))
  if (critterFlags & 0x20000000) return false
  if (requireDamaged && signed(host.hitPointDamage(target)) <= 0 && !(word(host.critterFlags(target)) & 0x780))
    return false
  return !(word(host.objectFlags(target)) & 0x400000)
}

/** Selected150 executable component coordinator. Accepted4564E0/456A90 and
 *4F2D20 supply separate initial/queued target checks;4510F0/4F40B0 append an
 * explicit non-Destroyed target, then dispatch ordered4521A0 Heal and451FE0 FX.
 * Component masks are zero: no second injury check is made after healing.
 *
 * The only admitted Begin lifetime here is consumed Food(sourceNULL/type-1),
 * null attacker, retained parent and no shell/reflection branch. The host must
 * own every effect in one reversible genuine ScriptDraft. If any callback
 * throws, the caller aborts that draft; this coordinator installs no state and
 * cannot independently undo resources, FX or native run mutations. It owns no
 * animation clock, AP, queue, reference recovery or casting-effects substitute.
 */
export default class OriginalSpell150Runtime<Actor extends object = object> {
  #content: OriginalItemSpellContent | null
  #busy = false
  constructor(content: OriginalItemSpellContent) {
    assertOriginalItemSpellContent(content)
    this.#content = content
  }
  #definition(): OriginalItemSpell150 {
    const content = this.#content
    assertOriginalItemSpellContent(content)
    const definition = content.definition(150)
    if (!definition) return fail('selected definition missing')
    return definition
  }
  #call<T>(operation: () => T): T {
    if (this.#busy) return fail('reentrant runtime call')
    this.#definition()
    this.#busy = true
    try {
      return operation()
    } finally {
      this.#busy = false
    }
  }
  #forbidden(input: OriginalSpell150Invocation<Actor>, host: OriginalSpell150Host<Actor>): void {
    // Selected forbidden/cancelling masks are zero, but456430 still performs
    // these current reads. Preserve faults and order instead of folding them.
    if (input.parent !== null) {
      word(host.spellFlags(input.parent))
      if (input.target !== null) {
        word(host.spellFlags(input.target))
        if (signed(host.objectType(input.target)) !== 15 && signed(host.objectType(input.target)) !== 16) return
        word(host.critterFlags(input.target))
      }
    }
  }
  #predicate(target: Actor | null, host: OriginalSpell150Host<Actor>): boolean {
    // Exact selected4F2D20 low80100044/high2004. Its object-selector branch
    // rejectsNULL when high&80008000==0. Zero COMPONENT masks are a separate
    // immediate-success path and must not be confused with this action mask.
    return testOriginalItemSpellCritterTarget(target, host, true)
  }
  admit(value: OriginalSpell150Invocation<Actor>, host: OriginalSpell150Host<Actor>): boolean {
    return this.#call(() => {
      const input = read<Actor>(value, false),
        definition = this.#definition()
      empty(host.validate(input, 'admit'))
      if (
        input.source === null ||
        input.parent === null ||
        input.sourceType !== 9 ||
        input.source === input.parent ||
        input.attacker !== null
      )
        return fail('selected held Food invocation required')
      if (!boolean(host.initialTurnAllows(input))) return false
      if (!boolean(host.initialRangeAllows(input, definition.range))) return false
      if (!boolean(host.initialRayAllows(input))) return false
      this.#forbidden(input, host)
      const parentFlags = word(host.spellFlags(input.parent))
      if (parentFlags & 0x1000 && input.parent === input.source) return false
      if (!boolean(host.bypassesInitialTargetPredicate(input.parent)) && !this.#predicate(input.target, host))
        return false
      // Selected definition.flags13 has technology bit4: all magical aptitude,
      // item interference and random failure branches are genuinely skipped.
      return true
    })
  }
  /** Direct selected predicate, useful to a genuine target-query adapter. It
   * does not grant a cast and does not imply range/LOS or list membership. */
  testTarget(value: OriginalSpell150Run<Actor>, host: OriginalSpell150Host<Actor>): boolean {
    return this.#call(() => {
      const run = read<Actor>(value, true) as OriginalSpell150Run<Actor>
      empty(host.validate(run, 'target'))
      return this.#predicate(run.target, host)
    })
  }
  /** Actual selected456A90 ->4F2680 wrapper, separate from the direct initial
   * predicate. Accepted4F25B0/D0 prove603D20/24 are mask words;4F27F0/2810
   * distinguish object and LOCATION descriptors. On a false object predicate,
   *4F2680 retries after adding LOCATION; object603CD8/DC remains unchanged
   * (ASM2770..27AF), so the selected current object predicate runs again.
   * That local fallback does not rewrite the run's retained target reference.
   * There is no selected range/LOS bit in80100044/2004. */
  validateTarget(value: OriginalSpell150Run<Actor>, host: OriginalSpell150Host<Actor>): boolean {
    return this.#call(() => {
      const run = read<Actor>(value, true) as OriginalSpell150Run<Actor>
      empty(host.validate(run, 'target'))
      if (run.target === null) return false
      if (word(host.objectFlags(run.target)) & 0x800) return false
      if (this.#predicate(run.target, host)) return true
      location(host.objectLocation(run.target))
      // The active mask words are nonzero. The second4F2D20 call still sees
      // this object and must preserve current reads/faults, not force success.
      return this.#predicate(run.target, host)
    })
  }
  begin(value: OriginalSpell150Run<Actor>, host: OriginalSpell150Host<Actor>): OriginalSpell150BeginResult {
    return this.#call(() => {
      const run = read<Actor>(value, true) as OriginalSpell150Run<Actor>,
        definition = this.#definition()
      empty(host.validate(run, 'begin'))
      if (run.source !== null || run.sourceType !== -1 || run.parent === null || run.attacker !== null)
        return fail('selected consumed Food/null-attacker lifetime required')
      empty(host.beginProcessing(run))
      this.#forbidden(run, host)
      //452F20: consumed source type-1, technology4, noStack0 and zero masks
      // skip the source death/stat/cost, stacking and cancellation delegates.
      //453710 also skips: it checks SOURCE+10, not retained PARENT+58.
      if (run.target === null || word(host.objectFlags(run.target)) & 1) {
        empty(host.completeRun(run))
        return noEffects
      }
      signed(host.objectType(run.target)) //4510F0 current per-target type read.
      //455550 bypasses its shell/reflection reads for target==PARENT. Its
      // comparison is native+58, not the separate modeled attacker reference.
      if (run.target !== run.parent && word(host.spellFlags(run.target)) & 0x2800)
        return fail('target shell/reflection requires a different admitted host profile')
      let healed = false,
        played = false
      for (const effect of definition.effects) {
        if ((effect.itemTriggers & run.itemTriggerMask) === 0) continue
        // Both component target/apply masks are zero.4537B0 returns success
        // for technology4. Equal4CEF00(20,20) does not draw random state.
        if (effect.kind === 'heal') {
          empty(host.heal(run, run.target, effect.minimum, run.parent, effect.flags, effect.damageType))
          healed = true
        } else {
          empty(host.playSpellEyeCandy(run, run.target, definition.id, effect.componentIndex))
          played = true
        }
      }
      empty(host.completeRun(run))
      return Object.freeze({ applied: healed || played, healed, played })
    })
  }
  dispose(): void {
    if (this.#busy) return fail('cannot dispose a running coordinator')
    this.#content = null
  }
}
