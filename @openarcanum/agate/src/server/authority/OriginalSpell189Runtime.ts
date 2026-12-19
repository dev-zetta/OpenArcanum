// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { assertOriginalItemSpellContent, type OriginalItemSpellContent } from './OriginalItemSpellContent'
import type { OriginalItemSpell189 } from '@openarcanum/original-formats/mes/OriginalItemSpell189'
import {
  testOriginalItemSpellCritterTarget,
  testOriginalItemSpellObjectTarget,
  type OriginalSpell150Host,
  type OriginalSpell150Invocation,
  type OriginalSpell150Run,
} from './OriginalSpell150Runtime'
import { originalSpellInterruptedAction } from './OriginalSpellDuration'

export type OriginalSpell189Invocation<Actor extends object = object> = OriginalSpell150Invocation<Actor>
export type OriginalSpell189Run<Actor extends object = object> = OriginalSpell150Run<Actor>
export type OriginalSpell189Phase = 'admit' | 'target' | 'begin' | 'end' | 'interrupted'
type AdmissionPorts<Actor extends object> = Pick<
  OriginalSpell150Host<Actor>,
  | 'objectType'
  | 'objectFlags'
  | 'objectLocation'
  | 'spellFlags'
  | 'critterFlags'
  | 'critterFlags2'
  | 'hitPointDamage'
  | 'isSleeping'
  | 'isDead'
  | 'initialTurnAllows'
  | 'initialRangeAllows'
  | 'initialRayAllows'
  | 'bypassesInitialTargetPredicate'
>
/** Admission cannot execute components or acquire a retained-run capability. */
export interface OriginalSpell189AdmissionHost<Actor extends object = object> extends AdmissionPorts<Actor> {
  validate(input: OriginalSpell189Invocation<Actor>, phase: 'admit'): void
}
export interface OriginalSpell189Host<Actor extends object = object> extends AdmissionPorts<Actor> {
  /** Authenticate the genuine content/run or invocation, current World/draft,
   * retained References, source history and actual private phase. The detached
   * input/token fields below cannot provide any of those capabilities. */
  validate(input: OriginalSpell189Invocation<Actor> | OriginalSpell189Run<Actor>, phase: OriginalSpell189Phase): void
  startProcessing(run: OriginalSpell189Run<Actor>, action: 0 | 2 | 4): void
  findNoStack(run: OriginalSpell189Run<Actor>, subject: Actor): number | null
  addEffect(run: OriginalSpell189Run<Actor>, target: Actor, effect: 318, cause: 6): void
  removeEffect(run: OriginalSpell189Run<Actor>, target: Actor, effect: 318): void
  heal(run: OriginalSpell189Run<Actor>, target: Actor, amount: 25, parent: Actor, flags: 0, damageType: 0 | 4): void
  playSpellEyeCandy(run: OriginalSpell189Run<Actor>, target: Actor, spell: 189, component: 2, playFlags: 0 | 1): void
  /**453FA0: the owner reads live parent/target aptitudes, owns the actual game
   * clock/type5 queue, marks End/unresistable before scheduling and records the
   * successfully queued deadline in native+148. No caller-supplied base time. */
  scheduleDuration(run: OriginalSpell189Run<Actor>, period: 60): void
  /**4571E0 after processing began: request mode2 after1000 game ms. This must
   * interrupt the NEW run, preserving the matching old buff. It does not write
   * native+148 or execute this run's End components. */
  deferRejectedBegin(run: OriginalSpell189Run<Actor>, delayMilliseconds: 1000, mode: 2): void
  /** Cancel this run's remaining type5 events, stage final action2 and retire
   * through the actual owner, including reached parent/target notifications. */
  retire(run: OriginalSpell189Run<Actor>, finalAction: 2): void
}
export interface OriginalSpell189BeginResult {
  readonly status: 'waiting-duration' | 'waiting-interrupt'
  readonly components: number
  readonly effectMutations: number
}
export class OriginalSpell189RuntimeError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_SPELL_189_RUNTIME'
  constructor(detail: string, options?: ErrorOptions) {
    super('Original spell189 runtime: ' + detail, options)
    this.name = 'OriginalSpell189RuntimeError'
  }
}
function fail(detail: string): never {
  throw new OriginalSpell189RuntimeError(detail)
}
const uint = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff
const sint = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
const actor = (v: unknown) => v === null || (typeof v === 'object' && v !== null)
const keys = ['token', 'definitionId', 'sourceType', 'source', 'parent', 'target', 'attacker', 'itemTriggerMask']
function read<Actor extends object>(
  input: unknown,
  run: boolean,
  action?: 0 | 2,
  interrupted = false,
): OriginalSpell189Invocation<Actor> | OriginalSpell189Run<Actor> {
  const names = run ? [...keys, 'runId', 'action', 'flags'] : keys
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input)) ||
    Reflect.ownKeys(input).length !== names.length
  )
    fail('exact own-data invocation/run required')
  const row: Record<string, unknown> = Object.create(null)
  for (const key of names) {
    const d = Object.getOwnPropertyDescriptor(input, key)
    if (!d || !Object.hasOwn(d, 'value')) fail('invocation/run accessors are unsupported')
    row[key] = d.value
  }
  if (
    !row.token ||
    typeof row.token !== 'object' ||
    types.isProxy(row.token) ||
    row.definitionId !== 189 ||
    !sint(row.sourceType) ||
    !uint(row.itemTriggerMask) ||
    ![row.source, row.parent, row.target, row.attacker].every(actor)
  )
    fail('selected189 native fields required')
  if (
    run &&
    (!sint(row.runId) ||
      row.runId < 0 ||
      row.runId >= 512 ||
      (interrupted ? row.action !== 0 && row.action !== 4 : row.action !== action) ||
      !uint(row.flags) ||
      (interrupted
        ? row.flags !== 5
        : action === 0
          ? row.flags !== 1 && row.flags !== 5
          : row.flags !== 5 && row.flags !== 0x15))
  )
    fail(
      interrupted
        ? 'selected active processed rejected Begin or empty EndCallback required'
        : 'selected active Begin or End run required',
    )
  return Object.freeze(row) as unknown as OriginalSpell189Invocation<Actor> | OriginalSpell189Run<Actor>
}
function empty(v: unknown): void {
  if (v !== undefined) fail('synchronous void host result required')
}
function bool(v: unknown): boolean {
  if (typeof v !== 'boolean') fail('synchronous boolean host result required')
  return v
}
function word(v: unknown): number {
  if (!uint(v)) fail('unsigned native field required')
  return v
}
function signed(v: unknown): number {
  if (!sint(v)) fail('signed native field required')
  return v
}
function location(v: unknown): void {
  if (
    !v ||
    typeof v !== 'object' ||
    types.isProxy(v) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(v)) ||
    Reflect.ownKeys(v).length !== 2
  )
    fail('native LOCATION required')
  for (const key of ['low', 'high']) {
    const d = Object.getOwnPropertyDescriptor(v, key)
    if (!d || !Object.hasOwn(d, 'value') || !uint(d.value)) fail('native LOCATION own-data words required')
  }
}

/** Executable189 component coordinator over a genuine caller's reversible
 * transaction. It owns no world, run key, actor, timer or rendering capability.
 * Every reached callback must be implemented by that defining owner; failure
 * aborts the entire draft, rather than compensating with guessed removals. */
export default class OriginalSpell189Runtime<Actor extends object = object> {
  #content: OriginalItemSpellContent | null
  #busy = false
  constructor(content: OriginalItemSpellContent) {
    assertOriginalItemSpellContent(content)
    this.#content = content
    this.#definition()
  }
  #definition(): OriginalItemSpell189 {
    assertOriginalItemSpellContent(this.#content)
    const definition = this.#content.definition(189)
    if (!definition) fail('explicit version2 content with verified189 is required')
    return definition
  }
  #call<T>(body: () => T): T {
    if (this.#busy) fail('reentrant runtime call')
    this.#definition()
    this.#busy = true
    try {
      return body()
    } finally {
      this.#busy = false
    }
  }
  #forbidden(input: OriginalSpell189Invocation<Actor>, host: AdmissionPorts<Actor>): void {
    if (input.parent !== null) {
      word(host.spellFlags(input.parent))
      if (input.target !== null) {
        word(host.spellFlags(input.target))
        if (signed(host.objectType(input.target)) !== 15 && signed(host.objectType(input.target)) !== 16) return
        word(host.critterFlags(input.target))
      }
    }
  }
  #consumed(run: OriginalSpell189Run<Actor>): asserts run is OriginalSpell189Run<Actor> & { parent: Actor } {
    if (run.source !== null || run.sourceType !== -1 || run.parent === null || run.attacker !== null)
      fail('consumed Food, retained parent and NULL attacker required')
  }
  #target(run: OriginalSpell189Run<Actor>, action: 0 | 2, host: OriginalSpell189Host<Actor>): Actor | null {
    if (run.target === null || word(host.objectFlags(run.target)) & 1) return null
    if (
      !(action === 0
        ? testOriginalItemSpellCritterTarget(run.target, host, false)
        : testOriginalItemSpellObjectTarget(run.target, host))
    )
      return null
    signed(host.objectType(run.target))
    if (run.target !== run.parent && word(host.spellFlags(run.target)) & 0x2800)
      fail('target shell/reflection requires its actual native owner')
    return run.target
  }
  #components(
    run: OriginalSpell189Run<Actor> & { parent: Actor },
    action: 0 | 2,
    host: OriginalSpell189Host<Actor>,
  ): { components: number; effectMutations: number } {
    const target = this.#target(run, action, host)
    let components = 0,
      effectMutations = 0
    if (target === null) return { components, effectMutations }
    for (const effect of this.#definition().effects) {
      if (
        effect.actionIndex !== action ||
        (effect.itemTriggers !== 0 && (effect.itemTriggers & run.itemTriggerMask) === 0)
      )
        continue
      try {
        if (effect.kind === 'effect')
          for (let i = 0; i < effect.effectCount; i++) {
            if (effect.operation === 'add') empty(host.addEffect(run, target, effect.effectId, effect.cause))
            else empty(host.removeEffect(run, target, effect.effectId))
            effectMutations++
          }
        else if (effect.kind === 'heal')
          empty(host.heal(run, target, effect.minimum, run.parent, effect.flags, effect.damageType))
        else empty(host.playSpellEyeCandy(run, target, 189, effect.componentIndex, effect.playFlags))
      } catch (cause) {
        throw new OriginalSpell189RuntimeError('row' + effect.row + ' ' + effect.kind + ' failed', { cause })
      }
      components++
    }
    return { components, effectMutations }
  }
  admit(value: OriginalSpell189Invocation<Actor>, host: OriginalSpell189AdmissionHost<Actor>): boolean {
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
        fail('selected held Food invocation required')
      if (
        !bool(host.initialTurnAllows(input)) ||
        !bool(host.initialRangeAllows(input, definition.range)) ||
        !bool(host.initialRayAllows(input))
      )
        return false
      this.#forbidden(input, host)
      if (word(host.spellFlags(input.parent)) & 0x1000 && input.parent === input.source) return false
      return (
        bool(host.bypassesInitialTargetPredicate(input.parent)) ||
        testOriginalItemSpellCritterTarget(input.target, host, false)
      )
    })
  }
  validateTarget(value: OriginalSpell189Run<Actor>, host: OriginalSpell189Host<Actor>): boolean {
    return this.#call(() => {
      const run = read<Actor>(value, true, 0) as OriginalSpell189Run<Actor>
      empty(host.validate(run, 'target'))
      if (run.target === null || word(host.objectFlags(run.target)) & 0x800) return false
      if (testOriginalItemSpellCritterTarget(run.target, host, false)) return true
      location(host.objectLocation(run.target))
      return testOriginalItemSpellCritterTarget(run.target, host, false)
    })
  }
  begin(value: OriginalSpell189Run<Actor>, host: OriginalSpell189Host<Actor>): OriginalSpell189BeginResult {
    return this.#call(() => {
      const run = read<Actor>(value, true, 0) as OriginalSpell189Run<Actor>
      empty(host.validate(run, 'begin'))
      this.#consumed(run)
      empty(host.startProcessing(run, 0))
      this.#forbidden(run, host)
      const subject = run.target ?? run.source
      if (subject !== null) {
        const found = host.findNoStack(run, subject)
        if (found !== null && (!sint(found) || found < 0 || found >= 512))
          fail('physical NoStack slot or NULL required')
        if (found !== null && found !== run.runId) {
          empty(host.deferRejectedBegin(run, 1000, 2))
          return Object.freeze({ status: 'waiting-interrupt', components: 0, effectMutations: 0 })
        }
      }
      const result = this.#components(run, 0, host)
      empty(host.scheduleDuration(run, 60))
      return Object.freeze({ status: 'waiting-duration', ...result })
    })
  }
  end(
    value: OriginalSpell189Run<Actor>,
    host: OriginalSpell189Host<Actor>,
  ): Readonly<{ components: number; effectMutations: number }> {
    return this.#call(() => {
      const run = read<Actor>(value, true, 2) as OriginalSpell189Run<Actor>
      empty(host.validate(run, 'end'))
      this.#consumed(run)
      empty(host.startProcessing(run, 2))
      const result = this.#components(run, 2, host)
      empty(host.retire(run, 2))
      return Object.freeze(result)
    })
  }
  /** Type5 mode2 for a rejected processed Begin.457110 selects action4 when
   * End components exist; its empty EndCallback retires without End effects. */
  finishRejectedBegin(value: OriginalSpell189Run<Actor>, host: OriginalSpell189Host<Actor>): void {
    this.#call(() => {
      const run = read<Actor>(value, true, 0, true) as OriginalSpell189Run<Actor>
      empty(host.validate(run, 'interrupted'))
      this.#consumed(run)
      if (run.flags !== 5) fail('actual processed rejected Begin required')
      const effects = this.#definition().effects,
        action = originalSpellInterruptedAction(
          run.action,
          effects.filter(e => e.actionIndex === 0).length,
          effects.filter(e => e.actionIndex === 2).length,
        )
      if (action !== 4) fail('selected rejected Begin must reach its empty EndCallback')
      empty(host.startProcessing(run, action))
      empty(host.retire(run, 2))
    })
  }
  dispose(): void {
    if (this.#busy) fail('cannot dispose a running coordinator')
    this.#content = null
  }
}
