// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalDamageResistance'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture() {
  const calls: any[] = [],
    slots = new Map<number, string>(),
    types = new Map([
      ['actor', 16],
      ['coat', 7],
      ['key', 11],
    ]),
    base = [1, 2, 3, 4, 5],
    ordinary = [10, 11, 12, 13, 14],
    magic = [1, 2, 3, 4, 5]
  let cn = 10,
    complexity = 0,
    gate = 0,
    fold = (v: number) => v
  const host: any = {
    guard: (body: () => unknown) => {
      calls.push(['guard'])
      return body()
    },
    intField: (id: string, field: number) => {
      calls.push(['field', id, field])
      if (field === 0x14f) return types.get(id)
      if (field === 0x60) return complexity
      if (field === 0xda) return 0
      throw Error('unexpected field')
    },
    intArrayField: (id: string, field: number, index: number) => {
      calls.push(['array', id, field, index])
      return (field === 0x1f ? base : field === 0x9a ? ordinary : magic)[index]
    },
    worn: (id: string, slot: number) => {
      calls.push(['worn', id, slot])
      return slots.get(slot) ?? null
    },
    armorMagicAllowed: (id: string) => {
      calls.push(['magic-gate', id])
      return gate
    },
    adjustedMagicValue: (item: string, wearer: string, value: number) => {
      calls.push(['adjusted', item, wearer, value])
      return value
    },
    constitution: (id: string) => {
      calls.push(['cn', id])
      return cn
    },
    foldResistance: (id: string, type: number, value: number) => {
      calls.push(['fold', id, type, value])
      return fold(value)
    },
  }
  return {
    host,
    calls,
    slots,
    types,
    base,
    ordinary,
    magic,
    setCn: (v: number) => {
      cn = v
    },
    setComplexity: (v: number) => {
      complexity = v
    },
    setGate: (v: number) => {
      gate = v
    },
    setFold: (f: (v: number) => number) => {
      fold = f
    },
    read: (type = 0, restrict = 0) => api.originalDamageResistance(host, 'actor', type, restrict),
  }
}
test('43D6D0 reads native first-match worn slots and keeps duplicate armor contributions', () => {
  const f = fixture()
  f.slots.set(1000, 'key')
  f.slots.set(1001, 'coat')
  f.slots.set(1002, 'coat')
  assert.equal(f.read(), 23)
  assert.deepEqual(f.calls.slice(0, 3), [['guard'], ['array', 'actor', 0x1f, 0], ['field', 'actor', 0x14f]])
  assert.deepEqual(
    f.calls.filter(r => r[0] === 'worn').map(r => r[2]),
    [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008],
  )
  assert.equal(f.calls.filter(r => r[0] === 'array' && r[1] === 'coat' && r[2] === 0x9a).length, 2)
  assert.equal(
    f.calls.some(r => r[0] === 'array' && r[1] === 'key'),
    false,
  )
  assert.equal(
    f.calls.some(r => r[0] === 'field' && r[2] === 0x60),
    false,
    'argument0 skips the restriction complexity query',
  )
  assert.deepEqual(f.calls.slice(-4), [
    ['fold', 'actor', 0, 23],
    ['field', 'actor', 0x14f],
    ['field', 'actor', 0x14f],
    ['field', 'actor', 0xda],
  ])
})
test('43D6D0 restricted magic queries complexity and permission lazily before its magic cell', () => {
  for (const [complexity, gate, expected, gateCalls] of [
    [0, 0, 12, 0],
    [2, 0, 11, 1],
    [2, 1, 12, 1],
    [-1, 0, 12, 0],
  ]) {
    const f = fixture()
    f.slots.set(1000, 'coat')
    f.setComplexity(complexity)
    f.setGate(gate)
    assert.equal(f.read(0, 1), expected)
    assert.equal(f.calls.filter(r => r[0] === 'magic-gate').length, gateCalls)
    assert.equal(
      f.calls.some(r => r[0] === 'array' && r[2] === 0x9b),
      expected === 12,
    )
    const adjust = f.calls.findIndex(r => r[0] === 'adjusted')
    if (adjust >= 0) assert.deepEqual(f.calls[adjust - 1], ['array', 'coat', 0x9b, 0])
  }
})
test('43D6D0 poison CN follows every worn query and precedes the ordered effect fold', () => {
  const f = fixture()
  f.slots.set(1006, 'coat')
  f.setFold(v => v + 10)
  assert.equal(f.read(3), 61)
  assert.deepEqual(
    f.calls.filter(r => r[0] === 'cn'),
    [['cn', 'actor']],
  )
  assert.ok(f.calls.findIndex(r => r[0] === 'cn') > f.calls.findIndex(r => r[0] === 'worn' && r[2] === 1008))
  assert.deepEqual(
    f.calls.find(r => r[0] === 'fold'),
    ['fold', 'actor', 3, 51],
  )
  for (const cn of [4, 1, -5]) {
    const n = fixture()
    n.setCn(cn)
    assert.equal(n.read(3), 4)
  }
  const n = fixture()
  n.host.constitution = () => {
    throw Error('unused CN')
  }
  assert.equal(n.read(1), 2)
})
test('43D6D0 signed overflow occurs before the effect fold and final clamp', () => {
  const f = fixture()
  f.base[0] = 0x7fffffff
  f.ordinary[0] = 1
  f.magic[0] = 0
  f.slots.set(1000, 'coat')
  assert.equal(f.read(), 0)
  assert.deepEqual(
    f.calls.find(r => r[0] === 'fold'),
    ['fold', 'actor', 0, -0x80000000],
  )
  f.setFold(v => (v - 1) | 0)
  assert.equal(f.read(), 95)
  const p = fixture()
  p.base[3] = 7
  p.setCn(0x60000004)
  assert.equal(p.read(3), 7, 'wrapped negative CN bonus is skipped')
  p.setCn(0x40000004)
  assert.equal(p.read(3), 95)
})
test('43D6D0 noncritter path clamps its raw array without querying equipment stats or effects', () => {
  const f = fixture()
  f.types.set('actor', 2)
  f.base[4] = 120
  assert.equal(f.read(4), 95)
  assert.deepEqual(f.calls, [['guard'], ['array', 'actor', 0x1f, 4], ['field', 'actor', 0x14f]])
  f.base[4] = -1
  assert.equal(f.read(4), 0)
})
test('43D6D0 PC omits the ignored NPC predicate while NPC preserves its late short circuits', () => {
  const pc = fixture()
  pc.types.set('actor', 15)
  assert.equal(pc.read(), 1)
  assert.equal(pc.calls.filter(r => r[0] === 'field').length, 1)
  for (const [late, expectedTypes, da] of [
    [[15], 2, true],
    [[0, 16], 3, true],
    [[0, 0], 3, false],
  ]) {
    const f = fixture()
    let reads = 0
    f.host.intField = (id: string, field: number) => {
      f.calls.push(['field', id, field])
      if (field === 0x14f) return reads++ === 0 ? 16 : late[reads - 2]
      assert.equal(field, 0xda)
      return 0xffffffff
    }
    assert.equal(f.read(), 1)
    assert.equal(f.calls.filter(r => r[0] === 'field' && r[2] === 0x14f).length, expectedTypes)
    assert.equal(
      f.calls.some(r => r[0] === 'field' && r[2] === 0xda),
      da,
    )
  }
})
test('43D6D0 validates native scalars and enums before later providers', () => {
  for (const bad of [-1, 5, NaN, 1.5, '0', null]) {
    const f = fixture()
    assert.throws(() => f.read(bad as number))
    assert.deepEqual(f.calls, [['guard']])
  }
  for (const port of ['intArrayField', 'intField', 'worn', 'constitution', 'foldResistance']) {
    const f = fixture()
    f.host[port] = () => (port === 'worn' ? {} : NaN)
    assert.throws(() => f.read(port === 'constitution' ? 3 : 0))
  }
  assert.throws(() => api.originalDamageResistance(fixture().host, null, 0))
})
test('43D6D0 refuses executable host fields and asynchronous providers without dispatching later reads', async () => {
  let touches = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('get')
      },
      getPrototypeOf() {
        touches++
        throw Error('prototype')
      },
      ownKeys() {
        touches++
        throw Error('keys')
      },
    },
  )
  assert.throws(() => api.originalDamageResistance(supplier, 'actor', 0))
  assert.equal(touches, 0)
  const f = fixture()
  Object.defineProperty(f.host, 'intArrayField', {
    get() {
      touches++
      throw Error('getter')
    },
  })
  assert.throws(() => f.read())
  assert.equal(touches, 0)
  const a = fixture()
  a.host.intArrayField = () => Promise.reject(Error('async array'))
  assert.throws(() => a.read(), /synchronous result/)
  assert.deepEqual(a.calls, [['guard']])
  await new Promise(resolve => setImmediate(resolve))
})
test('43D6D0 requires exactly one completed guard and does not cache facts across calls or worlds', () => {
  for (const guard of [
    () => 1,
    (body: () => number) => {
      body()
      return body()
    },
    (body: () => number) => body() + 1,
  ]) {
    const f = fixture()
    f.host.guard = guard
    assert.throws(() => f.read(), /guard/)
  }
  const a = fixture(),
    b = fixture()
  a.base[0] = 20
  b.base[0] = 70
  assert.equal(a.read(), 20)
  assert.equal(b.read(), 70)
  a.base[0] = 30
  assert.equal(a.read(), 30)
})
export type {}
