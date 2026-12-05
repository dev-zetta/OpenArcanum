// SPDX-License-Identifier: GPL-3.0-or-later
const privateReadAssert: typeof import('node:assert/strict') = require('node:assert/strict')

async function withoutReadPublication<T>(server: {revision: number}, type: string, read: () => Promise<T>): Promise<T> {
  const key = 'dispatchCommand'
  const own = Object.getOwnPropertyDescriptor(server, key)
  const original = Reflect.get(server, key) as (socket: unknown, command: unknown) => unknown
  const spans: Array<[number, number]> = []
  // Idle ticks may advance the revision during the socket round trip.
  Reflect.set(server, key, function (this: unknown, socket: unknown, command: unknown) {
    const before = server.revision
    const result = Reflect.apply(original, this, [socket, command])
    if (command && typeof command === 'object' && Reflect.get(command, 'type') === type) {
      privateReadAssert.ok(!(result instanceof Promise), 'the private read dispatch is synchronous')
      spans.push([before, server.revision])
    }
    return result
  })
  try {
    const reply = await read()
    privateReadAssert.equal(spans.length, 1, 'observe exactly one private read dispatch')
    privateReadAssert.equal(spans[0]![0], spans[0]![1], 'the private read does not publish a snapshot')
    return reply
  } finally {
    if (own) Object.defineProperty(server, key, own)
    else Reflect.deleteProperty(server, key)
  }
}

module.exports = {withoutReadPublication}

export type AuthorityPrivateReadFixtures = {withoutReadPublication: typeof withoutReadPublication}
