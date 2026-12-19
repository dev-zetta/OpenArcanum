// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: "export * from './server/trade/OriginalGoldGround';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-gold-ground-kernel.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function dropFixture(quantity: number | null, veto = false) {
  const trace: string[] = [],
    state = { quantity, destroyed: false, next: 0 }
  const host = {
    guard: (action: () => unknown) => action(),
    readPile: () => (state.quantity === null ? null : { id: 'old', ownerId: 'pc', quantity: state.quantity }),
    setQuantity(id: string, value: number) {
      trace.push(`set:${id}:${value}`)
      state.quantity = value
    },
    destroy(id: string) {
      trace.push(`Destroy2:${id}`)
      if (!veto) state.destroyed = true
    },
    createAtHolder(owner: string, amount: number) {
      trace.push(`create9056:${owner}:${amount}`)
      return { id: `new${++state.next}`, location: [12, 34] }
    },
    pickup(id: string, owner: string) {
      trace.push(`4417A0:${id}:${owner}`)
    },
    drop(id: string, location: readonly number[]) {
      trace.push(`466E50:${id}:${location.join(',')}`)
    },
  }
  return { host, state, trace }
}
test('UI Gold NULL debit samples partial quantity and creates distinct full-drop identity despite Destroy2 veto', () => {
  const partial = dropFixture(10),
    p = api.dropOriginalGoldToGround(partial.host, 'pc', 3)
  assert.deepEqual(p, { kind: 'staged', sourceId: 'old', quantity: 3, droppedId: 'new1' })
  assert.deepEqual(partial.trace, ['set:old:7', 'create9056:pc:3', '4417A0:new1:pc', '466E50:new1:12,34'])
  const full = dropFixture(10, true),
    f = api.dropOriginalGoldToGround(full.host, 'pc', 10)
  assert.equal(f.droppedId, 'new1')
  assert.equal(full.state.destroyed, false)
  assert.equal(full.state.quantity, 10)
  assert.deepEqual(full.trace, ['Destroy2:old', 'create9056:pc:10', '4417A0:new1:pc', '466E50:new1:12,34'])
  assert.equal(
    full.trace.some(value => value.includes('Insert21')),
    false,
  )
})
test('native debit insufficient and zero do not allocate; missing-pile fallthrough is an explicit pure fact', () => {
  const low = dropFixture(2),
    absent = dropFixture(null)
  assert.deepEqual(api.dropOriginalGoldToGround(low.host, 'pc', 3), {
    kind: 'insufficient-funds',
    available: 2,
    quantity: 3,
  })
  assert.equal(low.trace.length, 0)
  assert.deepEqual(api.dropOriginalGoldToGround(low.host, 'pc', 0), { kind: 'no-op' })
  assert.equal(low.trace.length, 0)
  assert.deepEqual(api.dropOriginalGoldToGround(absent.host, 'pc', 3), {
    kind: 'staged',
    sourceId: null,
    quantity: 3,
    droppedId: 'new1',
  })
  assert.deepEqual(absent.trace, ['create9056:pc:3', '4417A0:new1:pc', '466E50:new1:12,34'])
  const reused = dropFixture(3)
  reused.host.createAtHolder = () => ({ id: 'old', location: [12, 34] })
  assert.throws(() => api.dropOriginalGoldToGround(reused.host, 'pc', 3), /distinct Gold identity/)
})
test('Gold66640 freshly matches and credits before drop, maintenance, ignored Insert21 and vetoed high-level destroy', () => {
  const trace: string[] = [],
    quantities = new Map([
      ['incoming', 3],
      ['retained', 7],
    ])
  const result = api.insertOriginalGold(
    {
      guard: (action: () => unknown) => action(),
      findMatchingStack() {
        trace.push('462930')
        quantities.set('incoming', 4)
        return 'retained'
      },
      readQuantity(id: string) {
        trace.push(`read:${id}`)
        return quantities.get(id)
      },
      setQuantity(id: string, value: number) {
        trace.push(`credit:${value}`)
        quantities.set(id, value)
      },
      groundIncomingAtRecipient() {
        assert.equal(quantities.get('retained'), 11)
        trace.push('4415C0')
      },
      append() {
        throw Error('matching branch must not append')
      },
      maintainRecipient() {
        trace.push('466D60')
      },
      notifyInsert() {
        trace.push('Insert21')
        quantities.set('retained', 12)
        return false
      },
      destroy() {
        trace.push('Destroy2:veto')
      },
    },
    'incoming',
    'pc',
    0,
  )
  assert.deepEqual(result, { sourceId: 'incoming', quantity: 4, heldId: 'retained', merged: true })
  assert.deepEqual(trace, [
    '462930',
    'read:incoming',
    'read:retained',
    'credit:11',
    '4415C0',
    '466D60',
    'Insert21',
    'Destroy2:veto',
  ])
  assert.equal(quantities.get('incoming'), 4)
  assert.equal(quantities.get('retained'), 12)
})
test('Gold66640 no-stack appends before notification and overflow fails before any credit or drop', () => {
  const trace: string[] = [],
    host = {
      guard: (action: () => unknown) => action(),
      findMatchingStack: () => null as string | null,
      readQuantity: (id: string) => (id === 'incoming' ? 1 : 0x7fffffff),
      setQuantity() {
        trace.push('credit')
      },
      groundIncomingAtRecipient() {
        trace.push('drop')
      },
      append(id: string, recipient: string, location: number) {
        trace.push(`append:${id}:${recipient}:${location}`)
      },
      maintainRecipient() {
        trace.push('maintain')
      },
      notifyInsert() {
        trace.push('Insert21')
        return false
      },
      destroy() {
        trace.push('Destroy2')
      },
    }
  assert.deepEqual(api.insertOriginalGold(host, 'incoming', 'pc', 17), {
    sourceId: 'incoming',
    quantity: 1,
    heldId: 'incoming',
    merged: false,
  })
  assert.deepEqual(trace, ['append:incoming:pc:17', 'maintain', 'Insert21'])
  trace.length = 0
  host.findMatchingStack = () => 'retained'
  assert.throws(() => api.insertOriginalGold(host, 'incoming', 'pc', 0), /signed overflow/)
  assert.deepEqual(trace, [])
})
