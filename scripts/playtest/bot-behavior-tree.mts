// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Reactive Behavior Tree & Utility AI primitives for OpenArcanum's autonomous QA bot.
 * Adopted and extended from OpenNox's `packages/common/src/bot/behaviorTree.ts`.
 */

export type BtStatus = 'success' | 'failure' | 'running'

export interface BtNode<TContext> {
  readonly name: string
  tick(ctx: TContext, dtMs: number): BtStatus
  reset(): void
}

export class ConditionNode<TContext> implements BtNode<TContext> {
  readonly name: string
  readonly #predicate: (ctx: TContext) => boolean

  constructor(name: string, predicate: (ctx: TContext) => boolean) {
    this.name = name
    this.#predicate = predicate
  }

  tick(ctx: TContext): BtStatus {
    return this.#predicate(ctx) ? 'success' : 'failure'
  }

  reset(): void {}
}

export class ActionNode<TContext> implements BtNode<TContext> {
  readonly name: string
  readonly #onTick: (ctx: TContext, dtMs: number) => BtStatus
  readonly #onReset?: () => void

  constructor(name: string, onTick: (ctx: TContext, dtMs: number) => BtStatus, onReset?: () => void) {
    this.name = name
    this.#onTick = onTick
    this.#onReset = onReset
  }

  tick(ctx: TContext, dtMs: number): BtStatus {
    return this.#onTick(ctx, dtMs)
  }

  reset(): void {
    this.#onReset?.()
  }
}

/** Reactive priority selector: re-evaluates from index 0 every tick so higher priorities preempt cleanly. */
export class ReactiveSelector<TContext> implements BtNode<TContext> {
  readonly name: string
  readonly #children: readonly BtNode<TContext>[]
  #runningIndex = -1

  constructor(name: string, children: readonly BtNode<TContext>[]) {
    this.name = name
    this.#children = children
  }

  tick(ctx: TContext, dtMs: number): BtStatus {
    for (let i = 0; i < this.#children.length; i++) {
      const child = this.#children[i]!
      const status = child.tick(ctx, dtMs)
      if (status !== 'failure') {
        if (this.#runningIndex !== -1 && this.#runningIndex !== i) {
          this.#children[this.#runningIndex]!.reset()
        }
        if (status === 'running') {
          this.#runningIndex = i
          return 'running'
        }
        child.reset()
        this.#runningIndex = -1
        return 'success'
      }
      child.reset()
    }
    if (this.#runningIndex !== -1) {
      this.#children[this.#runningIndex]!.reset()
      this.#runningIndex = -1
    }
    return 'failure'
  }

  reset(): void {
    if (this.#runningIndex !== -1) {
      this.#children[this.#runningIndex]!.reset()
      this.#runningIndex = -1
    }
  }
}

/** Reactive sequence: re-evaluates guards from index 0 every tick. */
export class ReactiveSequence<TContext> implements BtNode<TContext> {
  readonly name: string
  readonly #children: readonly BtNode<TContext>[]
  #runningIndex = -1

  constructor(name: string, children: readonly BtNode<TContext>[]) {
    this.name = name
    this.#children = children
  }

  tick(ctx: TContext, dtMs: number): BtStatus {
    for (let i = 0; i < this.#children.length; i++) {
      const child = this.#children[i]!
      const status = child.tick(ctx, dtMs)
      if (status === 'failure') {
        if (this.#runningIndex !== -1 && this.#runningIndex > i) {
          this.#children[this.#runningIndex]!.reset()
        }
        child.reset()
        this.#runningIndex = -1
        return 'failure'
      }
      if (status === 'running') {
        if (this.#runningIndex !== -1 && this.#runningIndex !== i) {
          this.#children[this.#runningIndex]!.reset()
        }
        this.#runningIndex = i
        return 'running'
      }
    }
    for (const child of this.#children) child.reset()
    this.#runningIndex = -1
    return 'success'
  }

  reset(): void {
    if (this.#runningIndex !== -1) {
      this.#children[this.#runningIndex]!.reset()
      this.#runningIndex = -1
    }
  }
}

export class CooldownNode<TContext extends { nowMs: number }> implements BtNode<TContext> {
  readonly name: string
  readonly #child: BtNode<TContext>
  readonly #cooldownMs: number
  #readyAtMs = 0

  constructor(name: string, cooldownMs: number, child: BtNode<TContext>) {
    this.name = name
    this.#cooldownMs = cooldownMs
    this.#child = child
  }

  tick(ctx: TContext, dtMs: number): BtStatus {
    if (ctx.nowMs < this.#readyAtMs) return 'failure'
    const status = this.#child.tick(ctx, dtMs)
    if (status === 'success') {
      this.#readyAtMs = ctx.nowMs + this.#cooldownMs
      this.#child.reset()
    } else if (status === 'failure') {
      this.#child.reset()
    }
    return status
  }

  reset(): void {
    this.#child.reset()
  }
}

export function clamp01(value: number): number {
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

export function inverseLerp01(value: number, a: number, b: number): number {
  if (a === b) return 0
  return clamp01((value - a) / (b - a))
}

export function sigmoid01(value: number, k: number, mid: number): number {
  return clamp01(1 / (1 + Math.exp(-k * (value - mid))))
}

/** Dave Mark compensation factor: preserves 0 as absolute veto without collapsing multi-factor scores. */
export function compensateUtility(product: number, considerationCount: number): number {
  if (product <= 0) return 0
  if (considerationCount <= 1) return clamp01(product)
  const modFactor = 1 - 1 / considerationCount
  const makeupValue = (1 - product) * modFactor
  return clamp01(product + makeupValue * product)
}

export interface UtilityOption<TContext> {
  readonly name: string
  score(ctx: TContext): number
  execute(ctx: TContext, dtMs: number): BtStatus
  reset?(): void
}

/** Utility selector with inertia hysteresis. */
export class UtilitySelector<TContext> implements BtNode<TContext> {
  readonly name: string
  readonly #options: readonly UtilityOption<TContext>[]
  readonly #inertiaBonus: number
  #currentIndex = -1

  constructor(name: string, options: readonly UtilityOption<TContext>[], inertiaBonus = 0.06) {
    this.name = name
    this.#options = options
    this.#inertiaBonus = inertiaBonus
  }

  tick(ctx: TContext, dtMs: number): BtStatus {
    let bestIndex = -1
    let bestScore = 0
    for (let i = 0; i < this.#options.length; i++) {
      const raw = clamp01(this.#options[i]!.score(ctx))
      if (raw <= 0) continue
      const adjusted = i === this.#currentIndex ? raw + this.#inertiaBonus : raw
      if (adjusted > bestScore) {
        bestScore = adjusted
        bestIndex = i
      }
    }
    if (bestIndex === -1) {
      this.reset()
      return 'failure'
    }
    if (this.#currentIndex !== -1 && this.#currentIndex !== bestIndex) {
      this.#options[this.#currentIndex]?.reset?.()
    }
    this.#currentIndex = bestIndex
    const status = this.#options[bestIndex]!.execute(ctx, dtMs)
    if (status !== 'running') {
      this.#options[bestIndex]?.reset?.()
      this.#currentIndex = -1
    }
    return status
  }

  reset(): void {
    if (this.#currentIndex !== -1) {
      this.#options[this.#currentIndex]?.reset?.()
      this.#currentIndex = -1
    }
  }
}
