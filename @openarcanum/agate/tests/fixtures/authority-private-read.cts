// SPDX-License-Identifier: GPL-3.0-or-later
const privateReadAssert: typeof import('node:assert/strict') = require('node:assert/strict')

async function expectDispatchPublications<T>(
  server: { revision: number },
  type: string,
  expected: readonly number[],
  run: () => Promise<T>,
): Promise<T> {
  const key = 'dispatchCommand'
  const own = Object.getOwnPropertyDescriptor(server, key)
  const original = Reflect.get(server, key) as (socket: unknown, command: unknown) => unknown
  const publications: number[] = []
  // Idle ticks may advance the revision during the socket round trip.
  Reflect.set(server, key, function (this: unknown, socket: unknown, command: unknown) {
    const before = server.revision
    const result = Reflect.apply(original, this, [socket, command])
    if (command && typeof command === 'object' && Reflect.get(command, 'type') === type) {
      privateReadAssert.ok(!(result instanceof Promise), `${type} dispatch is synchronous`)
      publications.push(server.revision - before)
    }
    return result
  })
  try {
    const reply = await run()
    privateReadAssert.deepEqual(
      publications.sort((a, b) => a - b),
      [...expected].sort((a, b) => a - b),
      `${type} snapshot publications per dispatch`,
    )
    return reply
  } finally {
    if (own) Object.defineProperty(server, key, own)
    else Reflect.deleteProperty(server, key)
  }
}

function withoutReadPublication<T>(server: { revision: number }, type: string, read: () => Promise<T>): Promise<T> {
  return expectDispatchPublications(server, type, [0], read)
}

module.exports = { expectDispatchPublications, withoutReadPublication }

export type AuthorityPrivateReadFixtures = {
  expectDispatchPublications: typeof expectDispatchPublications
  withoutReadPublication: typeof withoutReadPublication
}
