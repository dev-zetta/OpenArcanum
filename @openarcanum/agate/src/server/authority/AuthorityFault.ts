// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Bounded local fault reasons. Never inspect stacks, ECS graphs or suppliers. */
export function authorityFaultReasons(error: unknown): string {
  const pending: unknown[] = [error],
    seen = new Set<object>(),
    messages: string[] = []
  while (pending.length && seen.size < 8 && messages.length < 8) {
    const value = pending.shift()
    if (typeof value === 'string') {
      messages.push(value.slice(0, 512))
      continue
    }
    if (!value || typeof value !== 'object' || types.isProxy(value) || seen.has(value)) continue
    seen.add(value)
    const own = (key: string): unknown => {
      const field = Object.getOwnPropertyDescriptor(value, key)
      return field && Object.hasOwn(field, 'value') ? field.value : undefined
    }
    const message = own('message'),
      cause = own('cause'),
      errors = own('errors')
    if (typeof message === 'string') messages.push(message.slice(0, 512))
    if (cause !== undefined && pending.length < 8) pending.push(cause)
    if (Array.isArray(errors) && !types.isProxy(errors)) {
      for (let i = 0; i < 8 && pending.length < 8; i++) {
        const field = Object.getOwnPropertyDescriptor(errors, String(i))
        if (field && Object.hasOwn(field, 'value')) pending.push(field.value)
      }
    }
  }
  return messages.join(' -> ') || 'Unknown authoritative fault'
}
