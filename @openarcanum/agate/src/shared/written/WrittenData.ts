// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
export function writtenCheck(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Original written reader: ' + detail)
}
export function writtenData(value: unknown, keys: readonly string[]): Record<string, unknown> {
  writtenCheck(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact own DATA required',
  )
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    writtenCheck(d && Object.hasOwn(d, 'value') && d.enumerable, 'own DATA field required')
    result[key] = d.value
  }
  return result
}
export function writtenArray(value: unknown, maximum: number): unknown[] {
  writtenCheck(
    Array.isArray(value) && !types.isProxy(value) && Object.getPrototypeOf(value) === Array.prototype,
    'dense DATA array required',
  )
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value
  writtenCheck(
    Number.isInteger(length) && length >= 0 && length <= maximum && Reflect.ownKeys(value).length === length + 1,
    'bounded dense array required',
  )
  const result: unknown[] = []
  for (let i = 0; i < length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i))
    writtenCheck(d && Object.hasOwn(d, 'value') && d.enumerable, 'dense DATA entry required')
    result.push(d.value)
  }
  return result
}
export function writtenInteger(value: unknown, low = -0x80000000, high = 0x7fffffff): number {
  writtenCheck(
    typeof value === 'number' && Number.isInteger(value) && value >= low && value <= high,
    'bounded integer required',
  )
  return value
}
export function writtenText(value: unknown, maximum = 1999): string {
  writtenCheck(
    typeof value === 'string' && value.length <= maximum && !value.includes('\0'),
    'bounded NUL-free text required',
  )
  return value
}
