// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
let find: typeof import('../src/server/authority/OriginalSpellNoStack').findOriginalSpellNoStack
before(async () => {
  const { build } = await import('esbuild'),
    Module = require('node:module') as any
  const built = await build({
    stdin: {
      contents: "export * from './@openarcanum/agate/src/server/authority/OriginalSpellNoStack'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(process.cwd())
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  find = compiled.exports.findOriginalSpellNoStack
})
const nil = () => ({ low: 0, high: 0 }),
  target = () => ({ low: 123, high: 456 })
function fixture() {
  const rows = Array.from({ length: 512 }, (_, id) => ({
      id,
      flags: 0,
      definitionId: 189,
      target: nil(),
      parent: nil(),
      definitionFlags: 13,
    })),
    reads: string[] = []
  const get = (slot: number, key: keyof (typeof rows)[number]) => {
    reads.push(slot + ':' + key)
    return rows[slot]![key]
  }
  const host = {
    flags: (s: number) => get(s, 'flags') as number,
    target: (s: number) => get(s, 'target') as ReturnType<typeof nil>,
    definitionId: (s: number) => get(s, 'definitionId') as number,
    runId: (s: number) => get(s, 'id') as number,
    parent: (s: number) => get(s, 'parent') as ReturnType<typeof nil>,
    definitionFlags: (id: number) => {
      reads.push('definition:' + id)
      return rows.find(r => r.definitionId === id && r.flags & 1)!.definitionFlags
    },
  }
  return { rows, reads, host }
}
test('NoStack returns the first active physical match and reads no source or action', () => {
  const f = fixture()
  Object.assign(f.rows[7]!, { flags: 0x15, target: target() })
  Object.assign(f.rows[4]!, { flags: 5, target: target() })
  assert.equal(find(f.host, -1, 189, target()), 4)
  assert.deepEqual(f.reads.slice(-3), ['4:target', '4:definitionId', '4:id'])
  assert.equal(f.reads.includes('definition:189'), false)
  assert.equal(find(f.host, 4, 189, target()), 7)
})
test('NoStack skips inactive and wrong-definition cells while scanning all512 physical slots', () => {
  const f = fixture()
  Object.assign(f.rows[1]!, { flags: 2, target: target() })
  Object.assign(f.rows[2]!, { flags: 1, target: target(), definitionId: 150 })
  Object.assign(f.rows[511]!, { flags: 1, target: target() })
  assert.equal(find(f.host, -1, 189, target()), 511)
  assert.equal(f.reads.includes('1:target'), false)
  assert.equal(f.reads.includes('2:id'), false)
})
test('NULL stored target permits the definition.flags1 parent fallback including End-marked runs', () => {
  const f = fixture()
  Object.assign(f.rows[3]!, { flags: 0x15, parent: target() })
  assert.equal(find(f.host, -1, 189, target()), 3)
  assert.deepEqual(f.reads.slice(-4), ['3:definitionId', 'definition:189', '3:id', '3:parent'])
})
test('nonnull different target never falls back to the parent', () => {
  const f = fixture()
  Object.assign(f.rows[0]!, { flags: 1, target: { low: 124, high: 456 }, parent: target() })
  assert.equal(find(f.host, -1, 189, target()), null)
  assert.equal(f.reads.includes('0:parent'), false)
  assert.equal(f.reads.includes('definition:189'), false)
})
test('parent fallback reads definition flags before comparing query ID or exclusion', () => {
  const f = fixture()
  Object.assign(f.rows[0]!, { flags: 1, definitionId: 150, parent: target() })
  assert.equal(find(f.host, -1, 189, target()), null)
  assert.deepEqual(f.reads.slice(0, 4), ['0:flags', '0:target', '0:definitionId', 'definition:150'])
  assert.equal(f.reads.includes('0:id'), false)
  assert.equal(f.reads.includes('0:parent'), false)
})
test('fallback with definition flag1 clear does not read exclusion or parent', () => {
  const f = fixture()
  Object.assign(f.rows[0]!, { flags: 1, definitionFlags: 12, parent: target() })
  assert.equal(find(f.host, -1, 189, target()), null)
  assert.equal(f.reads.includes('0:id'), false)
  assert.equal(f.reads.includes('0:parent'), false)
})
test('NULL requested target consults no pool or definition suppliers', () => {
  let calls = 0
  const host = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
    },
  )
  assert.equal(find(host as any, -1, 189, nil()), null)
  assert.equal(calls, 0)
})
test('native scalar faults reject promises nonwords and accessor handles without supplier execution', () => {
  const f = fixture()
  Object.assign(f.rows[0]!, { flags: 1, target: target() })
  assert.throws(() => find({ ...f.host, flags: () => Promise.resolve(1) } as any, -1, 189, target()))
  assert.throws(() => find(f.host, 0.5, 189, target()))
  assert.throws(() => find({ ...f.host, definitionId: () => 2147483648 }, -1, 189, target()))
  let calls = 0
  const input = Object.defineProperty({ high: 456 }, 'low', {
    get() {
      calls++
      return 123
    },
    enumerable: true,
  })
  assert.throws(() => find(f.host, -1, 189, input as any))
  assert.equal(calls, 0)
})
