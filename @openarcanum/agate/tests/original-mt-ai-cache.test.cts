// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Handle = { low: number; high: number }
type Row = {
  object: Handle
  leader: Handle
  action: number
  field14: number
  field18: Handle
  field20: number
  field24: number
  field28: Handle
  actions: ({ spell: number; item: Handle }[] | null)[]
}
interface Cache {
  view(): any
  begin(): {
    retain(row: Row): number | null
    actions(handle: Handle, kind: number): readonly any[]
    invalidate(handle: Handle): { scanned: number; cleared: number; releasedLists: number }
    view(): any
    seal(): {
      preflightApply(): void
      apply(): void
      preflightRollback(): void
      rollback(): void
      publish(): void
      discard(): void
    }
    discard(): void
  }
  dispose(): void
}
let Cache: new () => Cache
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {default as Cache} from './server/authority/OriginalMagicTechAiCache'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'original-mt-ai-cache-test.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  Cache = m.exports.Cache
})
const h = (low: number, high = 0): Handle => ({ low, high }),
  row = (actor: Handle): Row => ({
    object: actor,
    leader: h(20, 21),
    action: 77,
    field14: 88,
    field18: h(30, 31),
    field20: 123,
    field24: -456,
    field28: h(40, 41),
    actions: [[], [{ spell: 9, item: h(50, 51) }], null, null, null, null, null, null, null, null],
  })

test('MT-AI fresh forty-row cache performs every notfound scan and rejects a stale plan', () => {
  const cache = new Cache(),
    p = cache.begin()
  assert.equal(cache.view().rows.length, 40)
  assert.equal(cache.view().activeCount, 0)
  assert.deepEqual(p.actions(h(1, 2), 0), [])
  assert.deepEqual(p.invalidate(h(1, 2)), { scanned: 40, cleared: 0, releasedLists: 0 })
  assert.deepEqual(p.invalidate(h(1, 2)), { scanned: 40, cleared: 0, releasedLists: 0 })
  const receipt = p.seal()
  assert.throws(() => p.invalidate(h(1, 2)), /preparing/)
  receipt.preflightApply()
  receipt.apply()
  receipt.publish()
  assert.throws(() => receipt.apply(), /phase|state/)
  assert.equal(cache.view().activeCount, 0)
  cache.dispose()
  assert.throws(() => cache.view(), /disposed/)
})

test('MT-AI CCC00 clears every matching physical row and CC520 preserves words10/14 and fields20/24', () => {
  const cache = new Cache(),
    p = cache.begin(),
    a = row(h(1, 2)),
    b = row(h(3, 4))
  assert.equal(p.retain(a), 0)
  assert.equal(p.retain(b), 1)
  assert.equal(p.retain(a), 2)
  a.actions[1]![0]!.spell = 999
  assert.deepEqual(
    p.actions(h(1, 2), 1),
    [
      { spell: 9, item: h(50, 51) },
      { spell: 9, item: h(50, 51) },
    ],
    'planner input and output do not alias private allocations',
  )
  assert.deepEqual(p.invalidate(h(1, 2)), { scanned: 40, cleared: 2, releasedLists: 4 })
  const v = p.view()
  assert.equal(v.activeCount, 1)
  for (const slot of [0, 2]) {
    const r = v.rows[slot]
    assert.deepEqual([r.object, r.leader, r.field18, r.field28], [h(0), h(0), h(0), h(0)])
    assert.deepEqual([r.action, r.field14, r.field20, r.field24], [77, 88, 123, -456])
    assert.deepEqual(r.actions, Array(10).fill(null))
  }
  assert.deepEqual(v.rows[1].object, h(3, 4))
  assert.deepEqual(p.actions(h(1, 2), 1), [])
  assert.deepEqual(p.actions(h(3, 4), 1), [{ spell: 9, item: h(50, 51) }])
  const receipt = p.seal()
  receipt.apply()
  receipt.publish()
  assert.equal(cache.view().activeCount, 1)
  cache.dispose()
})

test('MT-AI transactional disposal restores private lists on undo and releases an aborted plan', () => {
  const cache = new Cache(),
    setup = cache.begin()
  setup.retain(row(h(1, 2)))
  const first = setup.seal()
  first.apply()
  first.publish()
  const before = cache.view()
  const plan = cache.begin()
  assert.deepEqual(plan.invalidate(h(1, 2)), { scanned: 40, cleared: 1, releasedLists: 2 })
  const receipt = plan.seal()
  receipt.apply()
  assert.equal(cache.view().activeCount, 0)
  assert.throws(() => cache.dispose(), /transaction/)
  receipt.preflightRollback()
  receipt.rollback()
  assert.deepEqual(cache.view(), before)
  receipt.discard()
  const aborted = cache.begin()
  aborted.invalidate(h(1, 2))
  aborted.discard()
  assert.deepEqual(cache.view(), before)
  const retry = cache.begin()
  retry.invalidate(h(1, 2))
  const done = retry.seal()
  done.apply()
  done.publish()
  assert.equal(cache.view().activeCount, 0)
  cache.dispose()
})

test('MT-AI raw zero-key behavior and exact DATA refusal do not become authority defaults', () => {
  const cache = new Cache(),
    p = cache.begin()
  assert.deepEqual(p.invalidate(h(0)), { scanned: 40, cleared: 40, releasedLists: 0 })
  assert.equal(
    p.view().activeCount,
    -40,
    'raw CCC00 has no null guard; authority recipient path must refuse null separately',
  )
  p.discard()
  let calls = 0
  const q = cache.begin(),
    bad = row(h(1))
  Object.defineProperty(bad, 'object', {
    get() {
      calls++
      return h(1)
    },
  })
  assert.throws(() => q.retain(bad), /DATA/)
  assert.equal(calls, 0)
  const proxy = new Proxy(h(1), {
    get() {
      calls++
      throw Error('unknown getter')
    },
    getPrototypeOf() {
      calls++
      throw Error('unknown prototype')
    },
  })
  assert.throws(() => q.invalidate(proxy), /DATA/)
  assert.equal(calls, 0)
  assert.throws(() => q.invalidate(h(-1)), /32-bit/)
  assert.throws(() => q.actions(h(1), 10), /ten/)
  q.discard()
  cache.dispose()
})
