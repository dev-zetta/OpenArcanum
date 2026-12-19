// SPDX-License-Identifier: GPL-3.0-or-later
/** Scheduling only. Generators yield after committed authoritative boundaries;
 * this driver creates no game clock, transaction, actor or execution grant. */
import { types } from 'node:util'

const prototype = Object.getPrototypeOf(Object.getPrototypeOf((function* () {})())),
  next = prototype.next,
  finish = prototype.return,
  apply = Reflect.apply
type Frame<T> = Generator<void, T, void>
type StepObserver = <T>(work: () => T) => T
interface Pending {
  readonly iterator: Frame<unknown>
  readonly promise: Promise<unknown>
  readonly observe?: StepObserver
  cancelled: boolean
}
function step<T>(iterator: Frame<T>): IteratorResult<void, T> {
  if (types.isProxy(iterator)) throw new TypeError('An actual synchronous frame generator is required')
  const result = apply(next, iterator, []) as IteratorResult<void, T>
  if (!result.done && result.value !== undefined)
    throw new TypeError('A cooperative boundary must yield only after commit, without a value')
  return result
}
function close(iterator: Frame<unknown>): void {
  const result = apply(finish, iterator, [undefined]) as IteratorResult<void, unknown>
  if (!result.done) throw new Error('Frame cleanup must complete synchronously')
}
/** Compatibility for synchronous callers. Production Source frames use the
 * cooperative driver so V8 can release WeakRef keep-alives between boundaries. */
export function runSynchronousFrame<T>(iterator: Frame<T>): T {
  let complete = false
  try {
    for (;;) {
      const result = step(iterator)
      if (result.done) {
        complete = true
        return result.value
      }
    }
  } finally {
    if (!complete) close(iterator)
  }
}
export class CooperativeFrame {
  #pending: Pending | null = null
  get busy(): boolean {
    return this.#pending !== null
  }
  whenIdle(): Promise<void> {
    return (
      this.#pending?.promise.then(
        () => {},
        () => {},
      ) ?? Promise.resolve()
    )
  }
  cancel(): boolean {
    const frame = this.#pending
    if (!frame) return false
    frame.cancelled = true
    return true
  }
  run<T>(iterator: Frame<T>, observe?: StepObserver): Promise<T | undefined> {
    if (this.#pending) throw new Error('An authoritative frame is already in progress')
    let resolve!: (value: T | undefined) => void, reject!: (error: unknown) => void
    const promise = new Promise<T | undefined>((yes, no) => {
        resolve = yes
        reject = no
      }),
      frame: Pending = { iterator, promise, observe, cancelled: false }
    this.#pending = frame
    void this.#consume(frame, resolve as (value: unknown) => void, reject)
    return promise
  }
  async #consume(frame: Pending, resolve: (value: unknown) => void, reject: (error: unknown) => void): Promise<void> {
    let complete = false,
      value: unknown,
      failure: unknown,
      failed = false
    try {
      while (!frame.cancelled) {
        const result = frame.observe ? frame.observe(() => step(frame.iterator)) : step(frame.iterator)
        if (result.done) {
          complete = true
          value = result.value
          break
        }
        // A real event-loop job is necessary: a Promise microtask alone does
        // not release V8's kept WeakRef targets from the completed operation.
        await new Promise<void>(done => setImmediate(done))
      }
    } catch (error) {
      failure = error
      failed = true
    }
    try {
      if (!complete) close(frame.iterator)
    } catch (error) {
      failure = failed ? new AggregateError([failure, error], 'Frame operation and cleanup failed') : error
      failed = true
    } finally {
      if (this.#pending === frame) this.#pending = null
    }
    if (failed) reject(failure)
    else resolve(value)
  }
}
