// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: typeof import('../dist-types/server/combat/OriginalDamageEffects')
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalDamageEffects'",
        resolveDir: path.resolve(__dirname, '../../..'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports as typeof api
})
function fixture(
  options: {
    mode?: number
    flags?: number
    type?: number
    flags2?: number
    critter?: number
    spell?: number
    filter?: number
    total?: number
    refuse?: boolean
  } = {},
) {
  const calls: any[] = [],
    requests: any[] = [],
    context = { totalDamage: options.total ?? 2 } as any
  const host = {
    guard: <T,>(body: () => T): T => body(),
    processingMode() {
      calls.push('mode')
      return options.mode ?? 0
    },
    controlledPc() {
      calls.push('pc')
      return 'pc'
    },
    violenceFilter() {
      calls.push('filter')
      return options.filter ?? 0
    },
    intField(id: string | null, field: number) {
      calls.push([id, field])
      return field === 0x13
        ? (options.flags ?? 0)
        : field === 0x14f
          ? (options.type ?? 15)
          : field === 0xdb
            ? (options.flags2 ?? 0)
            : field === 0xda
              ? (options.critter ?? 0)
              : field === 0x14
                ? (options.spell ?? 0)
                : 0
    },
    allocate(request: any) {
      calls.push('allocate')
      requests.push(request)
      if (options.refuse) throw Error('native allocation boundary')
    },
    statusEffects(id: string, c: any) {
      assert.equal(c === context, true)
      calls.push(['tail', id])
    },
  }
  return {
    calls,
    requests,
    context,
    host,
    run: (kind = 1, target: string | null = 'target') => api.originalDamageEffects(host, target, kind, context),
  }
}
test('433020 preserves processing base-type and no-blood gates before any damage or allocation read', () => {
  for (const [options, expected] of [
    [{ mode: 1 }, ['mode']],
    [{ flags: 2 }, ['mode', ['target', 0x13]]],
    [{ type: 5 }, ['mode', ['target', 0x13], ['target', 0x14f]]],
    [{ flags2: 0x100 }, ['mode', ['target', 0x13], ['target', 0x14f], ['target', 0xdb]]],
  ] as const) {
    const f = fixture(options)
    Object.defineProperty(f.context, 'totalDamage', {
      get() {
        throw Error('unused total read')
      },
    })
    f.run()
    assert.deepEqual(f.calls, expected)
    assert.deepEqual(f.requests, [])
  }
  const f = fixture()
  f.run(1, null)
  f.run(0)
  assert.deepEqual(f.calls, [])
  const enabled = fixture({ mode: 3 })
  enabled.run()
  assert.equal(enabled.requests.length, 1)
})
test('normal damage preserves local-PC FD read order and requests animate word7 with duplicate word8 equal3', () => {
  const f = fixture()
  f.run()
  assert.deepEqual(f.calls, [
    'mode',
    ['target', 0x13],
    ['target', 0x14f],
    ['target', 0xdb],
    'pc',
    ['pc', 0xfd],
    ['target', 0xda],
    ['target', 0x14],
    'filter',
    'allocate',
    ['tail', 'target'],
  ])
  assert.deepEqual(f.requests, [
    {
      list: 'anim',
      targetId: 'target',
      index: 0,
      cause: -1,
      animate: 1,
      duplicateLimit: 3,
      flags: 0,
      requestedScale: 4,
    },
  ])
  assert.equal(Object.isFrozen(f.requests[0]), true)
})
test('undead stoned and violence policy select their native indices before normal damage scaling', () => {
  for (const [options, index] of [
    [{ critter: 4, total: 100 }, 6],
    [{ critter: 0x20000000, total: 100 }, 7],
    [{ critter: 0x20000004 }, 6],
    [{ critter: 4, filter: 1 }, 7],
    [{ critter: 4, spell: 0x10000 }, 7],
  ] as const) {
    const f = fixture(options)
    f.run()
    assert.equal(f.requests[0].index, index)
  }
})
test('normal total damage thresholds are greater5 at10 and at15 while other kinds retain their own row', () => {
  for (const [total, index] of [
    [-1, 0],
    [0, 0],
    [5, 0],
    [6, 8],
    [9, 8],
    [10, 9],
    [14, 9],
    [15, 10],
  ]) {
    const f = fixture({ total })
    f.run()
    assert.equal(f.requests[0].index, index)
  }
  for (let kind = 2; kind <= 6; kind++) {
    const f = fixture({ total: 100 })
    f.run(kind)
    assert.equal(f.requests[0].index, kind - 1)
    assert.equal(f.calls.includes('pc'), false)
  }
})
test('459A30 follows a completed allocation call even without an allocation result and faults are not swallowed', () => {
  const f = fixture()
  f.run()
  assert.deepEqual(f.calls.at(-1), ['tail', 'target'])
  const bad = fixture({ refuse: true })
  assert.throws(() => bad.run(), /allocation boundary/)
  assert.equal(
    bad.calls.some(row => Array.isArray(row) && row[0] === 'tail'),
    false,
  )
  assert.throws(() => fixture().run(-1), /index/)
  assert.throws(() => fixture().run(1.5), /signed32/)
})
