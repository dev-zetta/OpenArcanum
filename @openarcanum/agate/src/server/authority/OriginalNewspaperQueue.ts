// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Native4BF060/80 fresh calloc image. Four history slots precede the current
 * edition at4; pending editions occupy5..24. Unused tail cells are significant:
 * native4BF1D0 scans them too, so saving only the counted prefix loses behavior. */
export interface OriginalNewspaperQueueSnapshot {
  readonly version: 1
  readonly count: number
  readonly slots: readonly number[]
}
const i32 = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
function fail(): never {
  throw Object.assign(new Error('Original newspaper queue requires bounded own signed32 data'), {
    code: 'INVALID_ORIGINAL_NEWSPAPER_QUEUE',
  })
}
export function readOriginalNewspaperQueue(value: unknown): OriginalNewspaperQueueSnapshot {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    fail()
  const keys = Reflect.ownKeys(value),
    fields: Record<string, unknown> = Object.create(null)
  if (keys.length !== 3 || keys.some(key => typeof key !== 'string' || !['version', 'count', 'slots'].includes(key)))
    fail()
  for (const key of ['version', 'count', 'slots']) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    if (!d || !Object.hasOwn(d, 'value') || !d.enumerable) fail()
    fields[key] = d.value
  }
  const slots = fields.slots
  if (
    fields.version !== 1 ||
    !i32(fields.count) ||
    fields.count < 5 ||
    fields.count > 25 ||
    !Array.isArray(slots) ||
    types.isProxy(slots) ||
    Object.getPrototypeOf(slots) !== Array.prototype ||
    Reflect.ownKeys(slots).length !== 26 ||
    Object.getOwnPropertyDescriptor(slots, 'length')?.value !== 25
  )
    fail()
  const copy: number[] = []
  for (let i = 0; i < 25; i++) {
    const d = Object.getOwnPropertyDescriptor(slots, String(i))
    if (!d || !Object.hasOwn(d, 'value') || !d.enumerable || !i32(d.value)) fail()
    copy.push(d.value)
  }
  return Object.freeze({ version: 1, count: fields.count, slots: Object.freeze(copy) })
}
export function freshOriginalNewspaperQueue(): OriginalNewspaperQueueSnapshot {
  const slots = Array<number>(25).fill(0)
  slots.fill(-1, 0, 4)
  slots[4] = 5000
  return Object.freeze({ version: 1, count: 5, slots: Object.freeze(slots) })
}
/** Native4BF140, including signed article IDs, nonzero priority, full-capacity
 * replacement and the all-tail duplicate predicate. This does not rotate an
 * edition or synthesize the separate event27 publication timer. */
export function queueOriginalNewspaper(
  image: OriginalNewspaperQueueSnapshot,
  articleId: number,
  priority: boolean,
): OriginalNewspaperQueueSnapshot {
  const before = readOriginalNewspaperQueue(image)
  if (!i32(articleId) || typeof priority !== 'boolean') fail()
  if (articleId < 5000 && before.slots.slice(4).includes(articleId)) return before
  const slots = [...before.slots]
  if (priority) {
    for (let i = 24; i >= 5; i--) slots[i] = slots[i - 1]!
    slots[5] = articleId
  } else slots[Math.min(before.count, 24)] = articleId
  return Object.freeze({ version: 1, count: Math.min(before.count + 1, 25), slots: Object.freeze(slots) })
}
/** Native4BF2C0. Story editions enter history; generic editions do not. The
 * vacated tail is deliberately not cleared. Only an exhausted queue needs RNG. */
export function rotateOriginalNewspaper(
  image: OriginalNewspaperQueueSnapshot,
  genericArticle?: number,
): OriginalNewspaperQueueSnapshot {
  const before = readOriginalNewspaperQueue(image),
    slots = [...before.slots]
  let count = before.count - 1
  for (let i = slots[4]! < 5000 ? 0 : 4; i < count; i++) slots[i] = slots[i + 1]!
  if (count < 5) {
    if (!i32(genericArticle) || genericArticle < 5000 || genericArticle % 10 !== 0) fail()
    slots[4] = genericArticle
    count = 5
  } else if (genericArticle !== undefined) fail()
  return Object.freeze({ version: 1, count, slots: Object.freeze(slots) })
}
