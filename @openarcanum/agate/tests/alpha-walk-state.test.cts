// SPDX-License-Identifier: GPL-3.0-or-later
const walkAssert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test: walkTest } = require('node:test') as typeof import('node:test')
const { createRegistryWalkState, createTxRefWalkState } =
  require('../../../scripts/verify/alpha-walk-state.mts') as typeof import('../../../scripts/verify/alpha-walk-state.mts')

for (const [name, create] of Object.entries({ registry: createRegistryWalkState, txref: createTxRefWalkState })) {
  walkTest(`${name} rejects a stale motion write after the same pose is reinstalled`, () => {
    const origin = Object.freeze({ x: 1, y: 2 })
    const destination = Object.freeze({ x: 2, y: 2 })
    const store = create<Readonly<{ x: number; y: number }>>(origin)
    const revision = store.revision
    store.write(destination, revision)
    walkAssert.equal(store.read(), destination)
    walkAssert.throws(() => store.write(origin, revision), /Stale PC motion store revision/)
    walkAssert.equal(store.revision, revision + 1)
    walkAssert.equal(store.read(), destination)
    store.write(origin, store.revision)
    walkAssert.equal(store.revision, revision + 2)
    walkAssert.throws(() => store.write(destination, revision), /Stale PC motion store revision/)
    walkAssert.equal(store.read(), origin)
  })
}
