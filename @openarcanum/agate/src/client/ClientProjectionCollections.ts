// SPDX-License-Identifier: GPL-3.0-or-later
/** Capture collection contents as well as their identity. The detached original
 * stays part of a reversible projection and must not acquire newer writes. */
export function captureProjectionCollection(value: unknown, bucket = false): (() => boolean) | undefined {
  if (value instanceof Map) {
    const entries = [...value]
    return () => {
      if (value.size !== entries.length) return false
      const current = [...value]
      return entries.every(([key, item], index) => current[index]![0] === key && current[index]![1] === item)
    }
  }
  if (value instanceof Set) {
    const entries = [...value]
    return () => value.size === entries.length && [...value].every((entry, index) => entry === entries[index])
  }
  if (bucket && value && typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value),
      keys = Reflect.ownKeys(value)
    const descriptors = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(value, key)!]))
    return () => {
      const currentKeys = Reflect.ownKeys(value)
      return (
        Object.getPrototypeOf(value) === prototype &&
        keys.length === currentKeys.length &&
        keys.every((key, index) => {
          if (currentKeys[index] !== key) return false
          const before = descriptors.get(key)!,
            current = Object.getOwnPropertyDescriptor(value, key)
          return (
            !!current &&
            before.value === current.value &&
            before.get === current.get &&
            before.set === current.set &&
            before.writable === current.writable &&
            before.enumerable === current.enumerable &&
            before.configurable === current.configurable
          )
        })
      )
    }
  }
  return undefined
}
