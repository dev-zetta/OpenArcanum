// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'

/** Detached structural JSON identity. This function grants no allocation or
 * source provenance; only the Manager's private loader-time record binds it. */
export function entitySourceDocumentIdentity(input: unknown): string {
  const stack = new Set<object>()
  let remaining = 1000000
  const copy = (value: unknown): unknown => {
    if (--remaining < 0) throw new Error('Entity source document exceeds the structural bound')
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))
    )
      return value
    if (!value || typeof value !== 'object' || types.isProxy(value) || stack.has(value))
      throw new Error('Entity source document requires acyclic plain JSON data')
    stack.add(value)
    try {
      if (Array.isArray(value)) {
        if (
          Object.getPrototypeOf(value) !== Array.prototype ||
          value.length > 100000 ||
          Reflect.ownKeys(value).length !== value.length + 1
        )
          throw new Error('Entity source document requires a bounded dense array')
        return Array.from({ length: value.length }, (_, index) => {
          const field = Object.getOwnPropertyDescriptor(value, String(index))
          if (!field || !Object.hasOwn(field, 'value'))
            throw new Error('Entity source document requires own array data')
          return copy(field.value)
        })
      }
      if (![Object.prototype, null].includes(Object.getPrototypeOf(value)))
        throw new Error('Entity source document requires plain objects')
      const result: Record<string, unknown> = Object.create(null),
        keys = Reflect.ownKeys(value)
      if (!keys.every(key => typeof key === 'string')) throw new Error('Entity source document requires string fields')
      for (const key of (keys as string[]).sort()) {
        const field = Object.getOwnPropertyDescriptor(value, key)!
        if (!Object.hasOwn(field, 'value')) throw new Error('Entity source document requires own data fields')
        result[key] = copy(field.value)
      }
      return result
    } finally {
      stack.delete(value)
    }
  }
  return createHash('sha256')
    .update(JSON.stringify(['entity-source-document-v1', copy(input)]))
    .digest('hex')
}

/** Unsupported non-JSON construction remains available to ordinary callers,
 * but cannot acquire the optional exact-source admission capability. */
export function captureEntitySourceDocumentIdentity(input: unknown): string | null {
  try {
    return entitySourceDocumentIdentity(input)
  } catch {
    return null
  }
}
